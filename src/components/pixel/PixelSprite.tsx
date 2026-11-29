import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useReducedMotion } from 'motion/react'

/**
 * 픽셀 그림 데이터.
 * frames: 프레임마다 h줄의 문자열, 각 줄은 w글자. '.'(또는 공백)은 투명.
 * 나머지 글자는 palette에서 색을 찾는다.
 *
 * 예)
 *   { w: 3, h: 2, palette: { R: '#c0485a' }, frames: [['.R.', 'RRR']] }
 */
export interface Sprite {
  w: number
  h: number
  palette: Record<string, string>
  frames: string[][]
}

export interface PixelSpriteProps {
  sprite: Sprite
  /** 한 픽셀을 몇 px로 그릴지 (기본 4) */
  scale?: number
  /** 여러 프레임을 초당 몇 장으로 돌릴지. 0이면 정지 (움직임 줄이기 설정이면 항상 정지). */
  fps?: number
  /** 특정 프레임 고정 (fps보다 우선) */
  frame?: number
  /** 팔레트 색 바꾸기 (예: 선물 포장색) */
  colors?: Record<string, string>
  /** 좌우 뒤집기 */
  flip?: boolean
  className?: string
  style?: CSSProperties
  /** 있으면 그림에 이름을 붙이고(role="img"), 없으면 장식으로 숨긴다 */
  title?: string
}

interface Run {
  x: number
  y: number
  w: number
  c: string
}

/** 같은 색이 가로로 이어지면 사각형 하나로 합쳐서 요소 수를 줄인다 */
function toRuns(rows: string[], w: number, h: number): Run[] {
  const runs: Run[] = []
  for (let y = 0; y < h; y++) {
    const row = (rows[y] ?? '').padEnd(w, '.').slice(0, w)
    let x = 0
    while (x < w) {
      const ch = row[x]
      if (ch === '.' || ch === ' ') {
        x++
        continue
      }
      let end = x + 1
      while (end < w && row[end] === ch) end++
      runs.push({ x, y, w: end - x, c: ch })
      x = end
    }
  }
  return runs
}

export function PixelSprite({
  sprite,
  scale = 4,
  fps = 0,
  frame,
  colors,
  flip = false,
  className,
  style,
  title,
}: PixelSpriteProps) {
  const reduce = useReducedMotion()
  const frameCount = Math.max(1, sprite.frames.length)
  const animate = frame == null && fps > 0 && frameCount > 1 && !reduce
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!animate) return
    const t = window.setInterval(() => setTick((n) => n + 1), 1000 / fps)
    return () => window.clearInterval(t)
  }, [animate, fps])

  const index = frame != null ? ((frame % frameCount) + frameCount) % frameCount : animate ? tick % frameCount : 0
  const runsByFrame = useMemo(
    () => sprite.frames.map((rows) => toRuns(rows, sprite.w, sprite.h)),
    [sprite],
  )
  const palette = colors ? { ...sprite.palette, ...colors } : sprite.palette
  const runs = runsByFrame[index] ?? []

  return (
    <svg
      width={sprite.w * scale}
      height={sprite.h * scale}
      viewBox={`0 0 ${sprite.w} ${sprite.h}`}
      shapeRendering="crispEdges"
      className={className ? `px-sprite ${className}` : 'px-sprite'}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <g transform={flip ? `translate(${sprite.w} 0) scale(-1 1)` : undefined}>
        {runs.map((r, i) => {
          const fill = palette[r.c]
          return fill ? <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={fill} /> : null
        })}
      </g>
    </svg>
  )
}
