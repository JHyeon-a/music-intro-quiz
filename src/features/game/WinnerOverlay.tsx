import { useEffect, useId, useMemo, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Id, Team } from '../../types'
import { Fireworks, PixelSnow } from '../../components/fx'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { PixelButton } from '../../components/ui'
import { useGame } from '../../store/game'
import { rankOf, scoreOf, shownWinnerIds, winnerShowing } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { useUi } from '../../store/ui'
import { playSfx } from '../../lib/sfx'
import { FlyingSleigh } from './board/FlyingSleigh'
import { TROPHY } from './board/trophy'
import { useScoreVisibility } from './useScoreVisibility'

/** 우승 화면 */
export interface WinnerOverlayProps {
  /** 버튼(새 게임/계속하기) 표시. 게임 화면 창(TV)에서는 false: 스크롤 없이 화면 높이에 맞춘다. */
  controls: boolean
}

/**
 * 목표 점수에 먼저 도달한 팀이 나오거나 진행자가 게임을 끝내면 (문제 창이 닫힌 뒤) 화면 전체에 띄운다.
 * 게임을 끝냈을 때 1등이 동점이면 모두 공동 우승.
 */
export function WinnerOverlay({ controls }: WinnerOverlayProps) {
  const showing = useGame(winnerShowing)
  const finished = useGame((s) => !!s.finished)
  const winnerTeamId = useGame((s) => s.winnerTeamId)
  const scores = useGame((s) => s.scores)
  const teams = useLibrary((s) => s.teams)
  const winnerIds = useMemo(
    () => shownWinnerIds(teams, { finished, winnerTeamId, scores }),
    [teams, finished, winnerTeamId, scores],
  )
  const visible = showing && winnerIds.length > 0

  return (
    <AnimatePresence>
      {visible && (
        <WinnerContent
          key={finished ? 'finished' : winnerTeamId}
          winnerIds={winnerIds}
          finished={finished}
          controls={controls}
        />
      )}
    </AnimatePresence>
  )
}

const FOCUSABLE = 'button:not([disabled]),[href],[tabindex]:not([tabindex="-1"])'

/** 게임 화면(TV) 순위표 너비 (열 수별) */
const RANK_WIDTH: Record<number, string> = { 1: 'max-w-[36vw]', 2: 'max-w-[56vw]', 3: 'max-w-[70vw]' }

/** 게임 화면(TV)의 우승 팀 이름 크기: 이름이 길수록 작게 (두 줄을 넘지 않게) */
function tvNameSize(name: string): string {
  const n = [...name].length
  if (n <= 6) return 'text-[length:clamp(2.5rem,min(10vw,12vh),7.5rem)]'
  if (n <= 12) return 'text-[length:clamp(2rem,min(6.5vw,8.5vh),5.5rem)]'
  if (n <= 24) return 'text-[length:clamp(1.75rem,min(4.5vw,6vh),4rem)]'
  return 'text-[length:clamp(1.5rem,min(3.2vw,4.5vh),3rem)]'
}

/** 진행하는 창의 우승 팀 이름 크기: 한 팀이면 크게, 공동 우승으로 이름이 길어질수록 작게 (되도록 한 줄에) */
function nameSize(name: string, single: boolean): string {
  if (single) return 'text-[length:clamp(2.75rem,10vw,7.5rem)]'
  const n = [...name].length
  if (n <= 8) return 'text-[length:clamp(2.5rem,8vw,6rem)]'
  if (n <= 16) return 'text-[length:clamp(2rem,5vw,4.25rem)]'
  return 'text-[length:clamp(1.75rem,3.6vw,3rem)]'
}

interface RankRow {
  team: Team
  score: number
  rank: number
}

interface WinnerContentProps {
  /** 우승 팀 (공동 우승이면 여럿, 팀 순서대로) */
  winnerIds: readonly Id[]
  /** 진행자가 게임을 끝냄 (아니면 목표 점수 달성) */
  finished: boolean
  controls: boolean
}

