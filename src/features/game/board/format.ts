/** 남은 곡 수를 두 자리로 (4 → "04") */
export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0')
}

/** 점수 변화 표시 (+300 / −100). 빼기는 하이픈 대신 마이너스 기호. */
export function signedPoints(delta: number): string {
  return delta >= 0 ? `+${delta}` : `−${Math.abs(delta)}`
}

/** 목표 점수까지 10칸 중 몇 칸을 채울지 (목표에 도달해야 10칸) */
export function progressSegments(score: number, target: number, segments = 10): number {
  if (target <= 0) return 0
  return Math.max(0, Math.min(segments, Math.floor((score / target) * segments)))
}
