import type { Id } from '../../../types'
import { ART } from './assets'
import { MarketHeader } from './MarketHeader'
import { Stall } from './Stall'
import { TeamSigns } from './TeamSigns'

export interface MarketBoardProps {
  /** true면 칸을 눌러 문제를 열고, 차례 리본·팀 점수판으로 차례·점수를 고친다 (한 화면 모드) */
  interactive: boolean
  onPick?: (genreId: Id, eraId: Id) => void
}

/**
 * 게임 화면 시안 A-2 "별밤 크리스마스 마켓" 한 장 (MarketStage 안에 넣는다).
 * 배경 그림 → 머리(차례 배너·목표) → 매대(게임판) → 팀 표지판 순으로 쌓는다.
 */
export function MarketBoard({ interactive, onPick }: MarketBoardProps) {
  return (
    <>
      <img src={ART.scene} alt="" aria-hidden="true" style={{ left: 0, top: 0, width: 640, height: 360 }} />
      <MarketHeader editable={interactive} />
      <Stall interactive={interactive} onPick={onPick} />
      <TeamSigns editable={interactive} />
    </>
  )
}
