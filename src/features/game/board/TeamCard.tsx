import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Id, Team } from '../../../types'
import { PixelSprite, SPRITES } from '../../../components/pixel'
import { PixelButton } from '../../../components/ui'
import { useGame } from '../../../store/game'
import { playSfx } from '../../../lib/sfx'
import { progressSegments, signedPoints } from './format'
import { useCountUp } from './useCountUp'

export interface ScorePopItem {
  /** lastScoreEvent.nonce */
  id: number
  teamId: Id
  delta: number
}

export interface TeamCardProps {
  team: Team
  score: number
  target: number
  leader: boolean
  isTurn: boolean
  editable: boolean
  compact: boolean
  /** 이 팀 카드에 띄울 점수 팝업들 */
  pops: ScorePopItem[]
  onPopDone: (id: number) => void
}

const SEGMENTS = 10

function ScorePop({ pop, compact, onDone }: { pop: ScorePopItem; compact: boolean; onDone: (id: number) => void }) {
  const reduce = useReducedMotion()
  const plus = pop.delta >= 0
  return (
    <motion.span
      aria-hidden="true"
      className={[
        'pointer-events-none absolute right-3 z-10 font-pixel pixel-crisp font-bold leading-none tabular-nums',
        compact ? 'top-1 text-xl' : 'top-10 text-3xl 2xl:text-4xl',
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
export function TeamCard({ team, score, target, leader, isTurn, editable, compact, pops, onPopDone }: TeamCardProps) {
  const reduce = useReducedMotion()
  const shown = useCountUp(score)
  const filled = progressSegments(score, target, SEGMENTS)

  const adjust = (delta: number) => {
    useGame.getState().adjustScore(team.id, delta)
    playSfx('select')
  }

  return (
    <article
      aria-label={`${team.name}${leader ? ', 1위' : ''}${isTurn ? ', 지금 차례' : ''}`}
      className={[
        'relative flex h-full flex-col bg-night-800 px-frame',
        leader ? '' : 'px-frame-soft',
        compact ? 'gap-2 px-3 py-2.5' : 'gap-3 px-5 py-4 2xl:gap-4 2xl:px-6 2xl:py-5',
      ].join(' ')}
    >
      <AnimatePresence>
        {leader && (
          <motion.span
            key="hat"
            aria-hidden="true"
            className={`pointer-events-none absolute z-10 ${compact ? '-left-2 -top-4' : '-left-3 -top-6'}`}
            initial={reduce ? false : { y: -14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: -10, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
          >
            <PixelSprite sprite={SPRITES.santaHat} scale={compact ? 2 : 3} />
          </motion.span>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 items-start justify-between gap-2">
        <h3
          className={[
            'min-w-0 truncate font-pixel pixel-crisp leading-tight text-cream',
            compact ? 'text-sm' : 'text-lg lg:text-xl 2xl:text-2xl',
          ].join(' ')}
          title={team.name}
        >
          {team.name}
        </h3>
        {isTurn && (
          <span
            className={[
              'shrink-0 bg-berry-500 font-pixel pixel-crisp leading-none text-cream',
              compact ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1 text-xs 2xl:text-sm',
            ].join(' ')}
          >
            차례
          </span>
        )}
      </div>

      <p className="flex items-baseline gap-1 font-pixel pixel-crisp leading-none">
        <span
          aria-hidden="true"
          className={[
            'font-bold tabular-nums',
            leader ? 'text-gold-300' : 'text-cream',
            compact ? 'text-2xl' : 'text-5xl 2xl:text-6xl',
          ].join(' ')}
        >
          {shown}
        </span>
        <span aria-hidden="true" className={compact ? 'text-xs text-mist-300' : 'text-base text-mist-300 2xl:text-xl'}>
          점
        </span>
        <span className="sr-only-text">{score}점</span>
      </p>

      <div
        role="progressbar"
        aria-label={`${team.name} 목표 점수까지`}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.max(0, Math.min(score, target))}
        aria-valuetext={`${target}점 중 ${score}점`}
        className={`mt-auto flex ${compact ? 'gap-0.5' : 'gap-1'}`}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={[
              'flex-1',
              compact ? 'h-1.5' : 'h-2.5 2xl:h-3.5',
              i < filled ? (leader ? 'bg-gold-400' : 'bg-mist-300') : 'bg-night-500',
            ].join(' ')}
          />
        ))}
      </div>

      {editable && (
        <div className="flex gap-2">
          <PixelButton
            size="sm"
            pixel
            className="flex-1 px-2"
            aria-label={`${team.name} −100점`}
            onClick={() => adjust(-100)}
          >
            {'−100'}
          </PixelButton>
          <PixelButton
            size="sm"
            pixel
            className="flex-1 px-2"
            aria-label={`${team.name} +100점`}
            onClick={() => adjust(100)}
          >
            +100
          </PixelButton>
        </div>
      )}

      {pops.map((pop) => (
        <ScorePop key={pop.id} pop={pop} compact={compact} onDone={onPopDone} />
      ))}
    </article>
  )
}
