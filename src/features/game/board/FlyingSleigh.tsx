import { motion, useReducedMotion, type Transition } from 'motion/react'
import { PixelSprite, SPRITES } from '../../../components/pixel'

export interface FlyingSleighProps {
  /** 픽셀 배율 (기본 3) */
  scale?: number
  className?: string
}

/**
 * 루돌프가 끄는 산타 썰매가 화면 위쪽을 왼쪽에서 오른쪽으로 날아간다 (반복).
 * 움직임 줄이기 설정이면 가운데에 멈춰 있다. 장식이므로 화면 낭독기에서는 숨긴다.
 */
export function FlyingSleigh({ scale = 3, className = '' }: FlyingSleighProps) {
  const reduce = useReducedMotion()

  const team = (
    <div className="flex w-max items-center">
      <PixelSprite sprite={SPRITES.sleigh} scale={scale} />
      {/* 고삐 */}
      <span className="-ml-px h-[3px] bg-gold-600" style={{ width: scale * 5 }} />
      <PixelSprite sprite={SPRITES.rudolph} scale={scale} fps={reduce ? 0 : 6} />
    </div>
  )

  if (reduce) {
    return (
      <div aria-hidden="true" className={`pointer-events-none flex justify-center ${className}`}>
        {team}
      </div>
    )
  }

  /*
   * 바깥은 화면 왼쪽 끝 → 오른쪽 끝(0 → 100vw), 안쪽은 자기 너비만큼(-100% → 0) 같이 움직인다.
   * 그래서 화면 크기와 상관없이 왼쪽 밖에서 들어와 오른쪽 밖으로 완전히 나간다.
   */
  const fly: Transition = { duration: 7.5, ease: 'linear', repeat: Infinity, repeatDelay: 1.5 }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden py-3 ${className}`}
      style={{ height: SPRITES.sleigh.h * scale + 24 }}
    >
      <motion.div className="w-max" initial={{ x: '0vw' }} animate={{ x: '100vw' }} transition={fly}>
        <motion.div
          initial={{ x: '-100%', y: 0 }}
          animate={{ x: '0%', y: [0, -8, 0, 6, 0] }}
          transition={{ x: fly, y: { duration: 2.4, ease: 'easeInOut', repeat: Infinity } }}
        >
          {team}
        </motion.div>
      </motion.div>
    </div>
  )
}
