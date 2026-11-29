import { useEffect, useState } from 'react'

/**
 * 마우스가 delay(ms) 동안 안 움직이면 true. TV 화면에서 커서를 숨길 때 쓴다.
 * enabled가 false면 항상 false.
 */
export function useIdleCursor(enabled: boolean, delay = 3000): boolean {
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let timer = 0
    const schedule = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), delay)
    }
    const wake = () => {
      setIdle(false)
      schedule()
    }
    schedule()
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('pointerdown', wake, { passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
    }
  }, [enabled, delay])

  return enabled && idle
}
