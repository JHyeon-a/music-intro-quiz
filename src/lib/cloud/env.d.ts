/**
 * 코드로 저장/불러오기(Supabase)에 쓰는 환경 변수.
 * 값은 프로젝트 폴더의 .env.local에 넣는다 (.env.example 참고). 비어 있으면 그 기능만 꺼진다.
 */
interface ImportMetaEnv {
  /** 예: https://abcdefghijklmnop.supabase.co */
  readonly VITE_SUPABASE_URL?: string
  /** sb_publishable_로 시작하는 공개 키 */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** 예전 방식의 anon 공개 키 (publishable 키가 없을 때 대신) */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
