import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { turnTeam } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { TurnDialog } from './screen/TurnDialog'

/** "▶ 2팀 차례" 표시 */
export interface TurnBannerProps {
  /** lg: 게임 화면 창(TV). 크기가 화면 높이(vh)를 따라간다. */
  size?: 'md' | 'lg'
  /** 눌러서 차례를 바꿀 수 있게 (진행하는 창에서만) */
  editable?: boolean
  className?: string
}

export function TurnBanner({ size = 'md', editable = false, className = '' }: TurnBannerProps) {
  const teams = useLibrary((s) => s.teams)
  const turnIndex = useGame((s) => s.turnIndex)
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const team = turnTeam(teams, turnIndex)
  if (!team) return null
  const lg = size === 'lg'

  const pill = (
    <motion.span
      key={team.id}
      initial={reduce ? false : { scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 26 }}
      className={[
        'inline-flex min-w-0 max-w-full items-center bg-berry-500 px-frame px-frame-berry',
        lg ? 'gap-[0.9vw] py-[0.8vh] pl-[0.6vw] pr-[1.4vw]' : 'gap-3 py-1.5 pl-2 pr-4',
        editable ? 'transition-[filter] group-hover:brightness-110' : '',
      ].join(' ')}
    >
      <PixelSprite sprite={SPRITES.rudolphHead} scale={lg ? 4 : 3} fps={2} className={lg ? 'h-[5.4vh] w-auto' : undefined} />
      <span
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
      </span>
      {editable && (
        <span
          aria-hidden="true"
          className="ms-1 shrink-0 bg-berry-700 px-1.5 py-1 font-pixel pixel-crisp text-[11px] leading-none text-gold-300"
        >
          바꾸기
        </span>
      )}
    </motion.span>
  )

  return (
    <div className={`inline-flex max-w-full p-1 ${className}`}>
      {/* 차례가 바뀌면 화면 낭독기에 알린다 */}
      <span className="sr-only-text" role="status" aria-live="polite" aria-atomic="true">
        {team.name} 차례
      </span>
      {editable ? (
        <>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`지금 ${team.name} 차례. 눌러서 차례 바꾸기`}
            onClick={() => {
              playSfx('select')
              setOpen(true)
            }}
            className="group inline-flex max-w-full text-left"
          >
            {pill}
          </button>
          <TurnDialog open={open} onClose={() => setOpen(false)} />
        </>
      ) : (
        pill
      )}
    </div>
  )
}
