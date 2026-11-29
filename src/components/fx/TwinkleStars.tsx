import { useMemo, type CSSProperties } from 'react'
import { useReducedMotion } from 'motion/react'
import { seeded, useFxKeyframes } from './shared'

export interface TwinkleStarsProps {
  /** 별 개수 (기본 22) */
  count?: number
  className?: string
}

interface Star {
  x: number
  y: number
  size: number
  color: string
  /** 십자 모양 큰 별 */
  cross: boolean
  opacity: number
  dur: number
  phase: number
}

const STAR_SEED = 0x57a2c0de

function makeStars(n: number): Star[] {
  const rnd = seeded(STAR_SEED)
  const stars: Star[] = []
  for (let i = 0; i < n; i++) {
    // 대부분 위쪽 60% 안에, 가끔 아래쪽에도
    const high = rnd() < 0.86
    const y = high ? 2 + rnd() * 56 : 58 + rnd() * 34
    const gold = rnd() < 0.5
    const cross = i % 9 === 4
    stars.push({
      x: 1.5 + rnd() * 97,
      y,
      size: cross ? 3 : rnd() < 0.78 ? 3 : 2,
      color: gold ? 'var(--color-gold-300)' : 'var(--color-cream)',
      cross,
      opacity: cross ? 0.85 : 0.35 + rnd() * 0.45,
      dur: 2.4 + rnd() * 3.2,
      phase: rnd(),
    })
  }
  return stars
}

/** 반짝이는 픽셀 별 (골드·크림 3px 네모). 부모가 position: relative여야 한다. 움직임 줄이기면 정지. */
export function TwinkleStars({ count = 22, className = '' }: TwinkleStarsProps) {
  useFxKeyframes()
  const reduce = useReducedMotion()
  const stars = useMemo(() => makeStars(Math.max(0, Math.round(count))), [count])

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {stars.map((s, i) => {
        const style = {
          left: `${s.x}%`,
          top: `${s.y}%`,
          width: s.size,
          height: s.size,
          backgroundColor: s.color,
          opacity: s.opacity,
          '--fx-o': s.opacity,
          animation: reduce ? undefined : `fx-twinkle ${s.dur.toFixed(2)}s steps(1, end) ${(-s.phase * s.dur).toFixed(2)}s infinite`,
        } as CSSProperties
        if (!s.cross) return <span key={i} className="absolute block" style={style} />
        // 십자 별: 가운데 3px + 위아래좌우 한 칸씩 (팔은 반투명)
        const arm = { backgroundColor: s.color, opacity: 0.45 } as const
        return (
          <span key={i} className="absolute block" style={style}>
            <span className="absolute left-0 top-0 block h-[3px] w-[3px] -translate-y-full" style={arm} />
            <span className="absolute left-0 top-0 block h-[3px] w-[3px] translate-y-full" style={arm} />
            <span className="absolute left-0 top-0 block h-[3px] w-[3px] -translate-x-full" style={arm} />
            <span className="absolute left-0 top-0 block h-[3px] w-[3px] translate-x-full" style={arm} />
          </span>
        )
      })}
    </div>
  )
}
