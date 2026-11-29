import type { Library } from '../../types'
import { parseLibrary, toLibraryFile } from '../libraryIO'
import { getCloudClient, isCloudConfigured } from './client'
import {
  CryptoUnavailableError,
  DecryptError,
  codeProblem,
  decryptText,
  deriveKeys,
  encryptText,
  hashCode,
  isCryptoAvailable,
  normalizeCode,
  passwordProblem,
  type CloudKeys,
} from './crypto'

/**
 * 코드 + 비밀번호로 곡 세트 저장/불러오기.
 * 서버(Supabase)에는 codeHash, authKey, 암호문, IV만 보낸다. 코드·비밀번호·암호화 키는 이 기기 밖으로 안 나간다.
 * 서버 쪽 함수는 supabase/migrations/0001_song_sets.sql.
 */

export { isCloudConfigured }

/**
 * created / updated: 저장 성공 · exists: 이 코드에 이미 저장된 곡 세트가 있어서 덮어쓰기 전에 멈춤 (overwrite로 다시 부르면 덮어씀)
 * wrong: 코드가 이미 쓰이고 있거나 비밀번호가 틀림 · locked: 여러 번 틀려서 잠김
 * invalid: 형식이 틀림 · too_large: 너무 큼 · full: 서버 저장 공간(전체 한도)이 꽉 참
 * rate_limited: 새 코드를 너무 많이 만들었거나 너무 자주 저장함 · network: 인터넷·서버 설정 문제
 * insecure: https가 아니라 암호화를 못 씀 · unsupported: 브라우저가 암호화 기능을 지원하지 않음
 * not_configured: Supabase 환경 변수가 없음
 */
export type SaveStatus =
  | 'created'
  | 'updated'
  | 'exists'
  | 'wrong'
  | 'locked'
  | 'invalid'
  | 'too_large'
  | 'full'
  | 'rate_limited'
  | 'network'
  | 'insecure'
  | 'unsupported'
  | 'not_configured'

/**
 * ok: 성공 · not_found: 그 코드로 저장된 게 없음 · no_previous: 이전 저장본이 없음 (덮어쓴 적이 없음)
 * corrupt: 받은 데이터를 풀거나 읽을 수 없음 (나머지는 SaveStatus와 같음)
 */
export type LoadStatus =
  | 'ok'
  | 'not_found'
  | 'no_previous'
  | 'wrong'
  | 'locked'
  | 'invalid'
  | 'corrupt'
  | 'network'
  | 'insecure'
  | 'unsupported'
  | 'not_configured'

/** 이 코드에 이미 저장돼 있는 곡 세트 (덮어쓰기 확인용) */
export interface ExistingSet {
  /** 곡 수. 받은 데이터를 읽지 못했으면 없음 */
  songs?: number
  /** 서버에 마지막으로 저장된 시각 (ISO 문자열) */
  updatedAt?: string
}

export interface SaveResult {
  status: SaveStatus
  /** status가 'exists'일 때만 */
  existing?: ExistingSet
  /** status가 'locked'이고 서버가 알려 줬을 때: 잠금이 풀릴 때까지 남은 초 */
  retryAfterSec?: number
}

export interface LoadResult {
  status: LoadStatus
  /** status가 'ok'일 때만 */
  library?: Library
  /** 서버에 저장된 시각 (ISO 문자열, status가 'ok'일 때만. 이전 저장본이면 그것을 저장한 시각) */
  updatedAt?: string
  /** status가 'locked'일 때: 잠금이 풀릴 때까지 남은 초 */
  retryAfterSec?: number
}

/** derive: 키 만드는 중(PBKDF2) · server: 서버와 주고받는 중 · decrypt: 받은 데이터 푸는 중 */
export type CloudPhase = 'derive' | 'server' | 'decrypt'

export interface CloudOptions {
  /** 진행 단계가 바뀔 때마다 호출 (버튼 문구용) */
  onPhase?: (phase: CloudPhase) => void
}

export interface SaveOptions extends CloudOptions {
  /** true면 이 코드에 저장된 곡 세트가 있어도 묻지 않고 덮어쓴다 (사용자가 확인한 뒤에만) */
  overwrite?: boolean
}

export interface LoadOptions extends CloudOptions {
  /** true면 덮어쓰기 바로 전 저장본을 불러온다 */
  previous?: boolean
}

/** 서버 함수가 받는 암호문 최대 길이 (SQL의 c_max_length와 같아야 함). 보통 곡 2,000개 남짓이 들어간다. */
export const MAX_CIPHERTEXT_LENGTH = 800_000
const RPC_TIMEOUT_MS = 20_000

const SAVE_STATUSES = new Set<string>(['created', 'updated', 'wrong', 'locked', 'invalid', 'full', 'rate_limited'])
const LOAD_STATUSES = new Set<string>(['ok', 'not_found', 'no_previous', 'wrong', 'locked', 'invalid'])

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

type RpcOutcome = { ok: true; data: unknown } | { ok: false }

/** 서버 함수 호출. 연결 실패·시간 초과·서버 오류(함수가 없음 등)는 모두 { ok: false } */
async function callRpc(
  fn: 'save_song_set' | 'load_song_set',
  args: Record<string, string | boolean>,
): Promise<RpcOutcome> {
  try {
    const pending = getCloudClient()
    if (!pending) return { ok: false }
    const client = await pending
    const { data, error } = await client.rpc(fn, args).abortSignal(AbortSignal.timeout(RPC_TIMEOUT_MS))
    if (error) return { ok: false }
    return { ok: true, data: data as unknown }
  } catch {
    return { ok: false }
  }
}

