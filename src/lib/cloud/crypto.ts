/**
 * 곡 세트 종단간 암호화 (Web Crypto만 사용, 외부 라이브러리 없음).
 *
 *   코드     ─ NFC·소문자·공백 정리 ─▶ normalized
 *   normalized ─ SHA-256("introquiz:v1:code:" + normalized) ─▶ codeHash  (서버의 행 id. 서버는 코드 원문을 모른다)
 *   비밀번호 ─ PBKDF2-SHA256(600,000회, salt = SHA-256("introquiz:v1:salt:" + normalized)) ─▶ master (256비트)
 *   master   ─ HKDF-SHA256(info "introquiz:v1:enc")  ─▶ encKey  (AES-GCM 256, 추출 불가. 이 기기 밖으로 안 나감)
 *            └ HKDF-SHA256(info "introquiz:v1:auth") ─▶ authKey (hex 64자. 서버가 받는 유일한 값)
 *
 * 곡 목록은 encKey로 AES-GCM 암호화한다 (IV 12바이트 무작위, additionalData = codeHash 문자열의 UTF-8 바이트).
 * 그래서 다른 코드의 행으로 옮겨 붙인 암호문은 복호화에 실패한다.
 *
 * Web Crypto(crypto.subtle)는 https 또는 localhost 같은 보안 컨텍스트에서만 있다.
 * 이 파일은 브라우저 전용 API(window 등)를 쓰지 않으므로 Node에서도 그대로 테스트할 수 있다.
 */

const PREFIX = 'introquiz:v1:'

export const PBKDF2_ITERATIONS = 600_000
export const CODE_MIN_LENGTH = 3
export const CODE_MAX_LENGTH = 40
export const PASSWORD_MIN_LENGTH = 6
/** AES-GCM IV 길이 (바이트). base64로 16자. */
export const IV_BYTES = 12

type Bytes = Uint8Array<ArrayBuffer>

const encoder = new TextEncoder()
const utf8 = (text: string): Bytes => encoder.encode(text)

/* ------------------------------------------------------------------ */
/* 오류                                                                */
/* ------------------------------------------------------------------ */

/** crypto.subtle이 없음 (http 주소 등 보안 컨텍스트가 아님) */
export class CryptoUnavailableError extends Error {
  constructor() {
    super('Web Crypto(crypto.subtle) is not available in this context')
    this.name = 'CryptoUnavailableError'
  }
}

/** 복호화 실패: 비밀번호가 틀렸거나 데이터가 손상됨 */
export class DecryptError extends Error {
  constructor(message = 'Decryption failed') {
    super(message)
    this.name = 'DecryptError'
  }
}

/** 이 환경에서 Web Crypto를 쓸 수 있는지 */
export function isCryptoAvailable(): boolean {
  return typeof globalThis.crypto !== 'undefined' && globalThis.crypto != null && globalThis.crypto.subtle != null
}

function subtle(): SubtleCrypto {
  if (!isCryptoAvailable()) throw new CryptoUnavailableError()
  return globalThis.crypto.subtle
}

/* ------------------------------------------------------------------ */
/* 코드·비밀번호 규칙                                                  */
/* ------------------------------------------------------------------ */

/**
 * 코드를 정규화한다: 유니코드 NFC → 앞뒤 공백 제거 → 소문자 → 연속 공백을 한 칸으로.
 * 소문자로 바꾸면서 조합 문자가 생길 수 있어 마지막에 NFC를 한 번 더 한다.
 */
export function normalizeCode(code: string): string {
  return code.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ').normalize('NFC')
}

export type CodeProblem = 'empty' | 'short' | 'long' | 'chars'

/** 제어 문자, 보이지 않는 서식 문자, 짝 없는 서로게이트 */
const BAD_CODE_CHARS = /[\p{Cc}\p{Cf}\p{Cs}]/u

/** 정규화한 코드를 검사한다. 문제가 없으면 null. 길이는 글자(코드 포인트) 수로 센다. */
export function codeProblem(normalized: string): CodeProblem | null {
  if (!normalized) return 'empty'
  if (BAD_CODE_CHARS.test(normalized)) return 'chars'
  const length = [...normalized].length
  if (length < CODE_MIN_LENGTH) return 'short'
  if (length > CODE_MAX_LENGTH) return 'long'
  return null
}

export function isValidCode(normalized: string): boolean {
  return codeProblem(normalized) === null
}

export type PasswordProblem = 'empty' | 'short'

export function passwordProblem(password: string): PasswordProblem | null {
  if (!password) return 'empty'
  if ([...password].length < PASSWORD_MIN_LENGTH) return 'short'
  return null
}

