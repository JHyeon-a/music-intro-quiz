/**
 * "1:23", "01:02:03", "83", "1m23s", "83s" 같은 입력을 초로 바꾼다.
 * 알 수 없는 형식이면 0.
 */
export function parseTime(input: string | number | null | undefined): number {
  if (typeof input === 'number') return Number.isFinite(input) && input > 0 ? input : 0
  const v = String(input ?? '').trim()
  if (!v) return 0
  if (v.includes(':')) {
    const parts = v.split(':').map((p) => Number(p))
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0
    return parts.reduce((acc, n) => acc * 60 + n, 0)
  }
  const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s?)?$/i)
  if (m && (m[1] || m[2] || m[3])) {
    return (Number(m[1]) || 0) * 3600 + (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0)
  }
  const n = parseFloat(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** 초 → "m:ss" (한 시간 넘으면 "h:mm:ss") */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
