import type { Id } from '../../types'

/** 게임판 (임시) — 게임판 담당 작업에서 교체 */
export interface BoardProps {
  /** false면 보기만 (관객 화면) */
  interactive: boolean
  /** 칸을 눌렀을 때. 없으면 useGame().openCell을 직접 부른다. */
  onPick?: (genreId: Id, eraId: Id) => void
  /** 진행자 화면의 작은 게임판 */
  compact?: boolean
}
export function Board(_props: BoardProps) {
  return <div className="font-pixel">게임판</div>
}
