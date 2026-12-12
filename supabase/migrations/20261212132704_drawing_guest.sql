-- Keep Storage read-only. Only accept the object belonging to this room and guest.
create function public.soil_drawing_guest(p_token uuid, p_hash text, p_upload uuid default null)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  room public.soil_drawing_rooms%rowtype;
  student uuid;
  object_path text;
  meta jsonb;
  result text;
begin
  select * into room from public.soil_drawing_rooms where join_token = p_token;
  select id into student from public.soil_drawing_students
    where room_id = room.id and token_hash = p_hash;
  if student is null then return null; end if;
  if p_upload is null then
    return jsonb_build_object('room', room.id, 'student', student,
      'closed', room.closed_at is not null or room.closes_at <= clock_timestamp());
  end if;

  object_path := room.id::text || '/ink/' || student::text || '/' || p_upload::text || '.png';
  select metadata into meta from storage.objects
    where bucket_id = 'soil-drawing-pilot' and name = object_path;
  if not found then return '{"missing":true}'::jsonb; end if;
  if (meta->>'mimetype' = 'image/png' and (meta->>'size')::bigint between 1 and 524288) is not true then
    return '{"invalid":true}'::jsonb;
  end if;
  result := public.soil_record_drawing(room.id, student, p_upload, object_path);
  return jsonb_build_object('closed', result <> 'ok');
end;
$$;
revoke execute on function public.soil_drawing_guest(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.soil_drawing_guest(uuid,text,uuid) to service_role;
