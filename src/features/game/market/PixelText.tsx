import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import type { PixelMask } from './pixelMask'

export interface MaskCanvasProps {
  mask: PixelMask
  fill: string
  /** 아래로 1px 그림자 */
  shadow?: string
  /** 상하좌우 1px 테두리 (밝은 바닥 위 글자) */
  outline?: string
  /** 잉크 왼쪽 위 (무대 px) */
  x: number
  y: number
  className?: string
  style?: CSSProperties
}

/** 비트맵을 무대 위 (x, y)에 1px = 1칸으로 그린다 (화면 낭독기용 글자는 부르는 쪽에서) */
export function MaskCanvas({ mask, fill, shadow, outline, x, y, className = '', style }: MaskCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pad = outline ? 1 : 0
  const w = mask.w + pad * 2
  const h = mask.h + pad * 2 + (shadow ? 1 : 0)
  useLayoutEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    ctx.clearRect(0, 0, c.width, c.height)
    const { bits } = mask
    const mw = mask.w
    const paint = (color: string, dx: number, dy: number) => {
      ctx.fillStyle = color
      for (let j = 0; j < mask.h; j++)
        for (let i = 0; i < mw; i++) if (bits[j * mw + i]) ctx.fillRect(i + pad + dx, j + pad + dy, 1, 1)
    }
    if (outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) paint(outline, dx, dy)
    if (shadow) paint(shadow, 0, 1)
    paint(fill, 0, 0)
  }, [mask, fill, shadow, outline, pad])
  if (mask.w === 0) return null
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      width={w}
      height={h}
      className={`mk-abs mk-px ${className}`}
      style={{ left: x - pad, top: y - pad, width: w, height: h, ...style }}
    />
  )
}
