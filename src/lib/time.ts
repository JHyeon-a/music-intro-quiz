/** "1h2m3s", "1m30s", "1분 30초", "90초", "1시간 2분", "90", "90.5" (숫자와 단위 사이·단위 사이 공백 허용) */
const UNIT_RE =
  /^(?:(\d+(?:\.\d+)?)\s*(?:h|시간))?\s*(?:(\d+(?:\.\d+)?)\s*(?:m|min|분))?\s*(?:(\d+(?:\.\d+)?)\s*(?:s|sec|초)?)?$/i
const INT_RE = /^\d+$/
const DEC_RE = /^\d+(?:\.\d+)?$/

/**
 * "1:23", "01:02:03", "83", "83.5", "1m23s", "83s", "1분 23초", "83초", "2분" 같은 입력을 초로 바꾼다.
 * 시간으로 읽을 수 없으면(빈 칸 포함) null. "1분30초abc", "1:30:", "1:75" 같은 입력도 null.
 */
export function parseTimeStrict(input: string | number | null | undefined): number | null {
  if (typeof input === 'number') return Number.isFinite(input) && input >= 0 ? input : null
  const v = String(input ?? '').trim()
  if (!v) return null
  if (v.includes(':')) {
    const parts = v.split(':').map((p) => p.trim())
    if (parts.length > 3) return null
    // 빈 칸("1:30:")은 거부, 소수는 마지막 칸(초)에만
    if (!parts.every((p, i) => (i === parts.length - 1 ? DEC_RE : INT_RE).test(p))) return null
    const nums = parts.map(Number)
    // 분·초 칸은 60 미만 ("1:75" 같은 오타를 엉뚱한 값으로 받지 않게)
    if (nums.slice(1).some((n) => n >= 60)) return null
    return nums.reduce((acc, n) => acc * 60 + n, 0)
  }
  const m = v.match(UNIT_RE)
  if (!m || !(m[1] || m[2] || m[3])) return null
  return (Number(m[1]) || 0) * 3600 + (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0)
}

/**
 * parseTimeStrict와 같지만 읽을 수 없거나 비어 있으면 0 (유튜브 링크의 t= 처럼 없으면 처음부터인 곳에서 쓴다).
 */
export function parseTime(input: string | number | null | undefined): number {
  return parseTimeStrict(input) ?? 0
}

/** 초 → "m:ss" (한 시간 넘으면 "h:mm:ss") */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
