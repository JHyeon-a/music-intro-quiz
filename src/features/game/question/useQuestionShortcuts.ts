import { useEffect, useRef } from 'react'

export interface QuestionShortcutHandlers {
  /** 1..n 키 → clips[index] */
  clip(index: number): void
  /** Space */
  toggle(): void
  /** R */
  reveal(): void
  /** Esc */
  close(): void
}

/** 문제 창이 아닌 다른 모달(확인 창, 우승 화면 등)이 열려 있는지 */
export function isOtherDialogOpen(): boolean {
  return !!document.querySelector('[aria-modal="true"]:not([data-question-modal])')
}

const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image'])

/** 글자를 입력하는 칸에 포커스가 있으면 단축키를 쓰지 않는다 */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type)
  return false
}

/**
 * 키보드로 버튼에 와 있으면(포커스 링이 보이면) Space는 그 버튼을 누르는 원래 동작에 맡긴다.
 * 마우스로 누른 뒤라면 Space는 재생/정지로 쓴다.
 */
function wantsNativeSpace(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (!el.matches('button,a[href],summary,[role="button"],[role="checkbox"],[role="switch"],input[type="checkbox"],input[type="radio"],input[type="button"],input[type="submit"]')) {
    return false
  }
  try {
    return el.matches(':focus-visible')
  } catch {
    return true
  }
}

const isSpace = (e: KeyboardEvent) => e.code === 'Space' || e.key === ' '

/**
 * 문제가 열려 있는 동안의 키보드 단축키: 1..n 듣기, Space 재생/정지, R 정답 공개, Esc 닫기.
 * 입력칸에 글자를 치는 중이거나 다른 창이 떠 있으면 무시한다.
 */
export function useQuestionShortcuts(enabled: boolean, handlers: QuestionShortcutHandlers): void {
  const latest = useRef(handlers)
  useEffect(() => {
    latest.current = handlers
  })

  useEffect(() => {
    if (!enabled) return
    let swallowSpaceUp = false

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
      if (isTypingTarget(e.target) || isOtherDialogOpen()) return
      const h = latest.current

      if (e.key === 'Escape') {
        e.preventDefault()
        h.close()
        return
      }
      if (isSpace(e)) {
        if (wantsNativeSpace(document.activeElement)) return
        e.preventDefault()
        swallowSpaceUp = true
        if (!e.repeat) h.toggle()
        return
      }
      if (e.repeat) return
      if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        h.reveal()
        return
      }
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
      const n = m ? Number(m[1]) : /^[1-9]$/.test(e.key) ? Number(e.key) : 0
      if (n > 0) {
        e.preventDefault()
        h.clip(n - 1)
      }
    }
    // Space를 단축키로 썼으면 keyup에서 버튼이 눌리지 않게 막는다
    const onKeyUp = (e: KeyboardEvent) => {
      if (swallowSpaceUp && isSpace(e)) {
        e.preventDefault()
        swallowSpaceUp = false
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [enabled])
}
