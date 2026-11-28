-- =============================================
-- Lector 初期テーブル定義
-- =============================================

-- =============================================
-- 1. profiles（Supabase Auth と連動）
-- =============================================
create table if not exists public.profiles (
  id            uuid        primary key references auth.users(id) on delete cascade,
  username      text        unique,
  display_name  text,
  avatar_url    text,
  bio           text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.profiles is 'ユーザープロフィール（auth.usersと1:1対応）';

-- RLS 有効化
alter table public.profiles enable row level security;

-- 自分のプロフィールのみ読み取り可
create policy "profiles: own read"
  on public.profiles for select
  using (id = auth.uid());

-- 自分のプロフィールのみ作成可
create policy "profiles: own insert"
  on public.profiles for insert
  with check (id = auth.uid());

-- 自分のプロフィールのみ更新可
create policy "profiles: own update"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- updated_at を自動更新するトリガー関数
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- =============================================
-- 2. books（書籍マスタ・APIキャッシュ）
-- =============================================
create table if not exists public.books (
  id          uuid        primary key default gen_random_uuid(),
  isbn        text        unique,
  title       text        not null,
  author      text        not null default '',
  publisher   text,
  cover_url   text,
  genre       text,
  page_count  integer,
  created_at  timestamptz not null default now()
);

comment on table public.books is '書籍マスタ。openBD / NDL APIのキャッシュを兼ねる';

-- RLS 有効化（books は全認証ユーザーが読み取り可能、書き込みはサーバーのみ）
alter table public.books enable row level security;

-- 認証済みユーザーは全件読み取り可
create policy "books: authenticated read"
  on public.books for select
  to authenticated
  using (true);

-- 認証済みユーザーは挿入可（APIキャッシュ保存のため）
create policy "books: authenticated insert"
  on public.books for insert
  to authenticated
  with check (true);

-- ISBN によるユニーク検索用インデックス
create index if not exists books_isbn_idx on public.books (isbn);
create index if not exists books_title_idx on public.books using gin(to_tsvector('simple', title));

-- =============================================
-- 3. user_books（読書記録・中心テーブル）
-- =============================================
do $$ begin
  create type public.reading_status as enum ('want', 'reading', 'done');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.user_books (
  id           uuid                   primary key default gen_random_uuid(),
  user_id      uuid                   not null references auth.users(id) on delete cascade,
  book_id      uuid                   not null references public.books(id) on delete cascade,
  status       public.reading_status  not null default 'want',
  rating       smallint               check (rating between 1 and 5),
  memo         text,
  started_at   timestamptz,
  finished_at  timestamptz,
  reading_days integer,
  created_at   timestamptz            not null default now(),
  updated_at   timestamptz            not null default now(),
  -- 同一ユーザーが同じ本を重複登録しない
  unique (user_id, book_id)
);

comment on table public.user_books is 'ユーザーごとの読書記録（積読・読書中・読了）';

-- RLS 有効化
alter table public.user_books enable row level security;

-- 自分の読書記録のみ読み取り可
create policy "user_books: own read"
  on public.user_books for select
  using (user_id = auth.uid());

-- 自分の読書記録のみ作成可
create policy "user_books: own insert"
  on public.user_books for insert
  with check (user_id = auth.uid());

-- 自分の読書記録のみ更新可
create policy "user_books: own update"
  on public.user_books for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 自分の読書記録のみ削除可
create policy "user_books: own delete"
  on public.user_books for delete
  using (user_id = auth.uid());

-- updated_at 自動更新
create trigger user_books_updated_at
  before update on public.user_books
  for each row execute function public.set_updated_at();

-- ユーザー別ステータス検索用インデックス
create index if not exists user_books_user_id_idx    on public.user_books (user_id);
create index if not exists user_books_status_idx     on public.user_books (user_id, status);
create index if not exists user_books_created_at_idx on public.user_books (user_id, created_at desc);
