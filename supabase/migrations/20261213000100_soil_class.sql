create table public.soil_classes (
  id uuid primary key, owner_hash text not null references public.soil_drawing_teacher_keys,
  code text not null, title text not null, roster jsonb not null,
  active jsonb, history_count int not null default 0, revision int not null default 0,
  expires_at timestamptz not null default now() + interval '8 hours', ended_at timestamptz
);
create table public.soil_members (
  room uuid references public.soil_classes on delete cascade, id uuid default gen_random_uuid(),
  token_hash text not null, name text not null, joined_at timestamptz default now(), seen timestamptz default now(),
  primary key(room,id), unique(room,token_hash)
);
create table public.soil_questions (
  room uuid references public.soil_classes on delete cascade, id uuid, question jsonb not null,
  primary key(room,id)
);
create table public.soil_answers (
  room uuid, question uuid, turn int, student uuid, request uuid, value jsonb not null,
  submitted_at timestamptz default now(), primary key(room,question,turn,student,request),
  foreign key(room,student) references public.soil_members on delete cascade,
  foreign key(room,question) references public.soil_questions on delete cascade
);
alter table public.soil_classes enable row level security;
alter table public.soil_members enable row level security;
alter table public.soil_questions enable row level security;
alter table public.soil_answers enable row level security;
revoke all on public.soil_classes, public.soil_members, public.soil_questions, public.soil_answers from public, anon, authenticated;
grant select,insert,update,delete on public.soil_classes, public.soil_members, public.soil_questions, public.soil_answers to service_role;

