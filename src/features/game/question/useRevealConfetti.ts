import { useEffect, useRef, type RefObject } from 'react'
import { useReducedMotion } from 'motion/react'
import { burstConfetti } from '../../../components/fx'
import type { QuestionView } from './useQuestionView'

/** 문제마다(seq) 정답이 공개되는 순간 한 번만 꽃가루를 터뜨린다 (화면 효과라 관객 창에서도 괜찮다) */
export function useRevealConfetti(
  open: boolean,
  view: QuestionView | null,
  boxRef: RefObject<HTMLDivElement | null>,
  audience: boolean,
) {
  const reduce = useReducedMotion()
  const seq = view?.q.seq ?? -1
  const revealed = !!view?.q.revealed
  // 처음 그릴 때 이미 공개된 문제(새로고침 등)는 다시 터뜨리지 않는다
  const firedFor = useRef(revealed ? seq : -1)

  useEffect(() => {
    if (!open || !revealed || firedFor.current === seq) return
    if (reduce) {
      firedFor.current = seq
      return
    }
    const t = window.setTimeout(() => {
      firedFor.current = seq
      const r = boxRef.current?.getBoundingClientRect()
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      burstConfetti({
        x: r ? (r.left + r.width / 2) / w : 0.5,
        y: r ? (r.top + r.height * 0.42) / h : 0.4,
        power: audience ? 1.5 : 1,
      })
    }, 380)
    return () => window.clearTimeout(t)
  }, [open, revealed, seq, reduce, audience, boxRef])
}
