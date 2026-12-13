create table profiles(user_id uuid primary key references auth.users on delete cascade, id uuid not null, payload jsonb not null check(jsonb_typeof(payload->'raw')='boolean'));
create table scenarios(user_id uuid not null references auth.users on delete cascade,id uuid default gen_random_uuid(),name text not null check(length(trim(name)) between 1 and 200),primary key(user_id,id), unique(user_id,name));
create table runs(user_id uuid not null references auth.users on delete cascade,id uuid not null,scenario_id uuid not null,started_at timestamptz not null,source_fingerprint text not null check(source_fingerprint ~ '^[a-f0-9]{64}$'),payload jsonb not null,score numeric generated always as ((payload->>'score')::numeric) stored not null,primary key(user_id,id),foreign key(user_id,scenario_id) references scenarios,unique(user_id,source_fingerprint),check((payload->>'accuracy')::numeric between 0 and 100),check(payload->>'source' in ('PERF','CSV','Manual') and payload ?& array['source','scenario','started_at','score']));
create index on runs(user_id,scenario_id,started_at);
create index on runs(user_id,started_at desc);
create table sessions(user_id uuid not null references auth.users on delete cascade,id uuid not null,payload jsonb not null check(payload ?& array['start','end'] and (payload->>'start')::timestamptz <= (payload->>'end')::timestamptz), primary key(user_id,id));
create table session_runs(user_id uuid not null,id uuid not null,payload jsonb not null,session_id uuid not null,run_id uuid not null,primary key(user_id,id),foreign key(user_id,session_id) references sessions on delete cascade, foreign key(user_id,run_id) references runs on delete cascade, unique(user_id,session_id,run_id));
create table equipment_profiles(user_id uuid not null references auth.users on delete cascade,id uuid not null,payload jsonb not null check(payload ?& array['mouse','start'] and (payload->>'dpi')::numeric>0),primary key(user_id,id));
create table baselines(user_id uuid not null references auth.users on delete cascade,id uuid not null,payload jsonb not null check(payload ?& array['scenario','value','date'] and jsonb_typeof(payload->'value')='number'),primary key(user_id,id));
create table imports(user_id uuid not null references auth.users on delete cascade,id uuid not null,payload jsonb not null check(payload ?& array['date','inserted','failed','duplicates']),primary key(user_id,id));
do $$ declare t text; begin
foreach t in array array['profiles','scenarios','runs','sessions','session_runs','equipment_profiles','baselines','imports'] loop
 execute format('alter table %I enable row level security',t);
 execute format('grant select,insert,update,delete on %I to authenticated',t);
 execute format('create policy owner on %I for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',t);
end loop; end $$;
create function add_runs(batch jsonb) returns integer language plpgsql security invoker set search_path=public as $$
declare n int;
begin
if jsonb_array_length(batch)>500 then raise exception 'Batch too large';end if;
insert into scenarios(user_id,name) select distinct auth.uid(),v->>'scenario' from jsonb_array_elements(batch) v on conflict do nothing;
insert into runs(user_id,id,scenario_id,started_at,source_fingerprint,payload)
select auth.uid(),(v->>'id')::uuid,s.id,(v->>'started_at')::timestamptz,v->>'source_fingerprint',v from jsonb_array_elements(batch) v join scenarios s on s.user_id=auth.uid() and s.name=v->>'scenario'
on conflict(user_id,source_fingerprint) do nothing;
get diagnostics n=row_count;return n;
end $$;
create function clear_lab() returns void language plpgsql security invoker set search_path=public as $$
begin
delete from runs where user_id=auth.uid();delete from sessions where user_id=auth.uid();delete from scenarios where user_id=auth.uid();delete from equipment_profiles where user_id=auth.uid();delete from baselines where user_id=auth.uid();delete from imports where user_id=auth.uid();delete from profiles where user_id=auth.uid();
end $$;
