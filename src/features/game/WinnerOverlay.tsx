import { useEffect, useId, useMemo, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Id } from '../../types'
import { Fireworks, PixelSnow } from '../../components/fx'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { PixelButton } from '../../components/ui'
import { useGame } from '../../store/game'
import { rankOf } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { useUi } from '../../store/ui'
import { playSfx } from '../../lib/sfx'
import { FlyingSleigh } from './board/FlyingSleigh'
import { TROPHY } from './board/trophy'

/** 우승 화면 */
export interface WinnerOverlayProps {
  /** 버튼(새 게임/계속하기) 표시. 관객 화면에서는 false. */
  controls: boolean
}

/** 목표 점수에 먼저 도달한 팀이 나오면 (문제 창이 닫힌 뒤) 화면 전체에 띄운다 */
export function WinnerOverlay({ controls }: WinnerOverlayProps) {
  const winnerTeamId = useGame((s) => s.winnerTeamId)
  const dismissed = useGame((s) => s.winnerDismissed)
  const questionOpen = useGame((s) => s.current !== null)
  const visible = winnerTeamId != null && !dismissed && !questionOpen

  return (
    <AnimatePresence>
      {visible && <WinnerContent key={winnerTeamId} winnerId={winnerTeamId} controls={controls} />}
    </AnimatePresence>
  )
}

const FOCUSABLE = 'button:not([disabled]),[href],[tabindex]:not([tabindex="-1"])'

function WinnerContent({ winnerId, controls }: { winnerId: Id; controls: boolean }) {
  const teams = useLibrary((s) => s.teams)
  const target = useLibrary((s) => s.settings.targetScore)
  const scores = useGame((s) => s.scores)
  const reduce = useReducedMotion()
  const titleId = useId()
  const descId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const playedRef = useRef(false)

  const winner = teams.find((t) => t.id === winnerId)
  const winnerName = winner?.name ?? '우승 팀'
  const winnerScore = scores[winnerId] ?? 0

  const ranking = useMemo(
    () =>
      [...teams]
        .sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0) || (a.id === winnerId ? -1 : b.id === winnerId ? 1 : 0))
        .map((t) => ({ team: t, score: scores[t.id] ?? 0, rank: rankOf(teams, scores, t.id) })),
    [teams, scores, winnerId],
  )

  /* 우승 효과음: 진행하는 창에서만, 한 번만 (관객 화면은 같은 스피커라 울리지 않는다) */
  useEffect(() => {
    if (!controls || playedRef.current) return
    playedRef.current = true
    playSfx('win')
  }, [controls])

  /* 첫 버튼으로 포커스, Tab은 창 안에서만, Esc는 "계속하기" */
  useEffect(() => {
    if (!controls) return
    const prev = document.activeElement as HTMLElement | null
    const t = window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus(), 60)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        useGame.getState().dismissWinner()
        return
      }
      if (e.key !== 'Tab') return
      const list = Array.from(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
      if (!list.length) return
      const first = list[0]
      const last = list[list.length - 1]
      const inside = rootRef.current?.contains(document.activeElement) ?? false
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey, true)
      if (prev?.isConnected) prev.focus()
    }
  }, [controls])

  const newGame = () => {
    playSfx('start')
    const { mode, startNewGame } = useGame.getState()
    startNewGame(mode)
  }
  const keepGoing = () => {
    playSfx('select')
    useGame.getState().dismissWinner()
  }
  const toMenu = () => {
    playSfx('select')
    useUi.getState().go('menu')
  }

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-[65] overflow-y-auto overflow-x-hidden bg-night-950/85"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
    >
      <Fireworks active />
      <PixelSnow count={60} />
      <FlyingSleigh className="absolute inset-x-0 top-6 z-[1] sm:top-8" />

      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-4xl flex-col items-center justify-center gap-8 px-4 pb-14 pt-32 text-center sm:pt-36">
        <motion.div
          className="flex w-full flex-col items-center"
          initial={reduce ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 15, delay: 0.15 }}
        >
          <div className="animate-float">
            <PixelSprite sprite={TROPHY} scale={5} fps={2} className="sm:size-24" />
          </div>
          <p className="mt-5 font-pixel pixel-crisp text-sm tracking-[0.5em] text-gold-400 sm:text-base">WINNER</p>
          <h2
            id={titleId}
            className="mt-3 max-w-full break-keep font-pixel pixel-crisp text-[length:clamp(2.75rem,10vw,7.5rem)] font-bold leading-[1.1] text-cream [overflow-wrap:anywhere] [text-shadow:4px_4px_0_var(--color-berry-500)] sm:[text-shadow:6px_6px_0_var(--color-berry-500)]"
          >
            <span className="sr-only-text">우승 </span>
            {winnerName}
          </h2>
          <p id={descId} className="mt-5 font-pixel pixel-crisp text-lg text-gold-300 sm:text-2xl">
            {winnerScore}점 · 목표 {target}점 달성!
          </p>
        </motion.div>

        <motion.section
          aria-labelledby={`${titleId}-rank`}
          className="w-full max-w-md bg-night-800 p-4 text-left px-frame px-frame-soft sm:p-5"
          initial={reduce ? false : { y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.35, ease: 'easeOut', delay: reduce ? 0 : 0.45 }}
        >
          <h3 id={`${titleId}-rank`} className="mb-3 font-pixel pixel-crisp text-sm text-gold-400">
            최종 순위
          </h3>
          <ol className="flex flex-col gap-1.5">
            {ranking.map(({ team, score, rank }) => {
              const isWinner = team.id === winnerId
              return (
                <li
                  key={team.id}
                  className={`flex items-center gap-3 px-3 py-2 ${isWinner ? 'bg-night-600' : 'bg-night-700/60'}`}
                >
                  <span
                    className={`w-7 shrink-0 font-pixel pixel-crisp text-lg tabular-nums ${isWinner ? 'text-gold-300' : 'text-mist-300'}`}
                  >
                    {rank}
                    <span className="sr-only-text">위</span>
                  </span>
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span className={`truncate font-pixel pixel-crisp text-base ${isWinner ? 'text-cream' : 'text-mist-300'}`}>
                      {team.name}
                    </span>
                    {isWinner && <PixelSprite sprite={SPRITES.crown} scale={3} title="우승" />}
                  </span>
                  <span
                    className={`shrink-0 font-pixel pixel-crisp text-lg tabular-nums ${isWinner ? 'text-gold-300' : 'text-cream'}`}
                  >
                    {score}
                    <span className="ml-0.5 text-xs text-mist-300">점</span>
                  </span>
                </li>
              )
            })}
          </ol>
        </motion.section>

        {controls && (
          <motion.div
            className="flex flex-wrap justify-center gap-4 p-1"
            initial={reduce ? false : { y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.3, ease: 'easeOut', delay: reduce ? 0 : 0.6 }}
          >
            <PixelButton variant="gold" size="lg" onClick={newGame}>
              새 게임
            </PixelButton>
            <PixelButton variant="pine" size="lg" onClick={keepGoing}>
              계속하기
            </PixelButton>
            <PixelButton variant="night" size="lg" onClick={toMenu}>
              메뉴로
            </PixelButton>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
