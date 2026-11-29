/** 팀 점수판 (임시) — 게임판 담당 작업에서 교체 */
export interface ScoreboardProps {
  /** ±100 수동 조정 버튼 표시 (진행하는 창에서만) */
  editable?: boolean
  compact?: boolean
}
export function Scoreboard(_props: ScoreboardProps) {
  return <div className="font-pixel">점수판</div>
}
