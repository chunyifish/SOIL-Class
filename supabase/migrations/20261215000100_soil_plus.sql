-- SOIL Class 加分版（Plus v0.7.0）資料表與函式升級腳本
-- 完全向下相容既有 v0.6.x 大班版專案，可重複執行（冪等）

alter table public.soil_classes
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists danmaku_enabled boolean not null default false,
  add column if not exists danmaku_anonymous boolean not null default true,
  add column if not exists standings jsonb not null default '{}'::jsonb;

alter table public.soil_classes
  alter column danmaku_anonymous set default true;

alter table public.soil_members
  add column if not exists focused boolean not null default true,
  add column if not exists muted boolean not null default false;

create table if not exists public.soil_messages (
  room uuid not null references public.soil_classes on delete cascade,
  id uuid not null default gen_random_uuid(),
  student uuid not null,
  content text not null,
  anonymous boolean not null default false,
  created_at timestamptz not null default now(),
  primary key(room, id),
  foreign key(room, student) references public.soil_members on delete cascade
);

create index if not exists soil_messages_room_created_idx
  on public.soil_messages (room, created_at desc);

create table if not exists public.soil_points (
  room uuid not null references public.soil_classes on delete cascade,
  id uuid not null default gen_random_uuid(),
  student uuid not null,
  points int not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  primary key(room, id),
  foreign key(room, student) references public.soil_members on delete cascade
);

create index if not exists soil_points_room_created_idx
  on public.soil_points (room, created_at desc);

alter table public.soil_messages enable row level security;
alter table public.soil_points enable row level security;
revoke all on public.soil_messages, public.soil_points from public, anon, authenticated;
grant select, insert, update, delete on public.soil_messages, public.soil_points to service_role;

