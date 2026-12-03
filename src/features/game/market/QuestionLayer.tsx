import { motion, useReducedMotion } from 'motion/react'
import { ART } from './assets'
import { MarketQuestion } from './MarketQuestion'
import { MarketStage } from './MarketStage'

/**
 * 문제 화면 층 (시안 Question-A 무대). 플레이어(PlayerSlot)가 이 안에 있으므로 절대 언마운트하지 않고
 * 문제가 없을 때는 투명하게 + visibility hidden으로 숨긴다.
 * className: 덮을 자리 (게임 화면 창은 화면 전체, 한 화면 모드는 진행 매대 위 무대 자리)
 */
export function QuestionLayer({ open, className }: { open: boolean; className: string }) {
  const reduce = useReducedMotion()
  const duration = reduce ? 0 : 0.35
  return (
    <motion.div
      className={`z-30 flex flex-col ${className} ${open ? '' : 'pointer-events-none'}`}
      initial={false}
      animate={open ? { opacity: 1, visibility: 'visible' } : { opacity: 0, transitionEnd: { visibility: 'hidden' } }}
      transition={{ duration, ease: 'easeOut' }}
      aria-hidden={!open}
      inert={!open}
    >
      <motion.div
        className="relative flex min-h-0 w-full flex-1 flex-col"
        initial={false}
        animate={{ scale: open || reduce ? 1 : 0.96 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26 }}
      >
        <MarketStage className="min-h-0 flex-1" backdrop={ART.questionBg}>
          <MarketQuestion />
        </MarketStage>
      </motion.div>
    </motion.div>
  )
}
