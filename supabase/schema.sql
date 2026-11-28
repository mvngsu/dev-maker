-- 개발자 키우기: 수파베이스 스키마
-- Supabase 대시보드 → SQL Editor 에 통째로 붙여 넣고 Run.

-- ───── 클라우드 세이브: 로그인한 사람마다 한 판 ─────
create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data text not null,                 -- 게임 상태 JSON
  name text,
  age int,
  game_date text,
  updated_at timestamptz not null default now(),
  constraint saves_size check (octet_length(data) < 2000000)
);

alter table public.saves enable row level security;

drop policy if exists "saves: 본인 것만 읽기" on public.saves;
create policy "saves: 본인 것만 읽기" on public.saves
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "saves: 본인 것만 쓰기" on public.saves;
create policy "saves: 본인 것만 쓰기" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "saves: 본인 것만 고치기" on public.saves;
create policy "saves: 본인 것만 고치기" on public.saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "saves: 본인 것만 지우기" on public.saves;
create policy "saves: 본인 것만 지우기" on public.saves
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.saves to authenticated;

-- ───── 명예의 전당: 누구나 보고, 누구나 결과를 올릴 수 있다 ─────
create table if not exists public.hall_of_fame (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null,
  origin text,
  field text,
  ending text,
  ending_name text,
  title text,
  max_salary bigint not null default 0,
  net_worth bigint not null default 0,
  commits int not null default 0,
  end_age int,
  max_valuation bigint not null default 0,
  result jsonb not null,
  created_at timestamptz not null default now(),
  constraint hof_name check (char_length(name) between 1 and 20),
  constraint hof_ranges check (
    max_salary between 0 and 10000000
    and net_worth between -1000000000 and 100000000000
    and commits between 0 and 10000000
    and max_valuation between 0 and 100000000000
  ),
  constraint hof_size check (octet_length(result::text) < 20000)
);

create index if not exists hof_salary on public.hall_of_fame (max_salary desc);
create index if not exists hof_worth on public.hall_of_fame (net_worth desc);
create index if not exists hof_commits on public.hall_of_fame (commits desc);
create index if not exists hof_recent on public.hall_of_fame (created_at desc);

alter table public.hall_of_fame enable row level security;

drop policy if exists "hof: 누구나 보기" on public.hall_of_fame;
create policy "hof: 누구나 보기" on public.hall_of_fame
  for select to anon, authenticated using (true);
-- 로그인 없이 올릴 수 있다. 로그인했다면 본인 계정으로만.
drop policy if exists "hof: 누구나 올리기" on public.hall_of_fame;
create policy "hof: 누구나 올리기" on public.hall_of_fame
  for insert to anon, authenticated with check (user_id is null or user_id = (select auth.uid()));

grant select, insert on public.hall_of_fame to anon, authenticated;
