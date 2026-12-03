import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Id, Team } from '../../../types'
import { PixelSprite, SPRITES } from '../../../components/pixel'
import { PixelButton } from '../../../components/ui'
import { useGame } from '../../../store/game'
import { useLibrary } from '../../../store/library'
import { toast } from '../../../store/ui'
import { playSfx } from '../../../lib/sfx'
import { progressSegments, signedPoints } from './format'
import { useCountUp } from './useCountUp'

export interface ScorePopItem {
  /** lastScoreEvent.nonce */
  id: number
  teamId: Id
  delta: number
}

/**
 * 팀 카드 모양.
 * - card: 이름 아래 큰 점수 (기본)
 * - compact: 진행자 화면의 작은 카드
 * - inline: 이름과 점수를 한 줄에 (한 화면 모드: 게임판이 화면 안에 들어오도록 낮게)
 * - tv: inline을 게임 화면(TV) 높이에 맞춰 키운 것 (크기가 vh 기준)
 */
export type TeamCardLayout = 'card' | 'compact' | 'inline' | 'tv'

export interface TeamCardProps {
  team: Team
  score: number
  /** 우승 목표 점수. null이면(진행자가 끝내는 규칙) 목표까지 막대를 그리지 않는다. */
  target: number | null
  /** false면 점수와 목표까지 막대 대신 "???" (점수 비공개·1등만 공개) */
  scoreShown: boolean
  /** 1위 표시 (산타 모자 + 골드 테두리). 숨기는 설정이면 부모가 false로 넘긴다. */
  leader: boolean
  isTurn: boolean
  editable: boolean
  layout: TeamCardLayout
  /** 이 팀 카드에 띄울 점수 팝업들 */
  pops: ScorePopItem[]
  onPopDone: (id: number) => void
}

const SEGMENTS = 10

/** 모양별 클래스 (Tailwind가 찾을 수 있게 전체 문자열로) */
const LOOK: Record<
  TeamCardLayout,
  { card: string; hat: string; name: string; turn: string; score: string; unit: string; bar: string; seg: string; pop: string }
> = {
  card: {
    card: 'gap-3 px-5 py-4 2xl:gap-4 2xl:px-6 2xl:py-5',
    hat: '-left-3 -top-6',
    name: 'text-lg lg:text-xl 2xl:text-2xl',
    turn: 'px-2 py-1 text-xs 2xl:text-sm',
    score: 'text-5xl 2xl:text-6xl',
    unit: 'text-base text-mist-300 2xl:text-xl',
    bar: 'gap-1',
    seg: 'h-2.5 2xl:h-3.5',
    pop: 'top-10 text-3xl 2xl:text-4xl',
  },
  compact: {
    card: 'gap-2 px-3 py-2.5',
    hat: '-left-2 -top-4',
    name: 'text-sm',
    turn: 'px-1.5 py-1 text-[11px]',
    score: 'text-2xl',
    unit: 'text-xs text-mist-300',
    bar: 'gap-0.5',
    seg: 'h-1.5',
    pop: 'top-1 text-xl',
  },
  inline: {
    card: 'gap-2.5 px-4 py-3',
    hat: '-left-3 -top-6',
    name: 'text-lg lg:text-xl',
    turn: 'absolute -top-3 right-3 px-2 py-1 text-xs',
    score: 'text-4xl',
    unit: 'text-sm text-mist-300',
    bar: 'gap-1',
    seg: 'h-2',
    pop: 'top-1 text-3xl',
  },
  tv: {
    card: 'gap-[1.1vh] px-[1.3vw] py-[1.4vh]',
    hat: '-left-[0.7vw] -top-[2.8vh]',
    name: 'text-[length:clamp(1rem,2.9vh,2.25rem)]',
    turn: 'absolute -top-[1.4vh] right-[1vw] px-[0.6vw] py-[0.5vh] text-[length:clamp(0.75rem,1.8vh,1.375rem)]',
    score: 'text-[length:clamp(1.75rem,5.2vh,4rem)]',
    unit: 'text-[length:clamp(0.75rem,1.9vh,1.375rem)] text-mist-300',
    bar: 'gap-[0.3vw]',
    seg: 'h-[max(0.375rem,1vh)]',
    pop: 'top-[0.5vh] text-[length:clamp(1.5rem,4.4vh,3.5rem)]',
  },
}

function ScorePop({ pop, layout, onDone }: { pop: ScorePopItem; layout: TeamCardLayout; onDone: (id: number) => void }) {
  const reduce = useReducedMotion()
  const plus = pop.delta >= 0
  return (
    <motion.span
      aria-hidden="true"
      className={[
        'pointer-events-none absolute right-3 z-10 font-pixel pixel-crisp font-bold leading-none tabular-nums',
        LOOK[layout].pop,
        plus ? 'text-gold-300' : 'text-berry-300',
      ].join(' ')}
      style={{ textShadow: '2px 2px 0 var(--color-night-950)' }}
      initial={{ opacity: 0, y: reduce ? 0 : 12, scale: reduce ? 1 : 0.7 }}
      animate={{
        opacity: [0, 1, 1, 0],
        y: reduce ? 0 : [12, -6, -18, -34],
        scale: reduce ? 1 : [0.7, 1.2, 1, 1],
      }}
      transition={{ duration: 1.5, times: [0, 0.18, 0.7, 1], ease: 'easeOut' }}
      onAnimationComplete={() => onDone(pop.id)}
    >
      {signedPoints(pop.delta)}
    </motion.span>
  )
}

