create function public.soil_join_drawing(p_token uuid, p_hash text, p_name text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  room public.soil_drawing_rooms%rowtype;
  student uuid;
begin
  select * into room from public.soil_drawing_rooms where join_token = p_token for share;
  if not found then return null; end if;
  if room.closed_at is not null or room.closes_at <= clock_timestamp() then
    return jsonb_build_object('closed', true);
  end if;
  insert into public.soil_drawing_students (room_id, token_hash, name)
    values (room.id, p_hash, p_name)
    on conflict (room_id, token_hash) do nothing returning id into student;
  if student is null then
    select id into student from public.soil_drawing_students
      where room_id = room.id and token_hash = p_hash;
  end if;
  return jsonb_build_object('room', to_jsonb(room), 'submitted', exists (
    select 1 from public.soil_drawing_submissions where room_id = room.id and student_id = student
  ));
end;
$$;
revoke execute on function public.soil_join_drawing(uuid,text,text) from public, anon, authenticated;
grant execute on function public.soil_join_drawing(uuid,text,text) to service_role;

create or replace function public.soil_record_drawing(p_room uuid, p_student uuid, p_upload uuid, p_path text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  room public.soil_drawing_rooms%rowtype;
  previous_path text;
begin
  select * into room from public.soil_drawing_rooms where id = p_room for share;
  if not found then
    return 'closed';
  end if;
  select ink_path into previous_path from public.soil_drawing_submissions
    where room_id = p_room and student_id = p_student;
  if previous_path = p_path then
    return 'ok';
  end if;
  if room.closed_at is not null or room.closes_at <= clock_timestamp() then
    return 'closed';
  end if;
  insert into public.soil_drawing_submissions (room_id, student_id, upload_id, ink_path)
    values (p_room, p_student, p_upload, p_path)
    on conflict (room_id, student_id) do update
      set upload_id = excluded.upload_id, ink_path = excluded.ink_path, submitted_at = now();
  return 'ok';
end;
$$;

revoke execute on function public.soil_record_drawing(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.soil_record_drawing(uuid, uuid, uuid, text) to service_role;
