import { PixelSnow } from '../../../components/fx'
import { useGame } from '../../../store/game'
import { WinnerOverlay } from '../WinnerOverlay'
import { MarketBoard } from '../market/MarketBoard'
import { MarketStage } from '../market/MarketStage'
import { QuestionLayer } from '../market/QuestionLayer'
import { openCell } from '../screen/gameCommands'
import { useSongStock } from '../screen/useSongStock'
import { EmptyLibrary } from './EmptyLibrary'
import { SingleCounter } from './SingleCounter'

/**
 * 한 화면 모드 · 마켓 모양. 모두가 보는 한 창을 진행자가 조작한다.
 * 위는 게임 화면(TV)과 같은 시안 A-2 무대(칸을 눌러 문제 열기, 점수판·리본으로 점수·차례 고치기),
 * 아래는 진행 매대(SingleCounter). 문제 무대(QuestionLayer)가 이 창의 유일한 플레이어 자리를 갖고 있으므로 늘 마운트해 둔다.
 */
export function MarketGameScreen() {
  const { total } = useSongStock()
  const open = useGame((s) => s.current != null)

  return (
    <div className="relative flex h-dvh select-none flex-col overflow-hidden bg-night-900">
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0 flex flex-col" inert={open}>
          <MarketStage className="min-h-0 flex-1">
            <MarketBoard interactive onPick={openCell} />
          </MarketStage>
        </div>
        {/* 내리는 눈은 무대 위에 (무대 그림은 불투명하다) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          <PixelSnow />
        </div>
        {total === 0 && !open && <EmptyLibrary overlay />}
        <QuestionLayer open={open} className="absolute inset-0" />
      </div>

      <SingleCounter />
      <WinnerOverlay controls />
    </div>
  )
}
