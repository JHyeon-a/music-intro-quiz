import { useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useUi } from '../../store/ui'

const TONE = {
  info: 'bg-night-700 px-frame-soft',
  success: 'bg-pine-500 [--px-c:var(--color-pine-300)]',
  error: 'bg-berry-500 [--px-c:var(--color-berry-300)]',
} as const

type Hold = { hover: boolean; focus: boolean }

/**
 * 화면 아래 가운데에 잠깐 뜨는 알림.
 * 오류는 더 오래 보이고(store/ui.ts), 마우스를 올리거나 포커스가 있는 동안에는 닫히지 않는다. 누르면 바로 닫힌다.
 */
export function Toaster() {
  const toasts = useUi((s) => s.toasts)
  const dismiss = useUi((s) => s.dismissToast)
  const holds = useRef(new Map<number, Hold>())

  const hold = (id: number, key: keyof Hold, on: boolean) => {
    const prev = holds.current.get(id) ?? { hover: false, focus: false }
    const next = { ...prev, [key]: on }
    const ui = useUi.getState()
    if (next.hover || next.focus) {
      holds.current.set(id, next)
      ui.pauseToast(id)
    } else {
      holds.current.delete(id)
      ui.resumeToast(id)
    }
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-[80] flex flex-col items-center gap-3 px-4"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            type="button"
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            onClick={() => {
              holds.current.delete(t.id)
              dismiss(t.id)
            }}
            onPointerEnter={() => hold(t.id, 'hover', true)}
            onPointerLeave={() => hold(t.id, 'hover', false)}
            onFocus={() => hold(t.id, 'focus', true)}
            onBlur={() => hold(t.id, 'focus', false)}
            className={`px-frame pointer-events-auto max-w-md px-5 py-3 text-left text-sm font-semibold text-cream ${TONE[t.tone]}`}
          >
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
