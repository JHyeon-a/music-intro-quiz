import { useEffect, useId, useRef } from 'react'
import { NightSky } from '../../components/fx'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { PixelButton } from '../../components/ui'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { useLibrary } from '../../store/library'
import { toast, useUi } from '../../store/ui'
import { isSyncSupported } from '../../sync/channel'
import { usePresenterSync } from '../../sync/useSync'
import { Board } from '../game/Board'
import { Scoreboard } from '../game/Scoreboard'
import { ScoreVisibilityPicker } from '../game/ScoreVisibilityPicker'
import { TurnBanner } from '../game/TurnBanner'
import { WinnerOverlay } from '../game/WinnerOverlay'
import { boardCellKey, focusBoard } from '../game/board/boardFocus'
import { AnswerCard } from '../game/question/AnswerCard'
import { QuestionControls } from '../game/question/QuestionControls'
import { EndGameButton, MenuButton, NewGameButton, UndoButton } from '../game/screen/GameActions'
import { LogButton } from '../game/screen/GameLog'
import { TargetBadge } from '../game/screen/GameTitle'
import { ConnectionPill } from './ConnectionPill'
import { NextTurnPanel } from './NextTurnPanel'
import { SetupGuide, SyncUnsupported } from './SetupGuide'
import { openAudienceWindow } from './audienceWindow'
import { usePresenterConnection } from './connectionStore'

const SYNC_SUPPORTED = isSyncSupported()

/**
 * 진행자 화면 (view 'presenter', 노트북).
 * 게임판·문제·음악은 게임 화면 창(?screen=audience, TV)이 보여 주고,
 * 이 창은 정답과 진행 버튼만 가진다. 플레이어(PlayerSlot)는 두지 않는다.
 */