-- 計算全班即時分數、獎章與並列名次（規則與 src/shared/scoring.ts 同步）
create or replace function public.soil_compute_standings(r uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare
  total_q int := 0;
  total_members int := 0;
  result_list jsonb := '[]'::jsonb;
  result_map jsonb := '{}'::jsonb;
begin
  select count(*) into total_q from public.soil_questions where room = r;
  select count(*) into total_members from public.soil_members where room = r;

  if total_members = 0 then
    return jsonb_build_object('list', '[]'::jsonb, 'byStudent', '{}'::jsonb);
  end if;

  with
  q_meta as (
    select
      q.id as question_id,
      q.question#>>'{question,type}' as q_type,
      case
        when jsonb_typeof(q.question#>'{question,correctIndices}') = 'array'
          and jsonb_array_length(q.question#>'{question,correctIndices}') > 0
        then (
          select array_agg(distinct (val)::int order by (val)::int)
          from jsonb_array_elements_text(q.question#>'{question,correctIndices}') val
          where val ~ '^[0-9]+$'
        )
        else null
      end as correct_arr
    from public.soil_questions q
    where q.room = r
  ),
  -- 每題第 1 輪最早送出的前 3 位不重複學生
  first_round_per_student as (
    select
      a.question as question_id,
      a.student,
      min(a.submitted_at) as first_at
    from public.soil_answers a
    where a.room = r and a.turn = 1
    group by a.question, a.student
  ),
  quick_ranked as (
    select
      student,
      row_number() over (partition by question_id order by first_at asc, student asc) as rn
    from first_round_per_student
  ),
  quick_counts as (
    select student, count(*)::int as quick_count
    from quick_ranked
    where rn <= 3
    group by student
  ),
  -- 每位學生不重複作答題數
  answered_counts as (
    select student, count(distinct question)::int as answered_count
    from public.soil_answers
    where room = r
    group by student
  ),
  -- 每位學生對每題有正解之選擇題的最新一次作答
  latest_mcq as (
    select distinct on (a.student, a.question)
      a.student,
      a.question as question_id,
      case
        when jsonb_typeof(a.value->'selectedIndices') = 'array' then (
          select array_agg(distinct (val)::int order by (val)::int)
          from jsonb_array_elements_text(a.value->'selectedIndices') val
          where val ~ '^[0-9]+$'
        )
        else null
      end as selected_arr
    from public.soil_answers a
    join q_meta qm on qm.question_id = a.question
    where a.room = r and qm.q_type = 'mcq' and qm.correct_arr is not null
    order by a.student, a.question, a.turn desc, a.submitted_at desc
  ),
  graded_stats as (
    select
      lm.student,
      count(*)::int as graded_count,
      count(*) filter (where lm.selected_arr is not null and lm.selected_arr = qm.correct_arr)::int as correct_count
    from latest_mcq lm
    join q_meta qm on qm.question_id = lm.question_id
    group by lm.student
  ),
  msg_counts as (
    select student, count(*)::int as danmaku_count
    from public.soil_messages
    where room = r
    group by student
  ),
  bonus_totals as (
    select student, coalesce(sum(points), 0)::int as bonus_score
    from public.soil_points
    where room = r
    group by student
  ),
  raw_scores as (
    select
      m.id as student_id,
      m.name as student_name,
      coalesce(ac.answered_count, 0) as answered_count,
      coalesce(gs.graded_count, 0) as graded_count,
      coalesce(gs.correct_count, 0) as correct_count,
      coalesce(qc.quick_count, 0) as quick_count,
      coalesce(mc.danmaku_count, 0) as danmaku_count,
      coalesce(bt.bonus_score, 0) as bonus_score,
      (
        coalesce(ac.answered_count, 0) * 10
        + coalesce(gs.correct_count, 0) * 5
        + coalesce(qc.quick_count, 0) * 5
        + least(coalesce(mc.danmaku_count, 0) * 2, 20)
      )::int as auto_score,
      (
        select coalesce(jsonb_agg(b), '[]'::jsonb)
        from (
          select jsonb_build_object('key','perfect','icon','🏅','label','全勤','detail', total_q || ' 題全數作答') as b
          where total_q >= 3 and coalesce(ac.answered_count, 0) >= total_q
          union all
          select jsonb_build_object('key','quick','icon','⚡','label','手快','detail', coalesce(qc.quick_count, 0) || ' 次搶先作答') as b
          where coalesce(qc.quick_count, 0) >= 3
          union all
          select jsonb_build_object('key','accurate','icon','🎯','label','神準','detail', coalesce(gs.correct_count, 0) || '/' || coalesce(gs.graded_count, 0) || ' 題答對') as b
          where coalesce(gs.graded_count, 0) >= 3 and (coalesce(gs.correct_count, 0)::numeric / coalesce(gs.graded_count, 1)::numeric) >= 0.8
          union all
          select jsonb_build_object('key','vocal','icon','💬','label','熱烈','detail', coalesce(mc.danmaku_count, 0) || ' 則彈幕') as b
          where coalesce(mc.danmaku_count, 0) >= 5
        ) badge_rows
      ) as badges
    from public.soil_members m
    left join answered_counts ac on ac.student = m.id
    left join graded_stats gs on gs.student = m.id
    left join quick_counts qc on qc.student = m.id
    left join msg_counts mc on mc.student = m.id
    left join bonus_totals bt on bt.student = m.id
    where m.room = r
  ),
  final_scores as (
    select
      rs.*,
      (jsonb_array_length(rs.badges) * 15)::int as badge_score,
      greatest(0, rs.auto_score + (jsonb_array_length(rs.badges) * 15)::int + rs.bonus_score)::int as total_score
    from raw_scores rs
  ),
  ranked as (
    select
      fs.*,
      rank() over (order by fs.total_score desc)::int as rank_num
    from final_scores fs
  ),
  objs as (
    select
      student_id,
      jsonb_build_object(
        'studentId', student_id,
        'studentName', student_name,
        'totalScore', total_score,
        'autoScore', auto_score,
        'badgeScore', badge_score,
        'bonusScore', bonus_score,
        'rank', rank_num,
        'classSize', total_members,
        'badges', badges,
        'answeredCount', answered_count,
        'correctCount', correct_count,
        'gradedCount', graded_count,
        'quickCount', quick_count,
        'danmakuCount', danmaku_count
      ) as item,
      total_score,
      correct_count,
      answered_count,
      student_name
    from ranked
  )
  select
    coalesce((select jsonb_agg(item order by total_score desc, correct_count desc, answered_count desc, student_name asc) from objs), '[]'::jsonb),
    coalesce((select jsonb_object_agg(student_id::text, item) from objs), '{}'::jsonb)
  into result_list, result_map;

  return jsonb_build_object('list', result_list, 'byStudent', result_map);
end $$;
revoke all on function public.soil_compute_standings(uuid) from public, anon, authenticated;
grant execute on function public.soil_compute_standings(uuid) to service_role;

-- 升級 soil_control：新增彈幕開關、老師手動加分、靜音與即時排行榜快取同步
create or replace function public.soil_control(r uuid, teacher text, op text, p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  c public.soil_classes; a jsonb; q uuid; n int; summary jsonb; counts jsonb;
  standings_pack jsonb; sid uuid; pts int; reason_txt text;
begin
  if not exists(select 1 from public.soil_drawing_teacher_keys where key_hash = teacher) then
    raise exception 'denied';
  end if;
  if op = 'start' then
    insert into public.soil_classes(id, owner_hash, code, title, roster)
      values(r, teacher, p->>'code', p->>'title', p->'roster') on conflict do nothing;
  end if;
  if op = 'read' then
    select * into c from public.soil_classes where id = r and owner_hash = teacher;
  else
    select * into c from public.soil_classes where id = r and owner_hash = teacher for update;
  end if;
  if c.id is null then raise exception 'denied'; end if;
  if c.ended_at is not null or c.expires_at <= now() then return '{"ended":true}'; end if;
  a := c.active;

  if op not in ('read', 'start') then
    if op = 'stop' then
      c.ended_at := now();
    elsif op = 'danmaku_toggle' then
      if p ? 'enabled' then c.danmaku_enabled := coalesce((p->>'enabled')::boolean, false); end if;
      if p ? 'anonymous' then c.danmaku_anonymous := coalesce((p->>'anonymous')::boolean, false); end if;
    elsif op = 'award_points' then
      sid := (p->>'studentId')::uuid;
      pts := (p->>'points')::int;
      reason_txt := left(trim(coalesce(p->>'reason', '')), 120);
      if sid is null or pts is null or pts = 0 or abs(pts) > 100 then raise exception 'invalid'; end if;
      if not exists(select 1 from public.soil_members where room = r and id = sid) then raise exception 'invalid'; end if;
      insert into public.soil_points(room, student, points, reason) values(r, sid, pts, reason_txt);
    elsif op = 'award_points_batch' then
      if jsonb_typeof(p->'items') is distinct from 'array' then raise exception 'invalid'; end if;
      insert into public.soil_points(room, student, points, reason)
      select
        r,
        (item->>'studentId')::uuid,
        (item->>'points')::int,
        left(trim(coalesce(item->>'reason', '')), 120)
      from jsonb_array_elements(p->'items') item
      join public.soil_members m on m.room = r and m.id = (item->>'studentId')::uuid
      where (item->>'points') ~ '^-?[0-9]+$'
        and (item->>'points')::int <> 0
        and abs((item->>'points')::int) <= 100;
    elsif op = 'mute_student' then
      sid := (p->>'studentId')::uuid;
      if sid is null then raise exception 'invalid'; end if;
      update public.soil_members set muted = coalesce((p->>'muted')::boolean, true)
        where room = r and id = sid;
    elsif (p->>'revision')::int is distinct from c.revision then
      raise exception 'stale';
    elsif op = 'launch' then
      q := gen_random_uuid();
      a := jsonb_build_object(
        'question', (p->'question') || jsonb_build_object('id', q),
        'startedAt', now(),
        'roundNumber', 1,
        'status', 'collecting',
        'showCorrectAnswer', false,
        'screenshotDataUrl', p->>'screenshotDataUrl',
        'screenshotPath', p->>'screenshotPath'
      );
      insert into public.soil_questions values(r, q, a);
      c.history_count := c.history_count + 1;
    elsif op = 'clear' then
      a := null;
    elsif a is null then
      raise exception 'stale';
    elsif op = 'rerun' then
      q := (a#>>'{question,id}')::uuid;
      n := (a->>'roundNumber')::int;
      select jsonb_build_object('roundNumber', n, 'totalResponses', count(distinct student))
        into summary from public.soil_answers where room = r and question = q and turn = n;
      if a#>>'{question,type}' = 'mcq' then
        select jsonb_agg((select count(*) from public.soil_answers where room = r and question = q and turn = n
          and value->'selectedIndices' @> jsonb_build_array(i)) order by i) into counts
          from generate_series(0, coalesce(jsonb_array_length(a#>'{question,options}'), 4) - 1) i;
        summary := summary || jsonb_build_object('mcqOptionCounts', counts);
      end if;
      a := a || jsonb_build_object('previousRound', summary, 'roundNumber', n + 1, 'status', 'collecting', 'startedAt', now(), 'showCorrectAnswer', false);
    elsif op = 'reveal' then
      a := a || jsonb_build_object('showCorrectAnswer', not (a->>'showCorrectAnswer')::boolean);
    elsif op = 'set_correct' then
      if a#>>'{question,type}' <> 'mcq' then raise exception 'invalid'; end if;
      if jsonb_typeof(p->'correctIndices') <> 'array' then raise exception 'invalid'; end if;
      q := (a#>>'{question,id}')::uuid;
      select coalesce(jsonb_agg(distinct (val)::int order by (val)::int), '[]'::jsonb)
        into counts
        from jsonb_array_elements_text(p->'correctIndices') val
        where val ~ '^[0-9]+$'
          and (val)::int >= 0
          and (val)::int < coalesce(jsonb_array_length(a#>'{question,options}'), 0);
      a := jsonb_set(a, '{question,correctIndices}', counts, true);
      if jsonb_typeof(p->'show') = 'boolean' then
        a := a || jsonb_build_object('showCorrectAnswer', (p->>'show')::boolean and jsonb_array_length(counts) > 0);
      elsif jsonb_array_length(counts) = 0 then
        a := a || jsonb_build_object('showCorrectAnswer', false);
      end if;
      update public.soil_questions
        set question = jsonb_set(question, '{question,correctIndices}', counts, true)
        where room = r and id = q;
    elsif op in ('close', 'reopen') then
      a := a || jsonb_build_object('status', case when op = 'close' then 'closed' else 'collecting' end);
    else
      raise exception 'invalid';
    end if;

    update public.soil_classes
      set active = a,
          revision = case when op in ('danmaku_toggle', 'award_points', 'award_points_batch', 'mute_student') then revision else revision + 1 end,
          history_count = c.history_count,
          ended_at = c.ended_at,
          danmaku_enabled = c.danmaku_enabled,
          danmaku_anonymous = c.danmaku_anonymous
      where id = r returning * into c;
  end if;

  if c.ended_at is not null then return '{"ended":true}'; end if;

  -- 更新全班快取排行榜（供 300 位學生 O(1) 讀取個人戰績）
  standings_pack := public.soil_compute_standings(r);
  if standings_pack->'byStudent' is distinct from c.standings then
    update public.soil_classes set standings = standings_pack->'byStudent' where id = r;
  end if;

  q := (a#>>'{question,id}')::uuid;
  n := (a->>'roundNumber')::int;

  return jsonb_build_object(
    'sessionId', c.id,
    'courseName', c.title,
    'roster', c.roster,
    'historyCount', c.history_count,
    'revision', c.revision,
    'danmakuEnabled', c.danmaku_enabled,
    'danmakuAnonymous', c.danmaku_anonymous,
    'activeQuestion', a,
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id,
        'name', name,
        'joinedAt', joined_at,
        'lastSeenAt', seen,
        'focused', focused,
        'muted', muted,
        'connected', (seen > now() - interval '75 seconds' and focused)
      ) order by joined_at)
      from public.soil_members where room = r
    ), '[]'::jsonb),
    'answers', coalesce((
      select jsonb_agg(b.value || jsonb_build_object(
        'id', b.request,
        'studentId', m.id,
        'studentName', m.name,
        'submittedAt', b.submitted_at
      ) order by b.submitted_at)
      from public.soil_answers b
      join public.soil_members m on m.room = b.room and m.id = b.student
      where b.room = r and b.question = q and b.turn = n
    ), '[]'::jsonb),
    'danmakuMessages', coalesce((
      select jsonb_agg(msg_row order by created_at asc) from (
        select
          ms.created_at,
          jsonb_build_object(
            'id', ms.id,
            'studentId', ms.student,
            'studentName', m.name,
            'content', ms.content,
            'anonymous', ms.anonymous,
            'createdAt', ms.created_at
          ) as msg_row
        from public.soil_messages ms
        join public.soil_members m on m.room = ms.room and m.id = ms.student
        where ms.room = r
        order by ms.created_at desc
        limit 500
      ) recent_msgs
    ), '[]'::jsonb),
    'leaderboard', coalesce(standings_pack->'list', '[]'::jsonb),
    'teacherPoints', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pt.id,
        'studentId', pt.student,
        'studentName', m.name,
        'points', pt.points,
        'reason', pt.reason,
        'createdAt', pt.created_at
      ) order by pt.created_at desc)
      from public.soil_points pt
      join public.soil_members m on m.room = pt.room and m.id = pt.student
      where pt.room = r
    ), '[]'::jsonb)
  );
end $$;
revoke all on function public.soil_control(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.soil_control(uuid, text, text, jsonb) to service_role;

-- 先移除舊簽名避免 PostgREST 多載歧義，再建立支援 focused 離開畫面偵測的 soil_view
drop function if exists public.soil_view(uuid, uuid);
create or replace function public.soil_view(r uuid, token uuid, focused boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.soil_classes; m public.soil_members; a jsonb; mine jsonb; total int;
  next_focused boolean := coalesce(focused, true);
begin
  select * into c from public.soil_classes where id = r;
  if not found or c.ended_at is not null or c.expires_at <= now() then return '{"ended":true}'; end if;
  select * into m from public.soil_members where room = r and token_hash = encode(sha256(convert_to(token::text, 'UTF8')), 'hex');
  if not found then raise exception 'denied'; end if;

  if m.focused is distinct from next_focused or m.seen < now() - interval '25 seconds' then
    update public.soil_members set seen = now(), focused = next_focused where room = r and id = m.id;
    m.focused := next_focused;
  end if;

  a := c.active - 'previousRound' - 'screenshotPath';
  a := a#-'{question,explanation}';
  if not coalesce((a->>'showCorrectAnswer')::boolean, false) then
    a := a#-'{question,correctIndices}';
  end if;

  select count(*), jsonb_agg(value->>'text' order by submitted_at desc) filter (where value ? 'text')
    into total, mine
    from public.soil_answers
    where room = r and student = m.id
      and question = (a#>>'{question,id}')::uuid
      and turn = (a->>'roundNumber')::int;

  return jsonb_build_object(
    'connected', true,
    'courseName', c.title,
    'roomCode', c.code,
    'activeQuestion', a,
    'mySubmitted', total > 0,
    'mySubmittedTexts', coalesce(mine, '[]'::jsonb),
    'danmakuEnabled', c.danmaku_enabled,
    'danmakuAnonymous', c.danmaku_anonymous,
    'myMuted', m.muted,
    'myStanding', c.standings -> (m.id::text),
    'participantCount', (
      select count(*) from public.soil_members
      where room = r and seen > now() - interval '75 seconds' and public.soil_members.focused
    )
  );
end $$;
revoke all on function public.soil_view(uuid, uuid, boolean) from public, authenticated;
grant execute on function public.soil_view(uuid, uuid, boolean) to anon, service_role;

-- 升級 soil_guest：支援發送彈幕（含 4 秒冷卻、靜音阻擋）與保存手繪 storagePath
create or replace function public.soil_guest(r uuid, token uuid, op text, p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  c public.soil_classes; h text := encode(sha256(convert_to(token::text, 'UTF8')), 'hex'); sid uuid;
  is_muted boolean := false;
  q uuid; n int; k text; v jsonb; req uuid; words text[]; t text;
  last_msg timestamptz; msg_id uuid;
begin
  select * into c from public.soil_classes where id = r for share;
  if not found or c.ended_at is not null or c.expires_at <= now() then return '{"ended":true}'; end if;

  if op = 'join' then
    if c.code is distinct from p->>'roomCode' or coalesce(length(trim(p->>'name')), 0) not between 1 and 40 then
      raise exception 'invalid';
    end if;
    insert into public.soil_members(room, token_hash, name, focused)
      values(r, h, trim(p->>'name'), true)
      on conflict(room, token_hash) do update set seen = now(), focused = true
      returning id into sid;
    return jsonb_build_object('studentId', sid, 'state', public.soil_view(r, token, true));
  end if;

  select id, muted into sid, is_muted from public.soil_members where room = r and token_hash = h for update;
  if sid is null then raise exception 'denied'; end if;

  if op = 'danmaku' then
    if not c.danmaku_enabled then raise exception 'danmaku_closed'; end if;
    if is_muted then raise exception 'muted'; end if;
    t := regexp_replace(trim(coalesce(p->>'content', '')), '\s+', ' ', 'g');
    if coalesce(char_length(t), 0) not between 1 and 80 then raise exception 'invalid'; end if;
    select max(created_at) into last_msg from public.soil_messages where room = r and student = sid;
    if last_msg is not null and last_msg > now() - interval '4 seconds' then
      raise exception 'cooldown';
    end if;
    insert into public.soil_messages(room, student, content, anonymous)
      values(r, sid, t, c.danmaku_anonymous)
      returning id into msg_id;
    update public.soil_members set seen = now(), focused = true where room = r and id = sid;
    return jsonb_build_object('ok', true, 'id', msg_id);
  end if;

  q := (c.active#>>'{question,id}')::uuid;
  n := (c.active->>'roundNumber')::int;
  k := c.active#>>'{question,type}';
  if q is null or q is distinct from (p->>'questionId')::uuid or n is distinct from (p->>'roundNumber')::int
     or c.active->>'status' <> 'collecting' then
    raise exception 'stale';
  end if;

  req := (p->>'request')::uuid;
  if req is null then raise exception 'invalid'; end if;
  if k = 'drawing' and op = 'prepare' then return jsonb_build_object('student', sid); end if;
  if op <> 'submit' then raise exception 'invalid'; end if;

  if k in ('short_answer', 'wordcloud') then
    t := trim(p->>'text');
    if coalesce(length(t), 0) not between 1 and (case when k = 'wordcloud' then 40 else 300 end) then
      raise exception 'invalid';
    end if;
    select array_agg(lower(value->>'text')) into words from public.soil_answers
      where room = r and student = sid and question = q and turn = n and request <> req;
    if k = 'wordcloud' and (cardinality(words) >= 3 or lower(t) = any(words)) then
      raise exception 'words';
    end if;
    v := jsonb_build_object('text', t);
  elsif k = 'mcq' then
    if jsonb_typeof(p->'selectedIndices') is distinct from 'array' or jsonb_array_length(p->'selectedIndices') < 1
       or (jsonb_array_length(p->'selectedIndices') > 1 and not coalesce((c.active#>>'{question,allowMultiple}')::boolean, false))
       or exists(select 1 from jsonb_array_elements(p->'selectedIndices') x where jsonb_typeof(x) <> 'number'
         or x::text !~ '^[0-9]+$' or x::text::int >= coalesce(jsonb_array_length(c.active#>'{question,options}'), 4)) then
      raise exception 'invalid';
    end if;
    select jsonb_build_object('selectedIndices', jsonb_agg(distinct x order by x)) into v
      from jsonb_array_elements(p->'selectedIndices') x;
  elsif k = 'pin' and jsonb_typeof(p->'x') = 'number' and jsonb_typeof(p->'y') = 'number'
    and (p->>'x')::numeric between 0 and 1 and (p->>'y')::numeric between 0 and 1 then
    v := jsonb_build_object('x', p->'x', 'y', p->'y');
  elsif k = 'drawing' and p->>'signed' is not null then
    v := jsonb_build_object('imageDataUrl', p->>'signed', 'storagePath', p->>'storagePath', 'inkOnly', true);
  else
    raise exception 'invalid';
  end if;

  if k not in ('short_answer', 'wordcloud') then
    delete from public.soil_answers where room = r and question = q and student = sid and turn = n and request <> req;
  end if;
  insert into public.soil_answers(room, question, turn, student, request, value)
    values(r, q, n, sid, req, v) on conflict do nothing;
  update public.soil_members set seen = now(), focused = true where room = r and id = sid;
  return jsonb_build_object('submittedTexts', public.soil_view(r, token, true)->'mySubmittedTexts');
end $$;
revoke all on function public.soil_guest(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.soil_guest(uuid, uuid, text, jsonb) to service_role;

-- 匯出整堂課完整紀錄（供下課立即打包 .xlsx 與離線 .html）
create or replace function public.soil_export(r uuid, teacher text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  c public.soil_classes;
  standings_pack jsonb;
begin
  if not exists(select 1 from public.soil_drawing_teacher_keys where key_hash = teacher) then
    raise exception 'denied';
  end if;
  select * into c from public.soil_classes where id = r and owner_hash = teacher;
  if c.id is null then raise exception 'denied'; end if;

  standings_pack := public.soil_compute_standings(r);

  return jsonb_build_object(
    'session', jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'code', c.code,
      'roster', c.roster,
      'createdAt', c.created_at,
      'endedAt', c.ended_at
    ),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id,
        'name', name,
        'joinedAt', joined_at,
        'lastSeenAt', seen,
        'focused', focused,
        'muted', muted,
        'connected', (seen > now() - interval '75 seconds' and focused)
      ) order by joined_at)
      from public.soil_members where room = r
    ), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id,
        'question', q.question->'question',
        'startedAt', coalesce(q.question->>'startedAt', c.created_at::text),
        'screenshotUrl', q.question->>'screenshotDataUrl',
        'screenshotPath', q.question->>'screenshotPath',
        'answers', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.request,
            'roundNumber', a.turn,
            'studentId', a.student,
            'studentName', m.name,
            'submittedAt', a.submitted_at,
            'value', a.value
          ) order by a.turn asc, a.submitted_at asc)
          from public.soil_answers a
          join public.soil_members m on m.room = a.room and m.id = a.student
          where a.room = r and a.question = q.id
        ), '[]'::jsonb)
      ) order by coalesce(q.question->>'startedAt', '') asc, q.id asc)
      from public.soil_questions q where q.room = r
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ms.id,
        'studentId', ms.student,
        'studentName', m.name,
        'content', ms.content,
        'anonymous', ms.anonymous,
        'createdAt', ms.created_at
      ) order by ms.created_at asc)
      from public.soil_messages ms
      join public.soil_members m on m.room = ms.room and m.id = ms.student
      where ms.room = r
    ), '[]'::jsonb),
    'teacherPoints', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pt.id,
        'studentId', pt.student,
        'studentName', m.name,
        'points', pt.points,
        'reason', pt.reason,
        'createdAt', pt.created_at
      ) order by pt.created_at asc)
      from public.soil_points pt
      join public.soil_members m on m.room = pt.room and m.id = pt.student
      where pt.room = r
    ), '[]'::jsonb),
    'standings', coalesce(standings_pack->'list', '[]'::jsonb)
  );
