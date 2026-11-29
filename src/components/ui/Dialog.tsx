import { useEffect, useId, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  /** 제목 아래 설명 */
  description?: string
  children?: ReactNode
  /** 아래쪽 버튼 줄 */
  footer?: ReactNode
  /** 최대 너비 (기본 560px) */
  width?: number
  /** 바깥 클릭·Esc로 닫기 (기본 true) */
  dismissible?: boolean
}

/**
 * 접근성 있는 모달: aria-modal, 제목 연결, Esc로 닫기, 열릴 때 첫 입력칸으로 포커스,
 * Tab이 창 밖으로 안 나가게, 닫히면 원래 포커스로 복귀.
 */
export function Dialog({ open, onClose, title, description, children, footer, width = 560, dismissible = true }: DialogProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    // tabindex=-1(로빙 탭 등)과 숨겨진 요소는 Tab 순서에서 뺀다
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'input:not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]),[href],[tabindex]',
        ) ?? [],
      ).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0)
    const t = window.setTimeout(() => {
      const list = focusables()
      const firstInput = list.find((el) => el.matches('input,select,textarea'))
      ;(firstInput ?? list[0] ?? panel)?.focus()
    }, 30)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'Tab') {
        const list = focusables()
        if (!list.length) return
        const first = list[0]
        const last = list[list.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey, true)
      prev?.focus?.()
    }
  }, [open, onClose, dismissible])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-night-950/75 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.15 }}
          onMouseDown={(e) => {
            if (dismissible && e.target === e.currentTarget) onClose()
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            className="px-frame relative max-h-[calc(100dvh-2rem)] w-full overflow-y-auto bg-night-800 p-6 outline-none sm:p-7"
            style={{ maxWidth: width }}
            initial={reduce ? false : { y: 16, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={reduce ? undefined : { y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          >
            <h2 id={titleId} className="font-pixel pixel-crisp text-2xl leading-tight text-cream">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-2 text-sm text-mist-300">
                {description}
              </p>
            )}
            {children && <div className="mt-5">{children}</div>}
            {footer && <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  /** 삭제처럼 되돌리기 어려운 동작이면 버건디 버튼 */
  danger?: boolean
}

/** 확인/취소 두 버튼짜리 창 (window.confirm 대신) */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = '확인',
  cancelLabel = '취소',
  danger = false,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      width={440}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-frame px-frame-soft min-h-11 bg-night-700 px-5 font-pixel pixel-crisp text-cream hover:bg-night-600"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className={`px-frame min-h-11 px-5 font-pixel pixel-crisp ${
              danger
                ? 'bg-berry-500 text-cream [--px-c:var(--color-berry-500)] hover:bg-berry-300'
                : 'bg-gold-400 text-night-900 [--px-c:var(--color-gold-400)] hover:bg-gold-300'
            }`}
          >
            {confirmLabel}
          </button>
        </>
      }
    />
  )
}
