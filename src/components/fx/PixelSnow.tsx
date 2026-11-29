import { useMemo, useRef, type CSSProperties } from 'react'
import { useReducedMotion } from 'motion/react'
import { clamp, seeded, useElementSize, useFxKeyframes, useViewportHeight } from './shared'

export interface PixelSnowProps {
  /**
   * 눈송이 개수 (기본 40, 화면 한 장 높이 기준). 너비 960px 이상에서 이만큼 내리고,
   * 좁은 화면에서는 밀도가 비슷하도록 최대 절반까지 줄인다. 화면보다 긴 영역은 같은 밀도로 이어 붙인다.
   */
  count?: number
  /**
   * true면 부모 대신 화면(뷰포트)에 고정된 층으로 깐다 → 페이지가 아무리 길어도 눈은 화면 한 장 분량뿐.
   * 고정 층은 부모의 overflow로 잘리지 않으므로 화면 전체를 덮는 배경(NightSky 등)에서만 쓴다.
   */
  fixed?: boolean
  className?: string
}

interface Flake {
  /** 가로 위치 % */
  x: number
  /** 정지 화면일 때 세로 위치 % */
  y: number
  size: number
  opacity: number
  /** 초당 떨어지는 px */
  speed: number
  /** 한 바퀴 중 시작 지점 (0~1) */
  phase: number
  /** 떨어지는 동안 옆으로 밀리는 거리 px */
  drift: number
  sway: number
  swayDur: number
  swayPhase: number
}

const SNOW_SEED = 0x5e0f1a4e

/** 같은 시드로 순서대로 만들므로 n이 늘어도 앞쪽 눈송이는 그대로다. */
function makeFlakes(n: number, seed: number): Flake[] {
  const rnd = seeded(seed)
  const flakes: Flake[] = []
  for (let i = 0; i < n; i++) {
    const r = rnd()
    // 작은 눈은 멀리(흐리고 느리게), 큰 눈은 가까이(진하고 빠르게) → 은은한 깊이감
    const size = r < 0.46 ? 2 : r < 0.82 ? 3 : 4
    const depth = (size - 2) / 2
    flakes.push({
      x: rnd() * 100,
      y: rnd() * 100,
      size,
      opacity: 0.22 + depth * 0.3 + rnd() * 0.16,
      speed: 20 + depth * 22 + rnd() * 12,
      phase: rnd(),
      drift: -8 + rnd() * 28,
      sway: 3 + rnd() * 7,
      swayDur: 3 + rnd() * 3.5,
      swayPhase: rnd(),
    })
  }
  return flakes
}

/**
 * 네모난 픽셀 눈이 내리는 배경. 부모가 position: relative여야 한다(fixed면 화면 기준). 움직임 줄이기면 정지.
 * 눈은 "화면 한 장 높이"의 띠 안에서 떨어지고, 영역이 더 길면 띠를 이어 붙인다.
 * → 목록이 늘어 페이지 높이가 바뀌어도 이미 내리던 눈이 튀지 않는다.
 * 길게 스크롤되는 화면 배경에는 fixed를 써서 띠가 늘지 않게 한다(눈송이·애니메이션 수 고정).
 */
export function PixelSnow({ count = 40, fixed = false, className = '' }: PixelSnowProps) {
  useFxKeyframes()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useElementSize(ref, 20)
  const vh = useViewportHeight(20)
  const band = clamp(h, 160, Math.max(160, vh))
  const bands = Math.max(1, Math.ceil(h / band))
  const max = Math.max(0, Math.round(count))
  const perBand = Math.round(max * clamp(w / 960, 0.5, 1))
  const layers = useMemo(
    () => Array.from({ length: bands }, (_, k) => makeFlakes(max, SNOW_SEED + k * 0x9e3779b1)),
    [bands, max],
  )

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none ${fixed ? 'fixed' : 'absolute'} inset-0 overflow-hidden ${className}`}
    >
      {layers.map((flakes, k) => (
        <div key={k} className="absolute inset-x-0" style={{ top: k * band, height: band }}>
          {flakes.slice(0, perBand).map((f, i) => {
            const dot: CSSProperties = {
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              backgroundColor: 'var(--color-cream)',
            }
            if (reduce) {
              return <span key={i} className="absolute block" style={{ ...dot, left: `${f.x}%`, top: `${f.y}%` }} />
            }
            // 세로 낙하는 바깥(높이 = 띠 높이라 translateY 100%가 띠 바닥), 좌우 흔들림은 안쪽
            const dur = (band + 16) / f.speed
            const fall = {
              left: `${f.x}%`,
              width: f.size,
              animation: `fx-snow-fall ${dur.toFixed(2)}s linear ${(-f.phase * dur).toFixed(2)}s infinite`,
              '--fx-drift': `${f.drift.toFixed(1)}px`,
            } as CSSProperties
            const sway = {
              ...dot,
              animation: `fx-snow-sway ${f.swayDur.toFixed(2)}s ease-in-out ${(-f.swayPhase * f.swayDur * 2).toFixed(2)}s infinite alternate`,
              '--fx-sway': `${f.sway.toFixed(1)}px`,
            } as CSSProperties
            return (
              <span key={i} className="absolute top-0 block h-full" style={fall}>
                <span className="block" style={sway} />
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}
