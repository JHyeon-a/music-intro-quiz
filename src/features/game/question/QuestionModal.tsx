import { useEffect, useId, useRef } from 'react'
import { focusBoard } from '../board/boardFocus'
import { useScoreVisibility } from '../useScoreVisibility'
import { QuestionControls } from './QuestionControls'
import { QuestionStage } from './QuestionStage'
import { isOtherDialogOpen } from './useQuestionShortcuts'
import { useQuestionView } from './useQuestionView'

const FOCUSABLE =
  'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])'

function focusablesIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert]'))
}

interface Point {
  x: number
  y: number
}

/** 창이 튀어나올 기준점: 방금 누른 곳(칸) → 포커스가 있던 칸의 가운데 → 없으면 null(가운데) */
function popOrigin(prev: HTMLElement | null, pointer: (Point & { t: number }) | null, panel: HTMLElement): Point | null {
  if (pointer && performance.now() - pointer.t < 1500) return pointer
  if (prev && !panel.contains(prev) && prev !== document.body) {
    const r = prev.getBoundingClientRect()
    if (r.width || r.height) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  return null
}

/**
 * 한 화면 모드 문제 창. 항상 마운트해 두고(플레이어 유지), 문제가 없으면 숨긴다.
 * 문제가 열리면 누른 칸에서 픽셀처럼 튀어나오고, 첫 재생 버튼으로 포커스를 옮긴다.
 * 닫히면 원래 포커스(누른 칸, 그 칸을 다 썼으면 다음 칸)로 돌려준다.
 */
export function QuestionModal() {
  const { open, view } = useQuestionView()
  // 점수를 숨기는 중이면 화면 낭독기 이름에도 점수를 넣지 않는다
  const showPoints = useScoreVisibility() === 'all'
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const lastPointer = useRef<(Point & { t: number }) | null>(null)

  // 어느 칸을 눌러서 열었는지 알기 위해 마지막 클릭 위치를 기억한다
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      lastPointer.current = { x: e.clientX, y: e.clientY, t: performance.now() }
    }
    window.addEventListener('pointerdown', onDown, true)
    return () => window.removeEventListener('pointerdown', onDown, true)
  }, [])

  // 열릴 때: 튀어나오는 애니메이션, 포커스 이동, 뒤 화면 스크롤 잠금. 닫힐 때: 되돌리기.
  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    if (!panel) return
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    let anim: Animation | null = null
    if (!reduce && typeof panel.animate === 'function') {
      const origin = popOrigin(prev, lastPointer.current, panel)
      const r = panel.getBoundingClientRect()
      panel.style.transformOrigin = origin ? `${origin.x - r.left}px ${origin.y - r.top}px` : '50% 50%'
      anim = panel.animate(
        [
          { transform: 'scale(0.18)', opacity: 0 },
          { transform: 'scale(1.03)', opacity: 1, offset: 0.7 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 320, easing: 'steps(7, end)' },
      )
    }

    const raf = window.requestAnimationFrame(() => {
      const first = panel.querySelector<HTMLElement>('[data-clip-index="0"]')
      ;(first ?? panel).focus({ preventScroll: true })
    })

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Tab이 창 밖으로 나가지 않게 (다른 확인 창이 떠 있으면 그 창에 맡긴다)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || isOtherDialogOpen()) return
      const list = focusablesIn(panel)
      if (!list.length) {
        e.preventDefault()
        panel.focus()
        return
      }
      const first = list[0]
      const last = list[list.length - 1]
      const active = document.activeElement
      if (!active || !panel.contains(active)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      } else if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      window.cancelAnimationFrame(raf)
      anim?.cancel()
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
      // 포커스가 이미 다른 창(우승 화면 등)으로 옮겨 갔으면 건드리지 않는다
      const active = document.activeElement
      const focusWasHere = !active || active === document.body || panel.contains(active)
      if (!focusWasHere) return
      // 누른 칸은 곡을 다 쓰면 disabled가 되어 포커스를 받지 못하므로 게임판의 다음 칸으로
      if (prev?.matches('[data-board-cell]')) focusBoard(prev)
      else if (prev && prev.isConnected && prev !== document.body && !prev.matches(':disabled')) {
        prev.focus({ preventScroll: true })
      } else focusBoard()
    }
  }, [open])

  const label = view ? (showPoints ? `${view.category} 문제, 지금 맞히면 ${view.points}점` : `${view.category} 문제`) : '문제'

  return (
    <div
      className={[
        'fixed inset-0 z-50 flex items-center justify-center bg-night-950/75 p-3 backdrop-blur-sm sm:p-6',
        open
          ? 'visible opacity-100 transition-opacity duration-150'
          : 'pointer-events-none invisible opacity-0 transition-[opacity,visibility] duration-200',
      ].join(' ')}
      aria-hidden={open ? undefined : true}
      inert={!open}
      // 바깥을 눌러도 포커스가 창 밖으로 빠지지 않게 (실수로 닫히지 않도록 바깥 클릭으로 닫지는 않는다)
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) e.preventDefault()
      }}
    >
      <div
        ref={panelRef}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        aria-labelledby={open ? titleId : undefined}
        data-question-modal=""
        tabIndex={-1}
        className="px-frame relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[980px] overflow-y-auto overscroll-contain bg-night-800 p-5 outline-none sm:max-h-[calc(100dvh-3rem)] sm:p-7"
      >
        <h2 id={titleId} className="sr-only-text">
          {label}
        </h2>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-8">
          <QuestionStage variant="single" />
          <QuestionControls variant="single" />
        </div>
      </div>
    </div>
  )
}
