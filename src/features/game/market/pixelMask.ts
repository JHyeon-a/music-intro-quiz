import { fontReady, useFontVersion } from './textWidth'

/**
 * 픽셀 글꼴 글자를 시안 렌더러와 똑같이 비트맵으로 그린다.
 * 글꼴을 8배 크기로 그린 뒤 칸마다 가운데를 읽어 정확한 픽셀 모양을 얻고(big이면 Scale2x로 2배),
 * 잉크 상자 기준으로 놓으므로 위치가 늘 정수 픽셀이다.
 */

export interface PixelMask {
  /** 잉크 너비·높이 (무대 px) */
  w: number
  h: number
  /** 한 줄에 w칸씩, 1이면 칠함 */
  bits: Uint8Array
}

const K = 8
const cache = new Map<string, PixelMask>()
let canvas: HTMLCanvasElement | null = null

function parseFont(font: string): { lead: string; size: number; family: string } | null {
  const m = /^(?:(\d+)\s+)?(\d+)px\s+(.+)$/.exec(font)
  if (!m) return null
  return { lead: m[1] ? `${m[1]} ` : '', size: Number(m[2]), family: m[3] }
}

function rasterize(text: string, font: string): PixelMask | null {
  const f = parseFont(font)
  if (!f) return null
  canvas ??= document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const big = `${f.lead}${f.size * K}px ${f.family}`
  ctx.font = big
  const chars = [...text]
  // 글자마다 전진 폭을 정수로 반올림 (시안 렌더러와 같은 방식)
  const adv = chars.map((ch) => Math.round(ctx.measureText(ch).width / K) * K)
  const width = adv.reduce((a, b) => a + b, 0) + 4 * K
  canvas.width = Math.max(K, width)
  canvas.height = f.size * K * 3
  ctx.font = big
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  const base = f.size * K * 2
  let x = 2 * K
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, base)
    x += adv[i]
  })
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const cw = Math.floor(canvas.width / K)
  const chh = Math.floor(canvas.height / K)
  const on = (cx: number, cy: number) => img[((cy * K + K / 2) * canvas!.width + cx * K + K / 2) * 4 + 3] > 127
  let minx = Infinity
  let miny = Infinity
  let maxx = -1
  let maxy = -1
  for (let y = 0; y < chh; y++)
    for (let xx = 0; xx < cw; xx++)
      if (on(xx, y)) {
        minx = Math.min(minx, xx)
        miny = Math.min(miny, y)
        maxx = Math.max(maxx, xx)
        maxy = Math.max(maxy, y)
      }
  if (maxx < 0) return { w: 0, h: 0, bits: new Uint8Array(0) }
  const w = maxx - minx + 1
  const h = maxy - miny + 1
  const bits = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) bits[y * w + xx] = on(minx + xx, miny + y) ? 1 : 0
  return { w, h, bits }
}

/** Scale2x: 2배로 키우면서 대각선을 매끄럽게 */
function scale2x(m: PixelMask): PixelMask {
  const { w, h, bits } = m
  const g = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : bits[y * w + x])
  const W = w * 2
  const out = new Uint8Array(W * h * 2)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const P = g(x, y)
      const A = g(x, y - 1)
      const B = g(x + 1, y)
      const C = g(x - 1, y)
      const D = g(x, y + 1)
      out[y * 2 * W + x * 2] = C === A && C !== D && A !== B ? A : P
      out[y * 2 * W + x * 2 + 1] = A === B && A !== C && B !== D ? B : P
      out[(y * 2 + 1) * W + x * 2] = D === C && D !== B && C !== A ? C : P
      out[(y * 2 + 1) * W + x * 2 + 1] = B === D && B !== A && D !== C ? D : P
    }
  return { w: W, h: h * 2, bits: out }
}

/**
 * 글자 비트맵 (글꼴이 아직 안 왔으면 null). 부르는 컴포넌트는 useFontVersion()을 구독해야
 * 글꼴이 도착했을 때 다시 그려진다 (하나만 필요하면 usePixelMask).
 */
export function pixelMask(text: string, font: string, big = false): PixelMask | null {
  if (!fontReady(font)) return null
  const key = `${font}|${big ? 2 : 1}|${text}`
  let m = cache.get(key)
  if (!m) {
    const base = rasterize(text, font)
    if (!base) return null
    m = big ? scale2x(base) : base
    cache.set(key, m)
  }
  return m
}

export function usePixelMask(text: string, font: string, big = false): PixelMask | null {
  useFontVersion()
  return pixelMask(text, font, big)
}
