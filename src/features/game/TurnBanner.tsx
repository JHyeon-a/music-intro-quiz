import { motion, useReducedMotion } from 'motion/react'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { useGame } from '../../store/game'
import { turnTeam } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'

/** "▶ 2팀 차례" 표시 */
export interface TurnBannerProps {
  /** lg: 게임 화면 창(TV). 크기가 화면 높이(vh)를 따라간다. */
  size?: 'md' | 'lg'
  className?: string
}

export function TurnBanner({ size = 'md', className = '' }: TurnBannerProps) {
  const teams = useLibrary((s) => s.teams)
  const turnIndex = useGame((s) => s.turnIndex)
  const reduce = useReducedMotion()
  const team = turnTeam(teams, turnIndex)
  if (!team) return null
  const lg = size === 'lg'

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className={`inline-flex max-w-full p-1 ${className}`}>
      <motion.div
        key={team.id}
        initial={reduce ? false : { scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 26 }}
        className={[
          'inline-flex min-w-0 max-w-full items-center bg-berry-500 px-frame px-frame-berry',
          lg ? 'gap-[0.9vw] py-[0.8vh] pl-[0.6vw] pr-[1.4vw]' : 'gap-3 py-1.5 pl-2 pr-4',
        ].join(' ')}
      >
        <PixelSprite
          sprite={SPRITES.rudolphHead}
          scale={lg ? 4 : 3}
          fps={2}
          className={lg ? 'h-[5.4vh] w-auto' : undefined}
        />
        <p
          className={[
            'flex min-w-0 items-baseline font-pixel pixel-crisp leading-tight text-cream',
            lg ? 'gap-[0.7vw] text-[length:clamp(1.25rem,3.4vh,2.5rem)]' : 'gap-2 text-lg sm:text-xl',
          ].join(' ')}
        >
          <span aria-hidden="true" className="shrink-0 animate-blink text-gold-300">
            {'▶︎'}
          </span>
          <span className="min-w-0 truncate">{team.name}</span>
          <span className="shrink-0">차례</span>
        </p>
      </motion.div>
    </div>
  )
}
