/**
 * 게임 화면들(한 화면·진행자·관객)이 같이 쓰는 문구 만들기.
 */
import type { ClipRule, HistoryEntry, Team } from '../../../types'
import { sortClips } from '../../../store/gameLogic'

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

/** 짧은 재생부터: [{ key, text: "3초 300점" }, …] */
export function clipTiers(clips: ClipRule[]): { key: string; text: string }[] {
  return sortClips(clips).map((c, i) => ({ key: `${i}-${c.seconds}`, text: `${c.seconds}초 ${formatScore(c.points)}점` }))
}

/** "3초 300점 · 5초 200점 · 10초 100점" */
export function clipSummary(clips: ClipRule[]): string {
  return clipTiers(clips)
    .map((t) => t.text)
    .join(' · ')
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
