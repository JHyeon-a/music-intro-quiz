import { AnimatePresence, motion } from 'motion/react'
import { useUi } from '../../store/ui'

const TONE = {
  info: 'bg-night-700 px-frame-soft',
  success: 'bg-pine-500 [--px-c:var(--color-pine-300)]',
  error: 'bg-berry-500 [--px-c:var(--color-berry-300)]',
} as const

/** 화면 아래 가운데에 잠깐 뜨는 알림 */
export function Toaster() {
  const toasts = useUi((s) => s.toasts)
  const dismiss = useUi((s) => s.dismissToast)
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
            onClick={() => dismiss(t.id)}
            className={`px-frame pointer-events-auto max-w-md px-5 py-3 text-left text-sm font-semibold text-cream ${TONE[t.tone]}`}
          >
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
