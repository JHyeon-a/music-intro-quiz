import { useEffect, useId } from 'react'
import { PixelSnow } from '../../components/fx'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { PixelButton } from '../../components/ui'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { useUi } from '../../store/ui'
import { WinnerOverlay } from './WinnerOverlay'
import { MarketBoard } from './market/MarketBoard'
import { MarketStage } from './market/MarketStage'
import { QuestionLayer } from './market/QuestionLayer'
import { openCell } from './screen/gameCommands'
import { useSongStock } from './screen/useSongStock'
import { SingleCounter } from './single/SingleCounter'

/**
 * 한 화면 모드 게임 화면 (view 'game'). 모두가 보는 한 창을 진행자가 조작한다.
 * 위는 게임 화면(TV)과 같은 시안 A-2 무대(칸을 눌러 문제 열기, 점수판·리본으로 점수·차례 고치기),
 * 아래는 진행 매대(SingleCounter). 문제 무대(QuestionLayer)가 이 창의 유일한 플레이어 자리를 갖고 있으므로 늘 마운트해 둔다.
 */
export function GameScreen() {
  const { total } = useSongStock()
  const open = useGame((s) => s.current != null)

  useEffect(() => {
    const g = useGame.getState()
    if (!g.active) g.resumeGame('single')
    else if (g.mode !== 'single') g.setMode('single')
  }, [])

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
        {total === 0 && !open && <EmptyLibrary />}
        <QuestionLayer open={open} className="absolute inset-0" />
      </div>

      <SingleCounter />
      <WinnerOverlay controls />
    </div>
  )
}

/** 등록된 곡이 하나도 없을 때 (무대 위에 띄운다) */
function EmptyLibrary() {
  const go = useUi((s) => s.go)
  const titleId = useId()
  return (
    <div className="absolute inset-0 z-25 flex items-center justify-center bg-night-950/60 p-4">
      <section
        aria-labelledby={titleId}
        className="px-frame px-frame-soft flex w-full max-w-xl flex-col items-center gap-5 bg-night-800 px-6 py-10 text-center sm:px-10"
      >
        <PixelSprite sprite={SPRITES.snowman} scale={5} className="animate-bob motion-reduce:animate-none" />
        <h2 id={titleId} className="font-pixel pixel-crisp text-2xl text-cream">
          아직 등록된 곡이 없어요
        </h2>
        <p className="text-mist-300">곡 관리에서 장르·연도별로 유튜브 링크를 넣으면 게임판이 채워져요.</p>
        <PixelButton
          variant="gold"
          size="lg"
          onClick={() => {
            playSfx('select')
            go('songs')
          }}
        >
          곡 관리로 가기
        </PixelButton>
      </section>
    </div>
  )
}
