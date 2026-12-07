-- Supabase SQL Editorでこのファイル全体を実行してください。
create extension if not exists pgcrypto;
create table if not exists public.rooms (
 id uuid primary key default gen_random_uuid(),
 invite_code text unique not null default upper(substr(encode(gen_random_bytes(8),'hex'),1,8)),
 created_at timestamptz not null default now()
);
create table if not exists public.members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 room_id uuid not null references public.rooms(id) on delete cascade,
 display_name text not null default 'メンバー',
 joined_at timestamptz not null default now()
);
create table if not exists public.workouts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 room_id uuid not null references public.rooms(id) on delete cascade,
 kind text not null check(kind in ('strength','walk')),
 completed jsonb not null default '[]'::jsonb,
 total integer not null default 0,
 logged_on date not null default current_date,
 created_at timestamptz not null default now()
);
create table if not exists public.metrics (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 room_id uuid not null references public.rooms(id) on delete cascade,
 person_label text not null,
 weight numeric(5,1),
 waist numeric(5,1),
 recorded_at timestamptz not null default now(),
 constraint metric_has_value check(weight is not null or waist is not null)
);
alter table public.rooms enable row level security;
alter table public.members enable row level security;
alter table public.workouts enable row level security;
alter table public.metrics enable row level security;
create or replace function public.is_room_member(rid uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.members where user_id=auth.uid() and room_id=rid) $$;
create policy "members can read own room members" on public.members for select to authenticated using (public.is_room_member(room_id));
create policy "members can update own profile" on public.members for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and public.is_room_member(room_id));
create policy "members read room workouts" on public.workouts for select to authenticated using(public.is_room_member(room_id));
create policy "members add own workouts" on public.workouts for insert to authenticated with check(user_id=auth.uid() and public.is_room_member(room_id));
create policy "members read room metrics" on public.metrics for select to authenticated using(public.is_room_member(room_id));
create policy "members add own metrics" on public.metrics for insert to authenticated with check(user_id=auth.uid() and public.is_room_member(room_id));
create policy "room members read room" on public.rooms for select to authenticated using(public.is_room_member(id));
create or replace function public.create_pair_room(p_display_name text)
returns text language plpgsql security definer set search_path=public
as $$
declare rid uuid; code text;
begin
 if auth.uid() is null then raise exception 'ログインしてください'; end if;
 if exists(select 1 from public.members where user_id=auth.uid()) then raise exception 'すでにルームに参加しています'; end if;
 insert into public.rooms default values returning id,invite_code into rid,code;
 insert into public.members(user_id,room_id,display_name) values(auth.uid(),rid,left(coalesce(nullif(trim(p_display_name),''),'メンバー'),24));
 return code;
end $$;
create or replace function public.join_pair_room(p_invite_code text,p_display_name text)
returns void language plpgsql security definer set search_path=public
as $$
declare rid uuid;
begin
 if auth.uid() is null then raise exception 'ログインしてください'; end if;
 if exists(select 1 from public.members where user_id=auth.uid()) then raise exception 'すでにルームに参加しています'; end if;
 select id into rid from public.rooms where invite_code=upper(trim(p_invite_code));
 if rid is null then raise exception '招待コードが見つかりません'; end if;
 if (select count(*) from public.members where room_id=rid)>=2 then raise exception 'このルームは満員です'; end if;
 insert into public.members(user_id,room_id,display_name) values(auth.uid(),rid,left(coalesce(nullif(trim(p_display_name),''),'メンバー'),24));
end $$;
revoke all on function public.create_pair_room(text) from public;
revoke all on function public.join_pair_room(text,text) from public;
grant execute on function public.create_pair_room(text) to authenticated;
grant execute on function public.join_pair_room(text,text) to authenticated;
grant select on public.rooms,public.members,public.workouts,public.metrics to authenticated;
grant insert on public.workouts,public.metrics to authenticated;
grant update(display_name) on public.members to authenticated;
