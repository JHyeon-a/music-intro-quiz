-- =====================================================================
-- 인트로 퀴즈 · 코드 + 비밀번호로 곡 세트 저장/불러오기
--
-- 사용법: Supabase 대시보드 > SQL Editor > New query 에 이 파일 내용을
--         통째로 붙여넣고 Run. 여러 번 실행해도 괜찮아요.
--         (자세한 순서: docs/supabase-setup.md)
--
-- 보안 모델 (종단간 암호화)
--  * 곡 목록은 브라우저에서 AES-GCM으로 암호화된 뒤에만 이곳에 와요.
--    서버(그리고 데이터베이스 관리자)는 곡 제목·가수·링크를 볼 수 없어요.
--  * code_hash  : 코드의 SHA-256. 코드 원문은 서버로 오지 않아요.
--  * auth_hash  : 비밀번호에서 브라우저가 만든 인증 키(auth key)의 SHA-256.
--                 인증 키는 PBKDF2 60만 회 + HKDF로 만든 256비트 값이라, 서버에서 bcrypt 같은 느린 해시를
--                 한 번 더 돌려도 더 안전해지지 않아요 (공개 키만으로 서버 CPU를 태우는 통로만 생겨요).
--                 해시끼리 비교하므로 비교 시간으로 인증 키를 알아낼 수도 없어요.
--                 비밀번호와 암호화 키는 서버로 오지 않아요.
--  * 표는 RLS를 켜고 정책을 하나도 두지 않아서 공개 키로 직접 읽거나 쓸 수 없어요.
--    아래 두 함수(save_song_set, load_song_set)로만 접근해요.
--  * 같은 코드에 틀린 키를 5번 보내면 10분 동안 잠겨요. 그 뒤로는 맞는 키로 성공할 때까지
--    틀릴 때마다 바로 다시 잠기고, 잠금 시간이 20분 → 40분 → 1시간(최대)으로 늘어나요.
--    잠금이 풀려도 틀린 횟수는 남고, 맞는 키로 성공해야만 0으로 돌아가요.
--  * 덮어쓸 때는 바로 전 저장본을 하나 남겨 둬요 (prev_*). load_song_set(..., p_previous => true)로 불러와요.
--  * 무료 데이터베이스(500MB)가 가득 차서 읽기 전용이 되지 않도록:
--      - 곡 세트 하나는 암호문 80만 자(약 780KB, 보통 곡 2,000개 남짓)까지
--      - 전체는 5,000개, 암호문 합계 250MB(이전 저장본 포함)까지  → 넘으면 'full'
--      - 새 코드는 같은 IP에서 24시간에 10개까지, 같은 코드는 5초에 한 번만 저장 → 넘으면 'rate_limited'
-- =====================================================================

