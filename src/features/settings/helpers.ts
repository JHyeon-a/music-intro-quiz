import { useCallback, useState } from 'react'

/** 공백 정리 (스토어의 clean과 같은 규칙) */
export const tidy = (value: string) => value.replace(/\s+/g, ' ').trim()

/** 빈 칸이면 null, 숫자가 아니면 null */
export function toNumber(value: string): number | null {
  const t = value.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export const formatNumber = (n: number) => n.toLocaleString('ko-KR')

/**
 * 목록에서 항목을 지운 뒤 포커스가 사라지지 않게,
 * 같은 자리(없으면 바로 위)의 버튼으로 옮기고 그것도 없으면 fallback으로 보낸다.
 */
export function focusAfterRemoval(
  container: HTMLElement | null,
  selector: string,
  index: number,
  fallback?: () => HTMLElement | null | undefined,
) {
  window.setTimeout(() => {
    const list = container ? Array.from(container.querySelectorAll<HTMLElement>(selector)) : []
    const usable = (el: HTMLElement | undefined) => !!el && el.getAttribute('aria-disabled') !== 'true'
    const same = list[Math.min(index, list.length - 1)]
    const el = usable(same) ? same : (list.find(usable) ?? fallback?.())
    el?.focus()
  }, 0)
}

/** 화면 낭독기에만 읽어 줄 짧은 알림 (같은 문장도 다시 읽히게 끝에 공백을 번갈아 붙인다) */
export function useAnnouncer(): [string, (message: string) => void] {
  const [message, setMessage] = useState('')
  const announce = useCallback((next: string) => {
    setMessage((prev) => (prev === next ? `${next} ` : next))
  }, [])
  return [message, announce]
}