function WinnerContent({ winnerIds, finished, controls }: WinnerContentProps) {
  const teams = useLibrary((s) => s.teams)
  const target = useLibrary((s) => s.settings.targetScore)
  const scores = useGame((s) => s.scores)
  // 점수를 숨기던 화면은 끝나도 점수·순위 없이 우승 팀만 보여 준다 (진행자 화면은 늘 다 보여 준다)
  const showScores = useScoreVisibility() === 'all'
  const reduce = useReducedMotion()
  const titleId = useId()
  const descId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const playedRef = useRef(false)

  const single = winnerIds.length === 1
  const winnerName = winnerIds.map((id) => teams.find((t) => t.id === id)?.name ?? '우승 팀').join(' · ')
  const winnerScore = scoreOf(scores, winnerIds[0])
  const headline = finished ? (single ? '최종 1등!' : '공동 우승!') : '목표 점수 달성!'
  const description = !showScores
    ? headline
    : finished
      ? `${winnerScore}점 · ${headline}`
      : `${winnerScore}점 · 목표 ${target}점 달성!`

  const ranking = useMemo<RankRow[]>(() => {
    const isWinner = (id: Id) => (winnerIds.includes(id) ? 1 : 0)
    return [...teams]
      .sort((a, b) => scoreOf(scores, b.id) - scoreOf(scores, a.id) || isWinner(b.id) - isWinner(a.id))
      .map((t) => ({ team: t, score: scoreOf(scores, t.id), rank: rankOf(teams, scores, t.id) }))
  }, [teams, scores, winnerIds])

  /* 우승 효과음: 진행하는 창에서만, 한 번만 (게임 화면 창은 같은 스피커라 울리지 않는다) */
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

  // 게임 화면(TV)은 스크롤할 수 없으므로 크기를 화면 높이(vh)에 맞춰 한 화면(1280×720~)에 넣는다.
  // 진행하는 창은 지금 크기 그대로 두고, 넘치면 안쪽에서 스크롤한다.
  const tv = !controls

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-[65] overflow-hidden bg-night-950/85"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
    >
      {/* 어두운 바탕 위, 내용 아래에 그린다 (창과 함께 나타나고 사라진다) */}
      <Fireworks active portal={false} />
      <PixelSnow count={60} />
      <FlyingSleigh className="absolute inset-x-0 top-6 z-[1] sm:top-8" />

      <div className="absolute inset-0 z-10 overflow-y-auto overflow-x-hidden overscroll-contain">
        <div
          className={`mx-auto flex min-h-full w-full flex-col items-center justify-center px-4 text-center ${
            tv ? 'max-w-[70vw] gap-[3vh] pb-[4vh] pt-[max(7rem,14vh)]' : 'max-w-4xl gap-8 pb-14 pt-32 sm:pt-36'
          }`}
        >
          <motion.div
            className="flex w-full flex-col items-center"
            initial={reduce ? false : { scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 15, delay: 0.15 }}
          >
            <div className="animate-float">
              <PixelSprite sprite={TROPHY} scale={5} fps={2} className={tv ? 'h-[9vh] w-auto' : 'sm:size-24'} />
            </div>
            <p
              className={`font-pixel pixel-crisp tracking-[0.5em] text-gold-400 ${
                tv ? 'mt-[1.6vh] text-[length:clamp(0.875rem,2.2vh,1.5rem)]' : 'mt-5 text-sm sm:text-base'
              }`}
            >
              {single ? 'WINNER' : 'WINNERS'}
            </p>
            <h2
              id={titleId}
              className={`max-w-full break-keep font-pixel pixel-crisp font-bold leading-[1.1] text-cream [overflow-wrap:anywhere] [text-shadow:4px_4px_0_var(--color-berry-500)] sm:[text-shadow:6px_6px_0_var(--color-berry-500)] ${
                tv ? `mt-[1.2vh] line-clamp-2 ${tvNameSize(winnerName)}` : `mt-3 ${nameSize(winnerName, single)}`
              }`}
            >
              <span className="sr-only-text">{single ? '우승 ' : '공동 우승 '}</span>
              {winnerName}
            </h2>
            <p
              id={descId}
              className={`font-pixel pixel-crisp text-gold-300 ${
                tv ? 'mt-[1.6vh] text-[length:clamp(1.125rem,3.2vh,2.25rem)]' : 'mt-5 text-lg sm:text-2xl'
              }`}
            >
              {description}
            </p>
          </motion.div>

          {showScores && <RankingTable ranking={ranking} winnerIds={winnerIds} tv={tv} />}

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
      </div>
    </motion.div>
  )
}

