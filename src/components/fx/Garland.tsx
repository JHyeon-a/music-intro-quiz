import { useRef, type CSSProperties } from 'react'
import { useReducedMotion } from 'motion/react'
import { useElementSize, useFxKeyframes } from './shared'

export interface GarlandProps {
  /** 전구 개수 (기본 36). 좁은 화면에서는 간격이 34px 안팎이 되도록 줄인다. */
  count?: number
  className?: string
}

const BULB_COLORS = [
  'var(--color-gold-400)',
  'var(--color-berry-300)',
  'var(--color-pine-300)',
  'var(--color-cream)',
] as const

/** 전선 위쪽 여백 / 한 늘어짐(swag)에 들어가는 전구 수 / 가장 많이 처지는 깊이(px) */
const WIRE_TOP = 4
const SWAG = 6
const SAG = 8
const BLINK = 1.6

/* 픽셀 모서리를 깎은 전구(6×9)와 은은한 빛무리 모양 */
const BULB_CLIP =
  'polygon(1px 0, 5px 0, 5px 1px, 6px 1px, 6px 7px, 5px 7px, 5px 8px, 4px 8px, 4px 9px, 2px 9px, 2px 8px, 1px 8px, 1px 7px, 0 7px, 0 1px, 1px 1px)'
const HALO_CLIP =
  'polygon(3px 0, calc(100% - 3px) 0, calc(100% - 3px) 3px, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 3px calc(100% - 3px), 0 calc(100% - 3px), 0 3px, 3px 3px)'

/** 한 늘어짐 안에서의 처짐(px, 2px 격자) → 2·6·8·8·6·2 같은 계단식 곡선 */
function sagAt(i: number): number {
  const p = ((i % SWAG) + 0.5) / SWAG
  return Math.round((Math.sin(Math.PI * p) * SAG) / 2) * 2
}

/** 화면 위쪽에 걸리는 크리스마스 전구 줄 (번갈아 깜빡임). 부모가 position: relative여야 한다. */
export function Garland({ count = 36, className = '' }: GarlandProps) {
  useFxKeyframes()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { w } = useElementSize(ref, 10)
  const n = Math.max(1, Math.min(Math.round(count), Math.max(8, Math.round(w / 34))))
  const slot = 100 / n

  const slots = Array.from({ length: n }, (_, i) => {
    const y = WIRE_TOP + sagAt(i)
    const next = i < n - 1 ? WIRE_TOP + sagAt(i + 1) : y
    return { i, y, next }
  })

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 h-7 overflow-hidden ${className}`}
    >
      {slots.map(({ i, y, next }) => {
        const color = BULB_COLORS[i % BULB_COLORS.length]
        const blink: CSSProperties | undefined = reduce
          ? undefined
          : { animation: `fx-bulb ${BLINK}s steps(1, end) ${i % 2 === 0 ? 0 : -BLINK / 2}s infinite` }
        return (
          <div key={i} className="absolute top-0 h-full" style={{ left: `${i * slot}%`, width: `${slot}%` }}>
            {/* 걸이 핀 (늘어짐이 시작하는 곳) */}
            {i % SWAG === 0 && (
              <span className="absolute left-0 top-0 block w-[2px] bg-pine-500" style={{ height: y + 2 }} />
            )}
            {/* 전선: 칸마다 수평선, 다음 칸과 높이가 다르면 오른쪽 끝에 세로 계단 */}
            <span className="absolute inset-x-0 block h-[2px] bg-pine-500" style={{ top: y }} />
            {next !== y && (
              <span
                className="absolute -right-px block w-[2px] bg-pine-500"
                style={{ top: Math.min(y, next), height: Math.abs(next - y) + 2 }}
              />
            )}
            {/* 소켓 + 전구 */}
            <span className="absolute left-1/2 block" style={{ top: y + 2 }}>
              <span className="absolute -left-[2px] top-0 block h-[2px] w-[4px] bg-gold-600" />
              <span className="absolute -left-[3px] top-[2px] block h-[9px] w-[6px]" style={blink}>
                <span
                  className="absolute -left-[4px] -top-[3px] block h-[15px] w-[14px] opacity-[0.11]"
                  style={{ backgroundColor: color, clipPath: HALO_CLIP }}
                />
                <span className="absolute inset-0 block" style={{ backgroundColor: color, clipPath: BULB_CLIP }} />
                {i % BULB_COLORS.length !== 3 && (
                  <span className="absolute left-[1px] top-[2px] block h-[3px] w-[1px] bg-cream/60" />
                )}
              </span>
            </span>
          </div>
        )
      })}
    </div>
  )
}