end $$;
revoke all on function public.soil_export(uuid, text) from public, anon, authenticated;
grant execute on function public.soil_export(uuid, text) to service_role;

-- 列出此專案內尚未清理的課堂（供防呆補下載或清理舊雲端暫存）
create or replace function public.soil_list_classes(teacher text)
returns jsonb language plpgsql set search_path = '' as $$
begin
  if not exists(select 1 from public.soil_drawing_teacher_keys where key_hash = teacher) then
    raise exception 'denied';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'code', c.code,
      'createdAt', c.created_at,
      'endedAt', c.ended_at,
      'participantCount', (select count(*) from public.soil_members m where m.room = c.id),
      'questionCount', (select count(*) from public.soil_questions q where q.room = c.id),
      'answerCount', (select count(*) from public.soil_answers a where a.room = c.id),
      'messageCount', (select count(*) from public.soil_messages ms where ms.room = c.id)
    ) order by c.created_at desc)
    from (
      select * from public.soil_classes where owner_hash = teacher order by created_at desc limit 50
    ) c
  ), '[]'::jsonb);
end $$;
revoke all on function public.soil_list_classes(text) from public, anon, authenticated;
grant execute on function public.soil_list_classes(text) to service_role;

-- 安全清除單堂課雲端資料庫紀錄（所有子表因 on delete cascade 自動清除）
create or replace function public.soil_purge(r uuid, teacher text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  deleted_count int := 0;
begin
  if not exists(select 1 from public.soil_drawing_teacher_keys where key_hash = teacher) then
    raise exception 'denied';
  end if;
  delete from public.soil_classes where id = r and owner_hash = teacher;
  get diagnostics deleted_count = row_count;
  return jsonb_build_object('purged', deleted_count > 0);
end $$;
revoke all on function public.soil_purge(uuid, text) from public, anon, authenticated;
grant execute on function public.soil_purge(uuid, text) to service_role;

-- 立即通知 PostgREST 重新載入 schema cache，確保新簽名 soil_view(r, token, focused) 秒速生效
notify pgrst, 'reload schema';