/** 시작 전 공통 확인: 설정·보안 컨텍스트·입력 형식 */
function precheck(code: string, password: string): 'not_configured' | 'insecure' | 'invalid' | null {
  if (!isCloudConfigured()) return 'not_configured'
  if (!isCryptoAvailable()) return 'insecure'
  if (codeProblem(normalizeCode(code)) || passwordProblem(password)) return 'invalid'
  return null
}

function cryptoFailure(err: unknown): 'insecure' | 'unsupported' {
  return err instanceof CryptoUnavailableError ? 'insecure' : 'unsupported'
}

/** Postgres timestamptz 문자열을 어느 브라우저에서나 읽히는 ISO 형식으로 (소수점 6자리 → 3자리) */
function normalizeTimestamp(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const iso = value.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')
  return Number.isNaN(Date.parse(iso)) ? undefined : iso
}

/** 서버가 알려 준 남은 잠금 시간(초). 이상한 값이면 undefined */
function retryAfter(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.ceil(value) : undefined
}

interface Derived {
  codeHash: string
  keys: CloudKeys
}

async function derive(normalizedCode: string, password: string): Promise<Derived> {
  const [codeHash, keys] = await Promise.all([hashCode(normalizedCode), deriveKeys(normalizedCode, password)])
  return { codeHash, keys }
}

/** 서버에서 받아 복호화·검증까지 한다 (불러오기와 저장 전 확인에 같이 쓴다) */
async function fetchLibrary(
  { codeHash, keys }: Derived,
  previous: boolean,
  onPhase?: (phase: CloudPhase) => void,
): Promise<LoadResult> {
  onPhase?.('server')
  const res = await callRpc('load_song_set', { p_code_hash: codeHash, p_auth_key: keys.authKey, p_previous: previous })
  if (!res.ok || !isObj(res.data) || typeof res.data.status !== 'string' || !LOAD_STATUSES.has(res.data.status)) {
    return { status: 'network' }
  }
  const data = res.data
  if (data.status === 'locked') return { status: 'locked', retryAfterSec: retryAfter(data.retry_after) }
  if (data.status !== 'ok') return { status: data.status as LoadStatus }
  const updatedAt = normalizeTimestamp(data.updated_at)
  if (typeof data.ciphertext !== 'string' || typeof data.iv !== 'string') return { status: 'corrupt', updatedAt }

  onPhase?.('decrypt')
  let json: unknown
  try {
    const text = await decryptText(keys.encKey, codeHash, { ciphertext: data.ciphertext, iv: data.iv })
    json = JSON.parse(text)
  } catch (err) {
    // 서버가 인증 키를 받아 줬는데도 못 풀면 데이터가 손상된 것
    if (err instanceof DecryptError || err instanceof SyntaxError) return { status: 'corrupt', updatedAt }
    return { status: cryptoFailure(err) }
  }

  const library = parseLibrary(json)
  if (!library) return { status: 'corrupt', updatedAt }
  return { status: 'ok', library, updatedAt }
}

/**
 * 곡 세트를 암호화해서 저장한다.
 * 같은 코드 + 같은 비밀번호로 이미 저장된 곡 세트가 있으면 덮어쓰지 않고 { status: 'exists' }를 돌려준다.
 * 사용자가 확인하면 { overwrite: true }로 다시 부른다. 덮어쓴 세트는 서버에 이전 저장본으로 하나 남는다.
 */
export async function saveLibrary(
  code: string,
  password: string,
  library: Library,
  options: SaveOptions = {},
): Promise<SaveResult> {
  const blocked = precheck(code, password)
  if (blocked) return { status: blocked }
  const normalized = normalizeCode(code)

  let derived: Derived
  let args: Record<string, string>
  try {
    options.onPhase?.('derive')
    derived = await derive(normalized, password)
    const sealed = await encryptText(derived.keys.encKey, derived.codeHash, JSON.stringify(toLibraryFile(library)))
    if (sealed.ciphertext.length > MAX_CIPHERTEXT_LENGTH) return { status: 'too_large' }
    args = {
      p_code_hash: derived.codeHash,
      p_auth_key: derived.keys.authKey,
      p_ciphertext: sealed.ciphertext,
      p_iv: sealed.iv,
    }
  } catch (err) {
    return { status: cryptoFailure(err) }
  }

  if (!options.overwrite) {
    // 먼저 불러와 본다. 틀린 비밀번호·잠금이면 여기서 끝낸다 (저장까지 보내서 실패를 두 번 세지 않게).
    const current = await fetchLibrary(derived, false, (phase) => {
      if (phase === 'server') options.onPhase?.(phase)
    })
    if (current.status === 'ok' || current.status === 'corrupt') {
      return { status: 'exists', existing: { songs: current.library?.songs.length, updatedAt: current.updatedAt } }
    }
    if (current.status !== 'not_found') {
      const status = current.status === 'no_previous' ? 'network' : current.status
      return current.retryAfterSec ? { status, retryAfterSec: current.retryAfterSec } : { status }
    }
  }

  options.onPhase?.('server')
  const res = await callRpc('save_song_set', args)
  if (!res.ok || typeof res.data !== 'string' || !SAVE_STATUSES.has(res.data)) return { status: 'network' }
  return { status: res.data as SaveStatus }
}

/** 코드 + 비밀번호로 곡 세트(또는 덮어쓰기 바로 전 저장본)를 불러와서 복호화·검증한다. */
export async function loadLibrary(code: string, password: string, options: LoadOptions = {}): Promise<LoadResult> {
  const blocked = precheck(code, password)
  if (blocked) return { status: blocked }

  let derived: Derived
  try {
    options.onPhase?.('derive')
    derived = await derive(normalizeCode(code), password)
  } catch (err) {
    return { status: cryptoFailure(err) }
  }

  return fetchLibrary(derived, options.previous === true, options.onPhase)
}