/** 최종 순위 (점수 공개일 때만) */
function RankingTable({ ranking, winnerIds, tv }: { ranking: RankRow[]; winnerIds: readonly Id[]; tv: boolean }) {
  const reduce = useReducedMotion()
  const labelId = useId()
  const rankCols = !tv || ranking.length <= 4 ? 1 : ranking.length <= 8 ? 2 : 3
  const rankText = tv ? 'text-[length:clamp(1rem,2.6vh,1.75rem)]' : 'text-lg'

  return (
    <motion.section
      aria-labelledby={labelId}
      className={`w-full bg-night-800 text-left px-frame px-frame-soft ${
        tv ? `p-[2vh] ${RANK_WIDTH[rankCols]}` : 'max-w-md p-4 sm:p-5'
      }`}
      initial={reduce ? false : { y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.35, ease: 'easeOut', delay: reduce ? 0 : 0.45 }}
    >
      <h3
        id={labelId}
        className={`font-pixel pixel-crisp text-gold-400 ${
          tv ? 'mb-[1.2vh] text-[length:clamp(0.875rem,2vh,1.5rem)]' : 'mb-3 text-sm'
        }`}
      >
        최종 순위
      </h3>
      <ol
        // 여러 열이면 위에서 아래로 순위가 이어지게 (1~4위가 첫 열)
        className={tv ? 'grid grid-flow-col gap-x-[1vw] gap-y-[0.6vh]' : 'flex flex-col gap-1.5'}
        style={
          tv
            ? {
                gridTemplateColumns: `repeat(${rankCols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${Math.ceil(ranking.length / rankCols)}, auto)`,
              }
            : undefined
        }
      >
        {ranking.map(({ team, score, rank }) => {
          const isWinner = winnerIds.includes(team.id)
          return (
            <li
              key={team.id}
              className={`flex min-w-0 items-center ${tv ? 'gap-[0.8vw] px-[1vw] py-[1vh] leading-none' : 'gap-3 px-3 py-2'} ${
                isWinner ? 'bg-night-600' : 'bg-night-700/60'
              }`}
            >
              <span
                className={`shrink-0 font-pixel pixel-crisp tabular-nums ${tv ? 'w-[1.6em]' : 'w-7'} ${rankText} ${
                  isWinner ? 'text-gold-300' : 'text-mist-300'
                }`}
              >
                {rank}
                <span className="sr-only-text">위</span>
              </span>
              <span className={`flex min-w-0 flex-1 items-center ${tv ? 'gap-[0.5vw]' : 'gap-2'}`}>
                <span
                  className={`truncate font-pixel pixel-crisp ${tv ? rankText : 'text-base'} ${
                    isWinner ? 'text-cream' : 'text-mist-300'
                  }`}
                >
                  {team.name}
                </span>
                {isWinner && (
                  <PixelSprite
                    sprite={SPRITES.crown}
                    scale={3}
                    title="우승"
                    className={tv ? 'h-[2vh] w-auto' : undefined}
                  />
                )}
              </span>
              <span
                className={`shrink-0 font-pixel pixel-crisp tabular-nums ${rankText} ${
                  isWinner ? 'text-gold-300' : 'text-cream'
                }`}
              >
                {score}
                <span
                  className={`ml-0.5 text-mist-300 ${tv ? 'text-[length:clamp(0.75rem,1.6vh,1.125rem)]' : 'text-xs'}`}
                >
                  점
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </motion.section>
  )
}