export function PresenterScreen() {
  const { connected, armed, hidden } = usePresenterSync()
  const ready = connected && armed
  const hasQuestion = useGame((s) => s.current != null)
  const cellKey = useGame((s) => (s.current ? boardCellKey(s.current.genreId, s.current.eraId) : null))
  const go = useUi((s) => s.go)
  const hasTarget = useLibrary((s) => s.settings.winRule !== 'host')
  const visibilityLabelId = useId()

  // 진행 버튼(QuestionControls)이 게임 화면 창 준비 여부를 알 수 있게
  useEffect(() => {
    usePresenterConnection.setState({ connected, armed, hidden })
  }, [connected, armed, hidden])
  useEffect(() => () => usePresenterConnection.setState({ connected: false, armed: false, hidden: false }), [])

  useEffect(() => {
    const g = useGame.getState()
    if (!g.active) g.resumeGame('presenter')
    else if (g.mode !== 'presenter') g.setMode('presenter')
  }, [])

  useEffect(() => {
    const prev = document.title
    document.title = '진행자 화면 · 인트로 퀴즈'
    return () => {
      document.title = prev
    }
  }, [])

  /*
   * 포커스 잃음 막기: 문제가 열리면 누른 칸이 버튼이 아니게 되므로 문제 진행 영역으로,
   * 문제가 닫히면 진행 영역의 버튼이 사라지므로 게임판(방금 칸, 다 썼으면 다음 칸)으로 옮겨 준다.
   */
  const asideRef = useRef<HTMLElement>(null)
  const lastCellKey = useRef<string | null>(null)
  const wasOpen = useRef(hasQuestion)
  useEffect(() => {
    if (cellKey) lastCellKey.current = cellKey
  }, [cellKey])
  useEffect(() => {
    const closed = wasOpen.current && !hasQuestion
    wasOpen.current = hasQuestion
    if (!hasQuestion && !closed) return
    const t = window.setTimeout(() => {
      const active = document.activeElement
      if (active && active !== document.body) return
      if (hasQuestion) asideRef.current?.focus({ preventScroll: true })
      // 우승 화면 같은 다른 창이 떴으면 그 창에 맡긴다
      else if (!document.querySelector('[aria-modal="true"]')) focusBoard(lastCellKey.current)
    }, 50)
    return () => window.clearTimeout(t)
  }, [hasQuestion])

  const openAudience = () => {
    const result = openAudienceWindow()
    if (result === 'blocked') {
      playSfx('error')
      toast('팝업이 막혔어요. 주소창 오른쪽의 팝업 차단 표시에서 허용한 뒤 다시 눌러 주세요', 'error')
      return
    }
    playSfx('select')
    if (result === 'focused') toast('열려 있는 게임 화면 창을 앞으로 가져왔어요')
    else toast('게임 화면을 열었어요. TV로 옮긴 뒤 한 번 클릭해 주세요', 'success')
  }

  const toSingle = () => {
    playSfx('select')
    const g = useGame.getState()
    g.stopPlayback()
    g.setMode('single')
    go('game')
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-night-900">
      <NightSky garland={false} snow={false} />

      <header className="relative z-20 border-b-2 border-night-500 bg-night-950/80">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <PixelSprite sprite={SPRITES.rudolphHead} scale={3} fps={1} />
            <div>
              <p className="text-xs font-medium tracking-[0.3em] text-gold-400">PRESENTER</p>
              <h1 className="font-pixel pixel-crisp text-2xl leading-tight text-cream">진행자 화면</h1>
            </div>
          </div>
          {SYNC_SUPPORTED && <ConnectionPill connected={connected} armed={armed} hidden={hidden} />}
          <TurnBanner editable />

          {hasTarget && (
            <div className="hidden xl:block">
              <TargetBadge />
            </div>
          )}
          <nav aria-label="진행 메뉴" className="ms-auto flex flex-wrap items-center gap-3">
            <PixelButton variant={ready || !SYNC_SUPPORTED ? 'night' : 'gold'} onClick={openAudience}>
              게임 화면 열기
            </PixelButton>
            <PixelButton onClick={toSingle}>한 화면 모드로</PixelButton>
            <span aria-hidden className="mx-1 hidden h-8 w-0.5 bg-night-500 sm:block" />
            <UndoButton />
            <LogButton hideUnrevealed={false} />
            <EndGameButton />
            <NewGameButton mode="presenter" />
            <MenuButton />
          </nav>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-[1600px] items-start gap-x-8 gap-y-7 px-4 pb-14 pt-7 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
        {!SYNC_SUPPORTED ? (
          <div className="lg:col-span-2">
            <SyncUnsupported onSingle={toSingle} />
          </div>
        ) : (
          !ready && (
            <div className="lg:col-span-2">
              <SetupGuide connected={connected} onOpen={openAudience} />
            </div>
          )
        )}

        <section aria-label="점수판과 게임판" className="flex min-w-0 flex-col gap-7">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h2 className="font-pixel pixel-crisp text-lg text-gold-400">점수판</h2>
              {/* 게임 화면(TV)의 점수 공개 범위를 게임 중에 바로 바꾼다 (이 화면에는 늘 점수가 보인다) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p id={visibilityLabelId} className="text-sm text-mist-300">
                  게임 화면 점수
                </p>
                <ScoreVisibilityPicker size="sm" labelledBy={visibilityLabelId} className="w-64" />
              </div>
            </div>
            <Scoreboard editable layout="compact" />
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="font-pixel pixel-crisp text-lg text-gold-400">게임판</h2>
              <p className="text-sm text-mist-300" aria-live="polite">
                {hasQuestion ? '문제를 마치면 다음 칸을 고를 수 있어요' : '칸을 누르면 문제가 열려요'}
              </p>
            </div>
            <Board interactive={!hasQuestion} compact />
          </div>
        </section>

        <aside ref={asideRef} tabIndex={-1} aria-label="문제 진행" className="flex min-w-0 flex-col gap-7">
          {hasQuestion ? (
            <>
              {!ready && (
                <p className="px-frame px-frame-berry bg-night-800 px-4 py-3 text-sm leading-relaxed text-cream">
                  {SYNC_SUPPORTED
                    ? '게임 화면이 아직 준비되지 않아서 TV에서 음악이 나오지 않아요. 위 안내를 따라 주세요.'
                    : '이 브라우저에서는 게임 화면 창으로 음악을 보낼 수 없어요. 한 화면 모드로 바꿔 주세요.'}
                </p>
              )}
              <AnswerCard />
              <QuestionControls variant="presenter" />
            </>
          ) : (
            <NextTurnPanel />
          )}
        </aside>
      </main>

      <WinnerOverlay controls />
    </div>
  )
}
