import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase 연결 설정과 클라이언트.
 * - 환경 변수가 없으면 아무것도 만들지 않는다 (앱의 나머지는 그대로 동작).
 * - supabase-js는 처음 저장/불러오기를 할 때 동적 import로 불러온다 (안 쓰는 사람은 내려받지 않음).
 */

export interface CloudConfig {
  url: string
  key: string
}

/** missing: 값이 비었음 · bad_url: 주소 형식이 틀림 · secret_key: 브라우저에 넣으면 안 되는 비밀 키 */
export type CloudConfigProblem = 'missing' | 'bad_url' | 'secret_key'

function readEnv(): { url: string; key: string } {
  const env = import.meta.env
  const url = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '')
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim()
  return { url, key }
}

/** 예전 방식 키(JWT)의 role 값. JWT가 아니면 null. */
function jwtRole(key: string): string | null {
  const parts = key.split('.')
  if (parts.length !== 3) return null
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload: unknown = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)))
    if (typeof payload === 'object' && payload !== null && 'role' in payload) {
      const role = (payload as { role: unknown }).role
      return typeof role === 'string' ? role : null
    }
  } catch {
    /* JWT 형식이 아님 */
  }
  return null
}

function isSecretKey(key: string): boolean {
  return key.startsWith('sb_secret_') || jwtRole(key) === 'service_role'
}

/** 설정에 문제가 있으면 그 종류, 없으면 null */
export function cloudConfigProblem(): CloudConfigProblem | null {
  const { url, key } = readEnv()
  if (!url || !key) return 'missing'
  if (!/^https?:\/\/[^\s/]+$/i.test(url)) return 'bad_url'
  if (isSecretKey(key)) return 'secret_key'
  return null
}

export function cloudConfig(): CloudConfig | null {
  return cloudConfigProblem() ? null : readEnv()
}

/** Supabase 주소와 공개 키가 제대로 들어 있는지 */
export function isCloudConfigured(): boolean {
  return cloudConfigProblem() === null
}

let clientPromise: Promise<SupabaseClient> | null = null

/**
 * 클라이언트를 처음 필요할 때 한 번만 만든다. 설정이 없으면 null.
 * 로그인 기능은 쓰지 않으므로 세션 저장·자동 갱신을 끈다 (localStorage에 아무것도 남기지 않음).
 */
export function getCloudClient(): Promise<SupabaseClient> | null {
  const config = cloudConfig()
  if (!config) return null
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js')
      .then(({ createClient }) =>
        createClient(config.url, config.key, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        }),
      )
      .catch((err: unknown) => {
        // 오프라인 등으로 모듈을 못 불러왔으면 다음에 다시 시도할 수 있게 비워 둔다
        clientPromise = null
        throw err
      })
  }
  return clientPromise
}
