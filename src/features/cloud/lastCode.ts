/**
 * 마지막으로 쓴 코드를 기억한다 (다음에 창을 열면 미리 채움).
 * 비밀번호는 절대 저장하지 않는다.
 */
const KEY = 'introquiz:cloud:lastCode'

export function readLastCode(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function rememberCode(code: string): void {
  try {
    localStorage.setItem(KEY, code.trim())
  } catch {
    /* 시크릿 모드 등으로 막힘 */
  }
}
