const BUCKET = 'soil-drawing-pilot';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, x-soil-teacher, x-soil-student',
  'Access-Control-Max-Age': '600',
  'Cache-Control': 'no-store',
};

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: CORS });
}

function valid(data, message, status = 400) {
  if (!data) throw new RequestError(status, message);
  return data;
}

function read(result) {
  if (result.error) throw result.error;
  return result.data;
}

function isOpen(room) {
  return !room.closed_at && Date.parse(room.closes_at) > Date.now();
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}

async function readJson(request) {
  try {
    const body = await request.json();
    return valid(body && typeof body === 'object' && !Array.isArray(body) && body, '資料格式無法讀取。');
  } catch {
    throw new RequestError(400, '資料格式無法讀取。');
  }
}

export function createDrawingHandler(db) {
  const storage = db.storage.from(BUCKET);

  const getRoom = async (id, column) => {
    valid(typeof id === 'string' && UUID.test(id), '課堂連結格式不正確。');
    return valid(
      read(await db.from('soil_drawing_rooms').select('*').eq(column, id).maybeSingle()),
      '找不到這堂課，請重新掃描 QR Code。',
      404,
    );
  };

  const roomInfo = (room) => ({
    roomId: room.id,
    title: room.title,
    prompt: room.prompt,
    openedAt: room.created_at,
    closed: !isOpen(room),
  });

  return async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return json({ error: '不支援這個請求。' }, 405);
    const action = new URL(request.url).pathname.split('/').pop();

    try {
      if (['create', 'teacher-state', 'close'].includes(action)) {
        const credential = request.headers.get('x-soil-teacher');
        valid(credential && /^[0-9a-f]{64}$/.test(credential), '教師授權碼不正確。', 401);
        const key = read(await db.from('soil_drawing_teacher_keys')
          .select('key_hash').eq('key_hash', await hash(credential)).maybeSingle());
        valid(key, '教師授權碼不正確。', 401);

        if (action === 'create') {
          const form = await request.formData();
          const title = valid(cleanText(form.get('title'), 60), '請輸入課堂名稱。');
          const prompt = valid(cleanText(form.get('prompt'), 160), '請輸入題目。');
          const file = form.get('background');
          valid(file instanceof Blob && file.type === 'image/jpeg' && file.size > 0 && file.size <= 2 * 1024 * 1024,
            '底圖需使用 2 MB 以內的 JPEG。');
          const id = crypto.randomUUID();
          const backgroundPath = `${id}/slide.jpg`;
          read(await storage.upload(backgroundPath, file, { contentType: 'image/jpeg' }));
          const result = await db.from('soil_drawing_rooms').insert({
            id, title, prompt, background_path: backgroundPath,
          }).select('*').single();
          if (result.error) {
            await storage.remove([backgroundPath]);
            throw result.error;
          }
          return json({ ...roomInfo(result.data), joinToken: result.data.join_token });
        }

        const body = await readJson(request);
        const room = await getRoom(body.roomId, 'id');
        if (action === 'close') {
          if (isOpen(room)) {
            read(await db.from('soil_drawing_rooms').update({ closed_at: new Date().toISOString() })
              .eq('id', room.id).is('closed_at', null));
          }
          return json({ closed: true });
        }

        const page = Number.isSafeInteger(body.page) && body.page >= 0 && body.page <= 500 ? body.page : null;
        const from = page === null ? 0 : page * 12;
        const submissionsQuery = page === null
          ? db.from('soil_drawing_submissions').select('student_id', { count: 'exact', head: true }).eq('room_id', room.id)
          : db.from('soil_drawing_submissions')
            .select('student_id, ink_path, submitted_at, soil_drawing_students(name)', { count: 'exact' })
            .eq('room_id', room.id).order('submitted_at', { ascending: false }).order('student_id').range(from, from + 11);
        const [joined, submissions] = await Promise.all([
          db.from('soil_drawing_students').select('id', { count: 'exact', head: true }).eq('room_id', room.id),
          submissionsQuery,
        ]);
        read(joined);
        const rows = read(submissions) || [];
        if (page === null) return json({ ...roomInfo(room), joined: joined.count, submitted: submissions.count });
        const paths = [room.background_path, ...rows.map((row) => row.ink_path)];
        const images = read(await storage.createSignedUrls(paths, 600));
        valid(images.every((item) => item.signedUrl), '作品暫時無法讀取，請再試一次。', 503);
        return json({
          ...roomInfo(room),
          joined: joined.count,
          submitted: submissions.count,
          backgroundUrl: images[0].signedUrl,
          drawings: rows.map((row, index) => ({
            studentId: row.student_id,
            studentName: row.soil_drawing_students.name,
            imageDataUrl: images[index + 1].signedUrl,
            submittedAt: row.submitted_at,
            inkOnly: true,
          })),
        });
      }

      valid(['join', 'student-state', 'prepare', 'commit'].includes(action), '找不到要求的功能。', 404);
      const body = await readJson(request);
      valid(typeof body.room === 'string' && UUID.test(body.room), '課堂連結格式不正確。');
      const studentKey = request.headers.get('x-soil-student');
      valid(studentKey && UUID.test(studentKey), '入班憑證無效。', 401);
      const tokenHash = await hash(studentKey);
      if (action === 'join') {
        const name = valid(cleanText(body.name, 24), '請輸入姓名或暱稱。');
        const joined = read(await db.rpc('soil_join_drawing', {
          p_token: body.room, p_hash: tokenHash, p_name: name,
        }));
        valid(joined, '找不到這堂課，請重新掃描 QR Code。', 404);
        valid(!joined.closed, '本題已停止作答。', 409);
        const background = read(await storage.createSignedUrl(joined.room.background_path, 4 * 60 * 60));
        return json({ ...roomInfo(joined.room), backgroundUrl: background.signedUrl, submitted: joined.submitted });
      }

      if (action !== 'student-state') {
        valid(typeof body.uploadId === 'string' && UUID.test(body.uploadId), '作品編號格式不正確。');
      }
      const guest = read(await db.rpc('soil_drawing_guest', {
        p_token: body.room, p_hash: tokenHash, p_upload: action === 'commit' ? body.uploadId : null,
      }));
      valid(guest, '請先加入課堂。', 401);
      if (action === 'student-state') return json({ closed: guest.closed });
      valid(!guest.closed, '本題已停止作答。', 409);
      if (action === 'prepare') {
        const path = `${guest.room}/ink/${guest.student}/${body.uploadId.toLowerCase()}.png`;
        const upload = read(await storage.createSignedUploadUrl(path));
        return json({ uploadUrl: upload.signedUrl });
      }
      valid(!guest.missing, '作品還沒上傳完成，請再試一次。', 409);
      valid(!guest.invalid, '筆跡需使用 512 KB 以內的 PNG。');
      return json({ submitted: true });
    } catch (error) {
      if (error instanceof RequestError) return json({ error: error.message }, error.status);
      console.error('[soil-drawing]', action, error?.code ?? error?.name, error?.message);
      return json({ error: '雲端服務暫時無法完成，請再試一次。' }, 503);
    }
  };
}
