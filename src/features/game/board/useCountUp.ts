import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'

/**
 * 숫자가 바뀌면 이전 값에서 새 값까지 촤라락 세어 올라가게 보여준다.
 * 처음 마운트될 때는 세지 않고 바로 보여주고, 움직임 줄이기 설정이면 항상 바로 바뀐다.
 */
export function useCountUp(value: number, duration = 700): number {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(value)
  const shownRef = useRef(value)

  useEffect(() => {
    const from = shownRef.current
    if (from === value) return
    const total = reduce ? 0 : duration
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = total <= 0 ? 1 : Math.min(1, (now - start) / total)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = t >= 1 ? value : Math.round(from + (value - from) * eased)
      shownRef.current = next
      setShown(next)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, reduce, duration])

  return reduce ? value : shown
}
