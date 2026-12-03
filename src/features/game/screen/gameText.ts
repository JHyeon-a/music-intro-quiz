/**
 * 게임 화면들(한 화면·진행자·관객)이 같이 쓰는 문구 만들기.
 */
import type { ScoreVisibility } from '../../../types'
import type { UndoResult } from '../../../store/game'

/** 점수 공개 범위 이름 (설정 요약) */
export const SCORE_VISIBILITY_LABEL: Record<ScoreVisibility, string> = {
  all: '모두 공개',
  leader: '1등만 공개',
  hidden: '비공개',
}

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

/** 되돌린 일을 사람이 읽을 문장으로 ("되돌렸어요: 정답 처리 (2팀 +100점) · 문제를 다시 열었어요") */
export function describeUndo(result: UndoResult): string {
  const after = result.reopened ? ' · 문제를 다시 열었어요' : result.closed ? ' · 문제를 닫았어요' : ''
  return `되돌렸어요: ${result.label}${after}`
}