/** 점수판의 팀 카드 한 장 */
export function TeamCard({ team, score, target, scoreShown, leader, isTurn, editable, layout, pops, onPopDone }: TeamCardProps) {
  const reduce = useReducedMotion()
  /** ± 버튼 한 번에 바뀌는 점수 = 정답 하나의 점수 */
  const step = useLibrary((s) => s.settings.pointsPerAnswer)
  const shown = useCountUp(score)
  const filled = target != null ? progressSegments(score, target, SEGMENTS) : 0
  const look = LOOK[layout]
  /** 이름과 점수를 한 줄에 두는 모양 (차례 표시는 카드 위 모서리에 걸친다) */
  const oneLine = layout === 'inline' || layout === 'tv'

  const adjust = (delta: number) => {
    useGame.getState().adjustScore(team.id, delta)
    playSfx('select')
    // 점수를 숨기는 중이면 숫자가 안 바뀌어 보이므로 반영됐다고 알려 준다
    if (!scoreShown) toast(`${team.name} ${signedPoints(delta)}점 반영했어요`)
  }

  const name = (
    <h3 className={`min-w-0 truncate font-pixel pixel-crisp leading-tight text-cream ${look.name}`} title={team.name}>
      {team.name}
    </h3>
  )

  const turnBadge = isTurn && (
    <span className={`shrink-0 bg-berry-500 font-pixel pixel-crisp leading-none text-cream ${look.turn}`}>차례</span>
  )

  const scoreLine = scoreShown ? (
    <p className={`flex items-baseline gap-1 font-pixel pixel-crisp leading-none ${oneLine ? 'shrink-0' : ''}`}>
      <span
        aria-hidden="true"
        className={['font-bold tabular-nums', leader ? 'text-gold-300' : 'text-cream', look.score].join(' ')}
      >
        {shown}
      </span>
      <span aria-hidden="true" className={look.unit}>
        점
      </span>
      <span className="sr-only-text">{score}점</span>
    </p>
  ) : (
    <p className={`flex items-baseline font-pixel pixel-crisp leading-none ${oneLine ? 'shrink-0' : ''}`}>
      <span
        aria-hidden="true"
        data-score-hidden=""
        className={['font-bold', leader ? 'text-gold-300' : 'text-mist-400', look.score].join(' ')}
      >
        ???
      </span>
      <span className="sr-only-text">점수 비공개</span>
    </p>
  )

  return (
    <article
      aria-label={`${team.name}${leader ? ', 1위' : ''}${isTurn ? ', 지금 차례' : ''}`}
      className={[
        'relative flex h-full flex-col bg-night-800 px-frame',
        oneLine ? 'justify-center' : '',
        leader ? '' : 'px-frame-soft',
        look.card,
      ].join(' ')}
    >
      <AnimatePresence>
        {leader && (
          <motion.span
            key="hat"
            aria-hidden="true"
            className={`pointer-events-none absolute z-10 ${look.hat}`}
            initial={reduce ? false : { y: -14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: -10, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
          >
            <PixelSprite
              sprite={SPRITES.santaHat}
              scale={layout === 'compact' ? 2 : 3}
              className={layout === 'tv' ? 'h-[4.4vh] w-auto' : undefined}
            />
          </motion.span>
        )}
      </AnimatePresence>

      {oneLine ? (
        <>
          {turnBadge}
          <div className="flex min-w-0 items-baseline justify-between gap-x-3">
            {name}
            {scoreLine}
          </div>
        </>
      ) : (
        <>
          <div className="flex min-w-0 items-start justify-between gap-2">
            {name}
            {turnBadge}
          </div>
          {scoreLine}
        </>
      )}

      {/* 목표까지 막대도 점수를 알려 주므로 점수를 숨길 때는 같이 숨긴다 (목표가 없는 규칙이면 막대도 없다) */}
      {scoreShown && target != null && (
        <div
          role="progressbar"
          aria-label={`${team.name} 목표 점수까지`}
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={Math.max(0, Math.min(score, target))}
          aria-valuetext={`${target}점 중 ${score}점`}
          className={`flex ${oneLine ? '' : 'mt-auto'} ${look.bar}`}
        >
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <span
              key={i}
              className={[
                'flex-1',
                look.seg,
                i < filled ? (leader ? 'bg-gold-400' : 'bg-mist-300') : 'bg-night-500',
              ].join(' ')}
            />
          ))}
        </div>
      )}

      {editable && (
        <div className="flex gap-2">
          <PixelButton
            size="sm"
            pixel
            className="flex-1 px-2"
            aria-label={`${team.name} ${signedPoints(-step)}점`}
            onClick={() => adjust(-step)}
          >
            {signedPoints(-step)}
          </PixelButton>
          <PixelButton
            size="sm"
            pixel
            className="flex-1 px-2"
            aria-label={`${team.name} ${signedPoints(step)}점`}
            onClick={() => adjust(step)}
          >
            {signedPoints(step)}
          </PixelButton>
        </div>
      )}

      {pops.map((pop) => (
        <ScorePop key={pop.id} pop={pop} layout={layout} onDone={onPopDone} />
      ))}
    </article>
  )
}
