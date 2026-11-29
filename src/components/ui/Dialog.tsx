import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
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
  /** 닫힐 때 원래 포커스가 있던 요소가 사라졌으면(예: 삭제한 줄의 버튼) 대신 포커스할 요소 */
  returnFocus?: () => HTMLElement | null | undefined
}

/** 열려 있는 창 (마지막이 맨 위). 창이 겹치면 맨 위 창만 Esc·Tab을 처리한다. */
const openStack: object[] = []

/**
 * 접근성 있는 모달: aria-modal, 제목 연결, Esc로 닫기, 열릴 때 첫 입력칸으로 포커스,
 * Tab이 창 밖으로 안 나가게, 닫히면 원래 포커스로 복귀.
 * onClose는 인라인 함수여도 된다 (부모가 다시 그려져도 포커스가 움직이지 않는다).
 * document.body에 띄우므로, 어느 화면의 어느 층(z-index) 안에서 열어도 맨 위에 보인다.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 560,
  dismissible = true,
  returnFocus,
}: DialogProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  // 최신 콜백·옵션 (아래 효과보다 먼저 선언 → 같은 커밋에서 먼저 실행). 효과는 open이 바뀔 때만 다시 돈다.
  const latest = useRef({ onClose, dismissible, returnFocus })
  useEffect(() => {
    latest.current = { onClose, dismissible, returnFocus }
  })

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const panel = panelRef.current
    const token = {}
    openStack.push(token)
    const isTop = () => openStack[openStack.length - 1] === token
    // tabindex=-1(로빙 탭 등)과 숨겨진 요소는 Tab 순서에서 뺀다
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'input:not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]),[href],[tabindex]',
        ) ?? [],
      ).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0)
    const t = window.setTimeout(() => {
      const list = focusables()
      // data-autofocus가 붙은 요소가 있으면 그쪽 (예: 되돌리기 어려운 선택지 대신 "계속 진행"에)
      const preferred = list.find((el) => el.hasAttribute('data-autofocus'))
      const firstInput = list.find((el) => el.matches('input,select,textarea'))
      ;(preferred ?? firstInput ?? list[0] ?? panel)?.focus()
    }, 30)
    const onKey = (e: KeyboardEvent) => {
      if (!isTop()) return
      if (e.key === 'Escape' && latest.current.dismissible) {
        e.stopPropagation()
        latest.current.onClose()
      } else if (e.key === 'Tab' && panel) {
        const list = focusables()
        if (!list.length) {
          e.preventDefault()
          panel.focus()
          return
        }
        const first = list[0]
        const last = list[list.length - 1]
        const active = document.activeElement
        // 창 자체(글자를 클릭하면 포커스됨)나 창 밖에 포커스가 있어도 창 안에서 돈다
        const outside = !active || !panel.contains(active)
        if (e.shiftKey && (active === first || active === panel || outside)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && (active === last || outside)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    // 포커스가 있던 버튼이 사라지면(삭제 등) 포커스가 창 밖(body)으로 빠지지 않게 창으로 옮긴다
    let focusInside = false
    const onFocusIn = (e: FocusEvent) => {
      focusInside = !!panel && e.target instanceof Node && panel.contains(e.target)
    }
    const observer = panel
      ? new MutationObserver(() => {
          const active = document.activeElement
          if (focusInside && isTop() && (!active || active === document.body)) panel.focus()
        })
      : null
    if (panel) observer?.observe(panel, { childList: true, subtree: true })
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('keydown', onKey, true)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('focusin', onFocusIn)
      observer?.disconnect()
      const i = openStack.indexOf(token)
      if (i >= 0) openStack.splice(i, 1)
      // 원래 자리로. 그 요소가 사라졌거나 비활성이면 returnFocus로.
      if (prev && prev.isConnected && !prev.matches(':disabled')) prev.focus()
      else latest.current.returnFocus?.()?.focus()
    }
  }, [open])

  return createPortal(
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
    </AnimatePresence>,
    document.body,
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
  /** 확인 뒤 원래 버튼이 사라지면 대신 포커스할 요소 (Dialog 참고) */
  returnFocus?: () => HTMLElement | null | undefined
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
  returnFocus,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      width={440}
      returnFocus={returnFocus}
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
