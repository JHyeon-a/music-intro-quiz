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
--  * auth_hash  : 비밀번호에서 브라우저가 만든 인증 키(auth key)를 bcrypt로 한 번 더 해시한 값.
--                 비밀번호와 암호화 키는 서버로 오지 않아요.
--  * 표(song_sets)는 RLS를 켜고 정책을 하나도 두지 않아서 공개 키로 직접 읽거나 쓸 수 없어요.
--    아래 두 함수(save_song_set, load_song_set)로만 접근해요.
--  * 같은 코드에 틀린 키를 5번 보내면 10분 동안 잠겨요.
-- =====================================================================

-- bcrypt(crypt, gen_salt)용. Supabase에는 보통 이미 켜져 있어요.
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 표
-- ---------------------------------------------------------------------
create table if not exists public.song_sets (
  code_hash       text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  auth_hash       text not null,
  ciphertext      text not null,
  iv              text not null,
  failed_attempts integer not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.song_sets is
  '인트로 퀴즈 곡 세트 (브라우저에서 암호화된 데이터만 저장). save_song_set / load_song_set 함수로만 접근.';

-- RLS를 켜고 정책은 만들지 않는다 = anon/authenticated는 행을 하나도 못 본다
alter table public.song_sets enable row level security;

-- 표 권한도 거둬서 공개 키(Data API)로는 아예 접근하지 못하게
revoke all on table public.song_sets from public;
revoke all on table public.song_sets from anon, authenticated;

-- ---------------------------------------------------------------------
-- 저장: 'created' | 'updated' | 'wrong' | 'locked' | 'invalid'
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
  v_row public.song_sets%rowtype;
begin
  -- 형식 검사: 해시·키는 hex 64자, IV는 12바이트(base64 16자), 암호문은 base64 200만 자 이하
  if p_code_hash is null or p_code_hash !~ '^[0-9a-f]{64}$'
     or p_auth_key is null or p_auth_key !~ '^[0-9a-f]{64}$'
     or p_iv is null or p_iv !~ '^[A-Za-z0-9+/]{16}$'
     or p_ciphertext is null
     or length(p_ciphertext) < 24
     or length(p_ciphertext) > 2000000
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
    begin
      insert into public.song_sets (code_hash, auth_hash, ciphertext, iv)
      values (
        p_code_hash,
        extensions.crypt(p_auth_key, extensions.gen_salt('bf', 10)),
        p_ciphertext,
        p_iv
      );
      return 'created';
    exception when unique_violation then
      -- 같은 코드로 동시에 처음 저장한 경우: 먼저 들어간 행을 기준으로 아래에서 확인
      select * into v_row
        from public.song_sets
       where code_hash = p_code_hash
       for update;
    end;
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return 'locked';
  end if;

  if v_row.auth_hash is distinct from extensions.crypt(p_auth_key, v_row.auth_hash) then
    if v_row.failed_attempts + 1 >= 5 then
      -- 5번째로 틀리면 10분 잠금 (잠금이 풀리면 다시 5번 기회)
      update public.song_sets
         set failed_attempts = 0,
             locked_until = now() + interval '10 minutes'
       where code_hash = p_code_hash;
      return 'locked';
    end if;
    update public.song_sets
       set failed_attempts = v_row.failed_attempts + 1
     where code_hash = p_code_hash;
    return 'wrong';
  end if;

  update public.song_sets
     set ciphertext = p_ciphertext,
         iv = p_iv,
         updated_at = now(),
         failed_attempts = 0,
         locked_until = null
   where code_hash = p_code_hash;
  return 'updated';
end;
$$;

-- ---------------------------------------------------------------------
-- 불러오기: { status: 'ok' | 'not_found' | 'wrong' | 'locked' | 'invalid',
--             ciphertext, iv, updated_at }   (ciphertext 등은 ok일 때만)
-- ---------------------------------------------------------------------
create or replace function public.load_song_set(
  p_code_hash text,
  p_auth_key  text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.song_sets%rowtype;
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
    -- 있는 코드와 응답 시간이 크게 다르지 않도록 bcrypt를 한 번 돌린다
    perform extensions.crypt(p_auth_key, extensions.gen_salt('bf', 10));
    return jsonb_build_object('status', 'not_found');
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object('status', 'locked');
  end if;

  if v_row.auth_hash is distinct from extensions.crypt(p_auth_key, v_row.auth_hash) then
    if v_row.failed_attempts + 1 >= 5 then
      update public.song_sets
         set failed_attempts = 0,
             locked_until = now() + interval '10 minutes'
       where code_hash = p_code_hash;
      return jsonb_build_object('status', 'locked');
    end if;
    update public.song_sets
       set failed_attempts = v_row.failed_attempts + 1
     where code_hash = p_code_hash;
    return jsonb_build_object('status', 'wrong');
  end if;

  if v_row.failed_attempts <> 0 or v_row.locked_until is not null then
    update public.song_sets
       set failed_attempts = 0,
           locked_until = null
     where code_hash = p_code_hash;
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
revoke execute on function public.load_song_set(text, text) from public;
grant execute on function public.save_song_set(text, text, text, text) to anon, authenticated;
grant execute on function public.load_song_set(text, text) to anon, authenticated;

-- Data API(PostgREST)가 새 함수를 바로 알아보도록
notify pgrst, 'reload schema';
