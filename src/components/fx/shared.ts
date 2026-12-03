import { useInsertionEffect, useLayoutEffect, useState, type RefObject } from 'react'

/**
 * 효과 공용 도구: 시드 난수, 요소 크기 측정, 키프레임 주입.
 * (컴포넌트가 아닌 모듈 — fast refresh 규칙 때문에 컴포넌트 파일과 분리)
 */

/** 시드 고정 난수 (mulberry32). 같은 시드면 항상 같은 배치 → 다시 그려도 눈송이가 튀지 않는다. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** 캔버스에 쓰는 색 (CSS 변수를 못 쓰므로 index.css 토큰과 같은 hex 값) */
export const FX_COLORS = {
  night950: '#0d0a1e',
  cream: '#fbefda',
  gold300: '#f9da7f',
  gold400: '#e9b754',
  gold600: '#c68c39',
  berry300: '#c84f63',
  pine300: '#5f9a69',
} as const

export interface Size {
  w: number
  h: number
}

function viewportSize(): Size {
  if (typeof window === 'undefined') return { w: 1280, h: 800 }
  return { w: window.innerWidth, h: window.innerHeight }
}

/**
 * 요소의 레이아웃 크기(px). 처음엔 창 크기로 시작해 첫 그림부터 얼추 맞게 한다.
 * quantum 단위로 반올림해서 자잘한 크기 변화로 다시 그리지 않게 한다.
 */
export function useElementSize(ref: RefObject<HTMLElement | null>, quantum = 1): Size {
  const [size, setSize] = useState<Size>(viewportSize)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const q = Math.max(1, quantum)
    const update = () => {
      const w = Math.max(q, Math.round(el.clientWidth / q) * q)
      const h = Math.max(q, Math.round(el.clientHeight / q) * q)
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, quantum])
  return size
}

/** 창 높이(px, quantum 단위로 반올림). 창 크기가 바뀔 때만 다시 그린다. */
export function useViewportHeight(quantum = 1): number {
  const q = Math.max(1, quantum)
  const [vh, setVh] = useState(() => readViewportHeight(q))
  useLayoutEffect(() => {
    const update = () => setVh(readViewportHeight(q))
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [q])
  return vh
}

function readViewportHeight(q: number): number {
  if (typeof window === 'undefined') return 800
  return Math.max(q, Math.round(window.innerHeight / q) * q)
}

const STYLE_ID = 'fx-keyframes'

/* 눈·별·전구 키프레임. var()는 각 요소의 사용자 정의 속성 값으로 풀린다. */
const FX_CSS = `
@keyframes fx-snow-fall {
  0% { transform: translate3d(0, -8px, 0); opacity: 0; }
  5% { opacity: 1; }
  92% { opacity: 1; }
  100% { transform: translate3d(var(--fx-drift, 0px), 100%, 0); opacity: 0; }
}
@keyframes fx-snow-sway {
  from { transform: translate3d(calc(var(--fx-sway, 6px) * -1), 0, 0); }
  to { transform: translate3d(var(--fx-sway, 6px), 0, 0); }
}
@keyframes fx-twinkle {
  0%, 100% { opacity: var(--fx-o, 1); }
  30% { opacity: calc(var(--fx-o, 1) * 0.25); }
  42% { opacity: calc(var(--fx-o, 1) * 0.6); }
  56% { opacity: var(--fx-o, 1); }
}
@keyframes fx-bulb {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}
`

/** 효과용 키프레임을 <head>에 한 번만 넣는다 (그리기 전에 들어가도록 insertion effect 사용). */
export function useFxKeyframes(): void {
  useInsertionEffect(() => {
    if (typeof document === 'undefined') return
    let el = document.getElementById(STYLE_ID)
    if (!el) {
      el = document.createElement('style')
      el.id = STYLE_ID
      document.head.appendChild(el)
    }
    if (el.textContent !== FX_CSS) el.textContent = FX_CSS
  }, [])
}

/**
 * 캔버스 버퍼를 보이는 크기(CSS px) × DPR로 맞춘다. 같은 크기면 건드리지 않는다(지우지 않음).
 * 캔버스의 실제 표시 크기(스크롤바 제외)를 쓰므로 화면 전체 고정 캔버스에도, 부모를 채우는 캔버스에도 맞는다.
 */
export function fitCanvasToViewport(canvas: HTMLCanvasElement): { w: number; h: number; dpr: number } {
  const dpr = clamp(window.devicePixelRatio || 1, 1, 3)
  const w = canvas.clientWidth || window.innerWidth
  const h = canvas.clientHeight || window.innerHeight
  const bw = Math.max(1, Math.round(w * dpr))
  const bh = Math.max(1, Math.round(h * dpr))
  if (canvas.width !== bw) canvas.width = bw
  if (canvas.height !== bh) canvas.height = bh
  return { w, h, dpr }
}