/**
 * 비밀번호 세기 (안내용, 저장 가능 여부와는 별개).
 * 0: 6자 미만 · 1: 약함 · 2: 보통 · 3: 강함
 */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 {
  const length = [...password].length
  if (length < PASSWORD_MIN_LENGTH) return 0
  const kinds =
    Number(/\p{L}/u.test(password)) + Number(/\p{N}/u.test(password)) + Number(/[^\p{L}\p{N}\s]/u.test(password))
  if ((length >= 10 && kinds >= 2) || (length >= 8 && kinds >= 3)) return 3
  if (kinds >= 2 || length >= 10) return 2
  return 1
}

/* ------------------------------------------------------------------ */
/* 인코딩                                                              */
/* ------------------------------------------------------------------ */

export function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let out = ''
  for (let i = 0; i < view.length; i++) out += view[i].toString(16).padStart(2, '0')
  return out
}

export function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const CHUNK = 0x8000
  let binary = ''
  for (let i = 0; i < view.length; i += CHUNK) {
    binary += String.fromCharCode(...view.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

/** base64 → 바이트. 형식이 틀리면 DecryptError. */
export function fromBase64(text: string): Bytes {
  let binary: string
  try {
    binary = atob(text)
  } catch {
    throw new DecryptError('Invalid base64')
  }
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

/* ------------------------------------------------------------------ */
/* 해시·키 만들기                                                       */
/* ------------------------------------------------------------------ */

async function sha256(data: Bytes): Promise<Bytes> {
  return new Uint8Array(await subtle().digest('SHA-256', data))
}

/** 서버의 행 id: hex(SHA-256("introquiz:v1:code:" + normalized)) */
export async function hashCode(normalizedCode: string): Promise<string> {
  return toHex(await sha256(utf8(`${PREFIX}code:${normalizedCode}`)))
}

export interface CloudKeys {
  /** AES-GCM 256 키. 추출 불가. 서버로 보내지 않는다. */
  encKey: CryptoKey
  /** 서버 인증용 키 (hex 64자). 서버는 이것만 받고 SHA-256으로 해시한 값만 보관한다. */
  authKey: string
}

/**
 * 코드 + 비밀번호로 암호화 키와 인증 키를 만든다.
 * PBKDF2 60만 회라 0.3~1초쯤 걸린다 (비밀번호 대입 공격을 느리게 하려는 것).
 * 비밀번호도 기기마다 같은 바이트가 되도록 NFC로 맞춘다.
 */
export async function deriveKeys(normalizedCode: string, password: string): Promise<CloudKeys> {
  const s = subtle()
  const salt = await sha256(utf8(`${PREFIX}salt:${normalizedCode}`))
  const passwordKey = await s.importKey('raw', utf8(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
  const master = await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, passwordKey, 256)
  const hkdfKey = await s.importKey('raw', master, 'HKDF', false, ['deriveKey', 'deriveBits'])
  const empty = new Uint8Array(0)
  const [encKey, authBits] = await Promise.all([
    s.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: empty, info: utf8(`${PREFIX}enc`) },
      hkdfKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    ),
    s.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: empty, info: utf8(`${PREFIX}auth`) }, hkdfKey, 256),
  ])
  return { encKey, authKey: toHex(authBits) }
}

/* ------------------------------------------------------------------ */
/* 암호화·복호화                                                        */
/* ------------------------------------------------------------------ */

export interface Sealed {
  /** base64 (암호문 + 16바이트 인증 태그) */
  ciphertext: string
  /** base64 (12바이트 → 16자) */
  iv: string
}

/** 문자열을 AES-GCM으로 암호화한다. codeHash를 additionalData로 묶는다. */
export async function encryptText(encKey: CryptoKey, codeHash: string, plaintext: string): Promise<Sealed> {
  const s = subtle()
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const sealed = await s.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(codeHash) }, encKey, utf8(plaintext))
  return { ciphertext: toBase64(sealed), iv: toBase64(iv) }
}

/** AES-GCM 복호화 + 무결성 확인. 키가 틀렸거나 데이터가 바뀌었으면 DecryptError. */
export async function decryptText(encKey: CryptoKey, codeHash: string, sealed: Sealed): Promise<string> {
  const iv = fromBase64(sealed.iv)
  const data = fromBase64(sealed.ciphertext)
  if (iv.length !== IV_BYTES || data.length < 16) throw new DecryptError('Malformed payload')
  let plain: ArrayBuffer
  try {
    plain = await subtle().decrypt({ name: 'AES-GCM', iv, additionalData: utf8(codeHash) }, encKey, data)
  } catch (e) {
    if (e instanceof CryptoUnavailableError) throw e
    throw new DecryptError()
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(plain)
  } catch {
    throw new DecryptError('Invalid UTF-8')
  }
}