create function public.soil_control(r uuid, teacher text, op text, p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  c public.soil_classes; a jsonb; q uuid; n int; summary jsonb; counts jsonb;
begin
  if not exists(select 1 from public.soil_drawing_teacher_keys where key_hash=teacher) then raise exception 'denied'; end if;
  if op='start' then
    insert into public.soil_classes(id,owner_hash,code,title,roster)
      values(r,teacher,p->>'code',p->>'title',p->'roster') on conflict do nothing;
  end if;
  if op='read' then
    select * into c from public.soil_classes where id=r and owner_hash=teacher;
  else
    select * into c from public.soil_classes where id=r and owner_hash=teacher for update;
  end if;
  if c.id is null then raise exception 'denied'; end if;
  if c.ended_at is not null or c.expires_at<=now() then return '{"ended":true}'; end if;
  a:=c.active;
  if op not in ('read','start') then
    if op='stop' then c.ended_at:=now();
    elsif (p->>'revision')::int is distinct from c.revision then raise exception 'stale';
    elsif op='launch' then
      q:=gen_random_uuid();
      a:=jsonb_build_object('question',(p->'question')||jsonb_build_object('id',q),
        'startedAt',now(),'roundNumber',1,'status','collecting','showCorrectAnswer',false,
        'screenshotDataUrl',p->>'screenshotDataUrl');
      insert into public.soil_questions values(r,q,a);
      c.history_count:=c.history_count+1;
    elsif op='clear' then a:=null;
    elsif a is null then raise exception 'stale';
    elsif op='rerun' then
      q:=(a#>>'{question,id}')::uuid;
      n:=(a->>'roundNumber')::int;
      select jsonb_build_object('roundNumber',n,'totalResponses',count(distinct student))
        into summary from public.soil_answers where room=r and question=q and turn=n;
      if a#>>'{question,type}'='mcq' then
        select jsonb_agg((select count(*) from public.soil_answers where room=r and question=q and turn=n
          and value->'selectedIndices' @> jsonb_build_array(i)) order by i) into counts
          from generate_series(0,coalesce(jsonb_array_length(a#>'{question,options}'),4)-1) i;
        summary:=summary||jsonb_build_object('mcqOptionCounts',counts);
      end if;
      a:=a||jsonb_build_object('previousRound',summary,'roundNumber',n+1,'status','collecting','startedAt',now(),'showCorrectAnswer',false);
    elsif op='reveal' then a:=a||jsonb_build_object('showCorrectAnswer',not (a->>'showCorrectAnswer')::boolean);
    elsif op in ('close','reopen') then a:=a||jsonb_build_object('status',case when op='close' then 'closed' else 'collecting' end);
    else raise exception 'invalid'; end if;
    update public.soil_classes set active=a, revision=revision+1, history_count=c.history_count, ended_at=c.ended_at where id=r returning * into c;
  end if;
  if c.ended_at is not null then return '{"ended":true}'; end if;
  q:=(a#>>'{question,id}')::uuid;
  n:=(a->>'roundNumber')::int;
  return jsonb_build_object('courseName',c.title,'roster',c.roster,'historyCount',c.history_count,'revision',c.revision,
    'activeQuestion',a,'participants',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,
      'joinedAt',joined_at,'connected',seen>now()-interval '75 seconds') order by joined_at) from public.soil_members where room=r),'[]'),
    'answers',coalesce((select jsonb_agg(b.value||jsonb_build_object('id',b.request,'studentId',m.id,'studentName',m.name,'submittedAt',b.submitted_at)
      order by b.submitted_at) from public.soil_answers b join public.soil_members m on m.room=b.room and m.id=b.student
      where b.room=r and b.question=q and b.turn=n),'[]'));
end $$;
revoke all on function public.soil_control from public,anon,authenticated;
grant execute on function public.soil_control to service_role;

-- Only the student's own answers and the currently visible question leave this function.
create function public.soil_view(r uuid, token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.soil_classes; m public.soil_members; a jsonb; mine jsonb; total int;
begin
  select * into c from public.soil_classes where id=r;
  if not found or c.ended_at is not null or c.expires_at<=now() then return '{"ended":true}'; end if;
  select * into m from public.soil_members where room=r and token_hash=encode(sha256(convert_to(token::text,'UTF8')),'hex');
  if not found then raise exception 'denied'; end if;
  if m.seen<now()-interval '30 seconds' then update public.soil_members set seen=now() where room=r and id=m.id; end if;
  a:=c.active-'previousRound';
  a:=a#-'{question,explanation}';
  if not (a->>'showCorrectAnswer')::boolean then a:=a#-'{question,correctIndices}'; end if;
  select count(*),jsonb_agg(value->>'text' order by submitted_at desc) filter(where value ? 'text')
    into total,mine from public.soil_answers where room=r and student=m.id and question=(a#>>'{question,id}')::uuid and turn=(a->>'roundNumber')::int;
  return jsonb_build_object('connected',true,'courseName',c.title,'roomCode',c.code,'activeQuestion',a,
    'mySubmitted',total>0,'mySubmittedTexts',coalesce(mine,'[]'),'participantCount',
    (select count(*) from public.soil_members where room=r and seen>now()-interval '75 seconds'));
end $$;
revoke all on function public.soil_view from public,authenticated;
grant execute on function public.soil_view to anon,service_role;

create function public.soil_guest(r uuid, token uuid, op text, p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  c public.soil_classes; h text:=encode(sha256(convert_to(token::text,'UTF8')),'hex'); sid uuid;
  q uuid; n int; k text; v jsonb; req uuid; words text[]; t text;
begin
  select * into c from public.soil_classes where id=r for share;
  if not found or c.ended_at is not null or c.expires_at<=now() then return '{"ended":true}'; end if;
  if op='join' then
    if c.code is distinct from p->>'roomCode' or coalesce(length(trim(p->>'name')),0) not between 1 and 40 then raise exception 'invalid'; end if;
    insert into public.soil_members(room,token_hash,name) values(r,h,trim(p->>'name'))
      on conflict(room,token_hash) do update set seen=now() returning id into sid;
    return jsonb_build_object('studentId',sid,'state',public.soil_view(r,token));
  end if;
  select id into sid from public.soil_members where room=r and token_hash=h for update;
  if sid is null then raise exception 'denied'; end if;
  q:=(c.active#>>'{question,id}')::uuid;
  n:=(c.active->>'roundNumber')::int;
  k:=c.active#>>'{question,type}';
  if q is null or q is distinct from (p->>'questionId')::uuid or n is distinct from (p->>'roundNumber')::int
     or c.active->>'status'<>'collecting' then raise exception 'stale'; end if;
  req:=(p->>'request')::uuid;
  if req is null then raise exception 'invalid'; end if;
  if k='drawing' and op='prepare' then return jsonb_build_object('student',sid); end if;
  if op<>'submit' then raise exception 'invalid'; end if;
  if k in ('short_answer','wordcloud') then
    t:=trim(p->>'text');
    if coalesce(length(t),0) not between 1 and (case when k='wordcloud' then 40 else 300 end) then raise exception 'invalid'; end if;
    select array_agg(lower(value->>'text')) into words from public.soil_answers
      where room=r and student=sid and question=q and turn=n and request<>req;
    if k='wordcloud' and (cardinality(words)>=3 or lower(t)=any(words)) then raise exception 'words'; end if;
    v:=jsonb_build_object('text',t);
  elsif k='mcq' then
    if jsonb_typeof(p->'selectedIndices') is distinct from 'array' or jsonb_array_length(p->'selectedIndices')<1
       or (jsonb_array_length(p->'selectedIndices')>1 and not coalesce((c.active#>>'{question,allowMultiple}')::boolean,false))
       or exists(select 1 from jsonb_array_elements(p->'selectedIndices') x where jsonb_typeof(x)<>'number'
         or x::text !~ '^[0-9]+$' or x::text::int>=coalesce(jsonb_array_length(c.active#>'{question,options}'),4)) then raise exception 'invalid'; end if;
    select jsonb_build_object('selectedIndices',jsonb_agg(distinct x order by x)) into v from jsonb_array_elements(p->'selectedIndices') x;
  elsif k='pin' and jsonb_typeof(p->'x')='number' and jsonb_typeof(p->'y')='number'
    and (p->>'x')::numeric between 0 and 1 and (p->>'y')::numeric between 0 and 1 then
    v:=jsonb_build_object('x',p->'x','y',p->'y');
  elsif k='drawing' and p->>'signed' is not null then
    v:=jsonb_build_object('imageDataUrl',p->>'signed','inkOnly',true);
  else raise exception 'invalid'; end if;
  if k not in ('short_answer','wordcloud') then
    delete from public.soil_answers where room=r and question=q and student=sid and turn=n and request<>req;
  end if;
  insert into public.soil_answers(room,question,turn,student,request,value) values(r,q,n,sid,req,v) on conflict do nothing;
  return jsonb_build_object('submittedTexts',public.soil_view(r,token)->'mySubmittedTexts');
end $$;
revoke all on function public.soil_guest from public,anon,authenticated;
grant execute on function public.soil_guest to service_role;
