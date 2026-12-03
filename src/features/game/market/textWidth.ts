import { useSyncExternalStore } from 'react'

/**
 * 픽셀 글꼴 글자 크기를 재서 정렬을 정수 픽셀로 맞추는 도구.
 * CSS 가운데 정렬은 0.5px에 걸리면 무대를 3배로 키웠을 때 글자 가장자리가 번진다.
 */
export const FONT_B12 = '700 12px Galmuri11'
export const FONT_R10 = '400 10px Galmuri9'

/**
 * 갈무리 글자는 대개 오른쪽에 한 칸 여백이 붙어 있다 (잉크 폭 ≈ 전진 폭 - 1).
 * 숫자 폭이 소수(6.96px)라 시안과 1px 어긋나는 글자열도 있지만, 위치는 늘 정수 픽셀이라 번지지 않는다.
 */
export const RIGHT_BEARING = 1

/** 12px 굵은 글자 상자(줄 높이 12px)에서 한글 잉크는 상자 위 1px 아래에서 시작 */
const HANGUL_TOP = 1
const SAMPLE = '가A1'

let ctx: CanvasRenderingContext2D | null = null
const wCache = new Map<string, number>()
const vCache = new Map<string, { top: number; h: number }>()

// 글꼴이 아직 안 왔으면 불러 놓고, 도착하면 잰 값을 버리고 다시 그리게 한다
let version = 0
const listeners = new Set<() => void>()
const pending = new Set<string>()
function bump() {
  wCache.clear()
  vCache.clear()
  version++
  listeners.forEach((l) => l())
}
function ready(font: string): boolean {
  if (document.fonts.check(font, SAMPLE)) return true
  if (!pending.has(font)) {
    pending.add(font)
    document.fonts.load(font, SAMPLE).then(
      () => {
        pending.delete(font)
        bump()
      },
      () => pending.delete(font),
    )
  }
  return false
}
/** 글꼴이 준비됐는지 (아직이면 불러 두고, 도착하면 useFontVersion 구독자가 다시 그려진다) */
export function fontReady(font: string): boolean {
  return ready(font)
}

function measure(text: string, font: string): TextMetrics | null {
  ctx ??= document.createElement('canvas').getContext('2d')
  if (!ctx) return null
  ctx.font = font
  return ctx.measureText(text)
}

/** 글자 전진 폭 (CSS px, 정수로 반올림) */
export function textAdvance(text: string, font: string): number {
  const key = `${font}|${text}`
  const hit = wCache.get(key)
  if (hit != null) return hit
  const loaded = ready(font)
  const w = Math.round(measure(text, font)?.width ?? text.length * 12)
  if (loaded) wCache.set(key, w)
  return w
}

/** 잉크 폭(오른쪽 여백 뺀 폭) */
export function inkWidth(text: string, font: string): number {
  return Math.max(0, textAdvance(text, font) - RIGHT_BEARING)
}

/**
 * 12px 굵은 글자의 잉크 세로 범위: 상자 위에서 잉크 시작까지(top)와 잉크 높이(h).
 * 한글은 { top: 1, h: 11 }, "OST"처럼 영문 대문자만 있으면 { top: 2, h: 9 }.
 */
export function inkRowsB12(text: string): { top: number; h: number } {
  const hit = vCache.get(text)
  if (hit) return hit
  const fallback = { top: 1, h: 11 }
  if (!ready(FONT_B12)) return fallback
  const m = measure(text, FONT_B12)
  const ref = measure('가', FONT_B12)
  if (!m || !ref) return fallback
  // 캔버스의 위쪽 값은 환경마다 1px씩 다르게 나와서, 같은 곳에서 잰 한글 "가"와의 차이만 쓴다
  const h = Math.round(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)
  const top = HANGUL_TOP + Math.round(ref.actualBoundingBoxAscent - m.actualBoundingBoxAscent)
  const res = h > 0 ? { top, h } : fallback
  vCache.set(text, res)
  return res
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}
const getVersion = () => version

/** 글꼴이 도착할 때마다 바뀌는 값 (크기를 재는 컴포넌트가 다시 그려지게) */
export function useFontVersion(): number {
  return useSyncExternalStore(subscribe, getVersion, getVersion)
}