-- digest(SHA-256), hmac, gen_random_bytes용. Supabase에는 보통 이미 켜져 있어요.
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 표
-- ---------------------------------------------------------------------
create table if not exists public.song_sets (
  code_hash       text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  auth_hash       text not null,
  ciphertext      text not null,
  iv              text not null,
  prev_ciphertext text,
  prev_iv         text,
  prev_updated_at timestamptz,
  failed_attempts integer not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- 이 파일의 이전 판으로 표를 먼저 만들었어도 새 열이 생기도록
alter table public.song_sets add column if not exists prev_ciphertext text;
alter table public.song_sets add column if not exists prev_iv text;
alter table public.song_sets add column if not exists prev_updated_at timestamptz;

comment on table public.song_sets is
  '인트로 퀴즈 곡 세트 (브라우저에서 암호화된 데이터만 저장). save_song_set / load_song_set 함수로만 접근.';

-- 새 코드를 만든 기록 (IP별 24시간 제한용). IP 원문 대신 아래 비밀 값으로 HMAC한 값만 남기고, 24시간이 지나면 지워요.
create table if not exists public.song_set_creations (
  ip_hash    text not null,
  created_at timestamptz not null default now()
);
create index if not exists song_set_creations_ip_idx on public.song_set_creations (ip_hash, created_at);

comment on table public.song_set_creations is
  '인트로 퀴즈 · 새 코드 만들기 기록 (IP를 HMAC한 값, 24시간 뒤 자동 삭제). save_song_set만 씀.';

-- 이 프로젝트에만 있는 무작위 비밀 값 (처음 실행할 때 한 번 만들어져요)
create table if not exists public.song_set_salt (
  id   integer primary key default 1 check (id = 1),
  salt bytea not null default extensions.gen_random_bytes(32)
);
insert into public.song_set_salt default values on conflict do nothing;

-- RLS를 켜고 정책은 만들지 않는다 = anon/authenticated는 행을 하나도 못 본다
alter table public.song_sets enable row level security;
alter table public.song_set_creations enable row level security;
alter table public.song_set_salt enable row level security;

-- 표 권한도 거둬서 공개 키(Data API)로는 아예 접근하지 못하게
revoke all on table public.song_sets, public.song_set_creations, public.song_set_salt from public;
revoke all on table public.song_sets, public.song_set_creations, public.song_set_salt from anon, authenticated;

-- ---------------------------------------------------------------------
-- 저장: 'created' | 'updated' | 'wrong' | 'locked' | 'invalid' | 'full' | 'rate_limited'
-- ---------------------------------------------------------------------
create or replace function public.save_song_set(
  p_code_hash  text,
  p_auth_key   text,
  p_ciphertext text,
  p_iv         text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- 암호문 최대 길이 (src/lib/cloud/api.ts의 MAX_CIPHERTEXT_LENGTH와 같아야 함)
  c_max_length   constant integer  := 800000;
  -- 전체 곡 세트 수와 암호문 합계(이전 저장본 포함). 무료 500MB 안에서 넉넉히 남도록
  c_max_rows     constant integer  := 5000;
  c_max_bytes    constant bigint   := 250 * 1024 * 1024;
  -- 같은 IP에서 24시간 동안 새로 만들 수 있는 코드 수
  c_daily_new    constant integer  := 10;
  -- 같은 코드를 다시 저장할 수 있을 때까지
  c_min_interval constant interval := interval '5 seconds';
  -- 이만큼 틀리면 잠금 시작
  c_lock_after   constant integer  := 5;
  v_row     public.song_sets%rowtype;
  v_fails   integer;
  v_until   timestamptz;
  v_rows    bigint;
  v_bytes   bigint;
  v_headers jsonb;
  v_ip      text;
  v_ip_hash text;
begin
  -- 형식 검사: 해시·키는 hex 64자, IV는 12바이트(base64 16자), 암호문은 base64 c_max_length자 이하
  if p_code_hash is null or p_code_hash !~ '^[0-9a-f]{64}$'
     or p_auth_key is null or p_auth_key !~ '^[0-9a-f]{64}$'
     or p_iv is null or p_iv !~ '^[A-Za-z0-9+/]{16}$'
     or p_ciphertext is null
     or length(p_ciphertext) < 24
     or length(p_ciphertext) > c_max_length
     or length(p_ciphertext) % 4 <> 0
     or p_ciphertext !~ '^[A-Za-z0-9+/]+={0,2}$'
  then
    return 'invalid';
  end if;

  select * into v_row
    from public.song_sets
   where code_hash = p_code_hash
   for update;

  if not found then
    -- 새로 만들기는 한 번에 하나씩 (전체 개수·IP별 횟수 검사가 동시 요청 사이로 새지 않게).
    -- 기다리는 동안 같은 코드가 먼저 만들어졌을 수 있으니 다시 찾는다.
    perform pg_advisory_xact_lock(4207310001);
    select * into v_row
      from public.song_sets
     where code_hash = p_code_hash
     for update;
  end if;

  if not found then
    -- 전체 한도: 넘으면 새 코드는 못 만들지만, 이미 있는 코드의 저장·불러오기는 계속 된다
    select count(*), coalesce(sum(octet_length(ciphertext) + coalesce(octet_length(prev_ciphertext), 0)), 0)
      into v_rows, v_bytes
      from public.song_sets;
    if v_rows >= c_max_rows or v_bytes + octet_length(p_ciphertext) > c_max_bytes then
      return 'full';
    end if;

    -- IP별 한도. Data API(PostgREST)가 넘겨 주는 요청 헤더에서 접속 IP를 읽는다:
    -- Supabase 앞단(Cloudflare)이 덮어쓰는 cf-connecting-ip를 먼저, 없으면 x-forwarded-for의 첫 번째.
    -- 헤더가 없으면(SQL Editor 등) IP별 한도만 건너뛰고 전체 한도는 그대로 적용한다.
    begin
      v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    exception when others then
      v_headers := null;
    end;
    v_ip := coalesce(
      nullif(btrim(v_headers ->> 'cf-connecting-ip'), ''),
      nullif(btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), '')
    );
    if v_ip is not null then
      select encode(extensions.hmac(convert_to(v_ip, 'UTF8'), s.salt, 'sha256'), 'hex')
        into v_ip_hash
        from public.song_set_salt s
       where s.id = 1;
    end if;
    if v_ip_hash is not null then
      delete from public.song_set_creations where created_at < now() - interval '24 hours';
      if (select count(*) from public.song_set_creations where ip_hash = v_ip_hash) >= c_daily_new then
        return 'rate_limited';
      end if;
      insert into public.song_set_creations (ip_hash) values (v_ip_hash);
    end if;

    insert into public.song_sets (code_hash, auth_hash, ciphertext, iv)
    values (
      p_code_hash,
      encode(extensions.digest(p_auth_key, 'sha256'), 'hex'),
      p_ciphertext,
      p_iv
    );
    return 'created';
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return 'locked';
  end if;

  if v_row.auth_hash is distinct from encode(extensions.digest(p_auth_key, 'sha256'), 'hex') then
    -- 5번째부터는 틀릴 때마다 잠근다: 10분, 20분, 40분, 그 뒤로는 1시간 (성공해야만 횟수가 0이 됨)
    v_fails := v_row.failed_attempts + 1;
    if v_fails >= c_lock_after then
      v_until := now() + least(interval '1 hour',
                               interval '10 minutes' * power(2, least(v_fails - c_lock_after, 3)));
    end if;
    update public.song_sets
       set failed_attempts = v_fails,
           locked_until = v_until
     where code_hash = p_code_hash;
    return case when v_until is null then 'wrong' else 'locked' end;
  end if;

  -- 같은 행을 쉬지 않고 덮어써서 데이터베이스를 부풀리지 못하게
  if v_row.updated_at > now() - c_min_interval then
    return 'rate_limited';
  end if;

  -- 이전 저장본 자리를 이번 것으로 바꾸면 행이 커지는 경우에만 전체 용량을 확인한다
  if octet_length(p_ciphertext) > coalesce(octet_length(v_row.prev_ciphertext), 0) then
    select coalesce(sum(octet_length(ciphertext) + coalesce(octet_length(prev_ciphertext), 0)), 0)
      into v_bytes
      from public.song_sets;
    if v_bytes + octet_length(p_ciphertext) - coalesce(octet_length(v_row.prev_ciphertext), 0) > c_max_bytes then
      return 'full';
    end if;
  end if;

  -- 지금 것은 이전 저장본으로 옮기고 새 것을 넣는다 (오른쪽 값은 모두 바뀌기 전 행 기준)
  update public.song_sets
     set prev_ciphertext = ciphertext,
         prev_iv = iv,
         prev_updated_at = updated_at,
         ciphertext = p_ciphertext,
         iv = p_iv,
         updated_at = now(),
         failed_attempts = 0,
         locked_until = null
   where code_hash = p_code_hash;
  return 'updated';
end;
$$;

-- ---------------------------------------------------------------------
-- 불러오기: { status: 'ok' | 'not_found' | 'no_previous' | 'wrong' | 'locked' | 'invalid',
--             ciphertext, iv, updated_at,   (ok일 때만)
--             retry_after }                 (locked일 때만: 잠금이 풀릴 때까지 남은 초)
-- p_previous = true 이면 덮어쓰기 바로 전 저장본을 돌려준다 (없으면 'no_previous').
-- ---------------------------------------------------------------------

-- 예전 판(인자 2개)이 남아 있으면 Data API가 어느 함수를 부를지 헷갈리므로 지운다
drop function if exists public.load_song_set(text, text);

create or replace function public.load_song_set(
  p_code_hash text,
  p_auth_key  text,
  p_previous  boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_lock_after constant integer := 5;
  v_row   public.song_sets%rowtype;
  v_fails integer;
  v_until timestamptz;
begin
  if p_code_hash is null or p_code_hash !~ '^[0-9a-f]{64}$'
     or p_auth_key is null or p_auth_key !~ '^[0-9a-f]{64}$'
  then
    return jsonb_build_object('status', 'invalid');
  end if;

  select * into v_row
    from public.song_sets
   where code_hash = p_code_hash
   for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object(
      'status', 'locked',
      'retry_after', greatest(1, ceil(extract(epoch from v_row.locked_until - now())))::integer
    );
  end if;

  if v_row.auth_hash is distinct from encode(extensions.digest(p_auth_key, 'sha256'), 'hex') then
    -- save_song_set과 같은 잠금 규칙
    v_fails := v_row.failed_attempts + 1;
    if v_fails >= c_lock_after then
      v_until := now() + least(interval '1 hour',
                               interval '10 minutes' * power(2, least(v_fails - c_lock_after, 3)));
    end if;
    update public.song_sets
       set failed_attempts = v_fails,
           locked_until = v_until
     where code_hash = p_code_hash;
    if v_until is null then
      return jsonb_build_object('status', 'wrong');
    end if;
    return jsonb_build_object(
      'status', 'locked',
      'retry_after', greatest(1, ceil(extract(epoch from v_until - now())))::integer
    );
  end if;

  if v_row.failed_attempts <> 0 or v_row.locked_until is not null then
    update public.song_sets
       set failed_attempts = 0,
           locked_until = null
     where code_hash = p_code_hash;
  end if;

  if coalesce(p_previous, false) then
    if v_row.prev_ciphertext is null or v_row.prev_iv is null then
      return jsonb_build_object('status', 'no_previous');
    end if;
    return jsonb_build_object(
      'status', 'ok',
      'ciphertext', v_row.prev_ciphertext,
      'iv', v_row.prev_iv,
      'updated_at', v_row.prev_updated_at
    );
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'ciphertext', v_row.ciphertext,
    'iv', v_row.iv,
    'updated_at', v_row.updated_at
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 실행 권한: 공개 키(anon)와 로그인 사용자(authenticated)만
-- ---------------------------------------------------------------------
revoke execute on function public.save_song_set(text, text, text, text) from public;
revoke execute on function public.load_song_set(text, text, boolean) from public;
grant execute on function public.save_song_set(text, text, text, text) to anon, authenticated;
grant execute on function public.load_song_set(text, text, boolean) to anon, authenticated;

-- Data API(PostgREST)가 새 함수를 바로 알아보도록
notify pgrst, 'reload schema';
