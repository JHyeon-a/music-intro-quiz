/**
 * 게임 화면들(한 화면·진행자·관객)이 같이 쓰는 문구 만들기.
 */
import type { HistoryEntry, Team } from '../../../types'

/** 1000 → "1,000" */
export function formatScore(n: number): string {
  return n.toLocaleString('ko-KR')
}

/** +100 / −100 / 0 */
export function signedPoints(n: number): string {
  if (n > 0) return `+${formatScore(n)}`
  if (n < 0) return `−${formatScore(-n)}`
  return '0'
}

/** 재생 버튼 길이: "3초 · 5초 · 10초" */
export function clipSummary(clipSeconds: readonly number[]): string {
  return clipSeconds.map((s) => `${s}초`).join(' · ')
}

function teamName(teams: Team[], id: string): string {
  return teams.find((t) => t.id === id)?.name ?? '삭제된 팀'
}

/** 되돌린 기록을 사람이 읽을 문장으로 */
export function describeUndo(entry: HistoryEntry, teams: Team[]): string {
  if (entry.teamId === 'none') return "'아무도 못 맞힘' 처리를 되돌렸어요"
  const name = teamName(teams, entry.teamId)
  if (entry.kind === 'adjust') return `${name} 점수 조정(${signedPoints(entry.points)}점)을 되돌렸어요`
  return `${name} 정답(${signedPoints(entry.points)}점)을 되돌렸어요`
}
