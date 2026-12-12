create table public.soil_drawing_rooms (
  id uuid primary key,
  join_token uuid not null unique default gen_random_uuid(),
  title text not null,
  prompt text not null,
  background_path text not null,
  created_at timestamptz not null default now(),
  closes_at timestamptz not null default (now() + interval '4 hours'),
  closed_at timestamptz
);

create table public.soil_drawing_teacher_keys (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$')
);

create table public.soil_drawing_students (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.soil_drawing_rooms on delete cascade,
  token_hash text not null,
  name text not null,
  unique (room_id, token_hash),
  unique (room_id, id)
);

create table public.soil_drawing_submissions (
  room_id uuid not null,
  student_id uuid not null,
  upload_id uuid not null,
  ink_path text not null,
  submitted_at timestamptz not null default now(),
  primary key (room_id, student_id),
  foreign key (room_id, student_id) references public.soil_drawing_students (room_id, id) on delete cascade
);

alter table public.soil_drawing_rooms enable row level security;
alter table public.soil_drawing_students enable row level security;
alter table public.soil_drawing_submissions enable row level security;
alter table public.soil_drawing_teacher_keys enable row level security;
revoke all on public.soil_drawing_rooms, public.soil_drawing_students, public.soil_drawing_submissions from anon, authenticated;
revoke all on public.soil_drawing_teacher_keys from anon, authenticated;
grant select, insert, update, delete on public.soil_drawing_rooms, public.soil_drawing_students, public.soil_drawing_submissions to service_role;
grant select on public.soil_drawing_teacher_keys to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('soil-drawing-pilot', 'soil-drawing-pilot', false, 2097152, array['image/jpeg', 'image/png']);

create function public.soil_record_drawing(p_room uuid, p_student uuid, p_upload uuid, p_path text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  room public.soil_drawing_rooms%rowtype;
  previous_path text;
begin
  select * into room from public.soil_drawing_rooms where id = p_room for update;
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
