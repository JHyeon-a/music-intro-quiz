/**
 * 시작 화면·메뉴가 같이 쓰는 배경 소품: 눈 덮인 땅, 픽셀 마을 스카이라인, 큰 제목 그림자.
 * 전부 장식이라 화면 낭독기에서는 숨긴다.
 */
import { PixelSprite, SPRITES } from '../../components/pixel'

/**
 * 큰 제목의 계단식 그림자 (크림 글자 → 골드 → 버건디).
 * 쓰는 곳에서 한 칸 크기 --sh 를 정한다. 예) className="[--sh:3px] sm:[--sh:5px]"
 */
export const TITLE_SHADOW =
  'var(--sh) var(--sh) 0 var(--color-gold-600), calc(var(--sh) * 2) calc(var(--sh) * 2) 0 var(--color-berry-700)'

/* ------------------------------------------------------------------ */
/* 눈 덮인 땅                                                          */
/* ------------------------------------------------------------------ */

/** 땅 위로 솟은 눈 더미: 왼쪽 위치(%)와 폭(px) */
const DRIFTS = [
  { left: 2, w: 72 },
  { left: 17, w: 40 },
  { left: 30, w: 96 },
  { left: 47, w: 52 },
  { left: 62, w: 84 },
  { left: 79, w: 44 },
  { left: 90, w: 64 },
]

/** 땅 속 작은 점 (질감) */
const SPECKS = [
  { left: 5, top: 45 },
  { left: 13, top: 70 },
  { left: 24, top: 50 },
  { left: 37, top: 75 },
  { left: 44, top: 40 },
  { left: 56, top: 65 },
  { left: 68, top: 45 },
  { left: 75, top: 78 },
  { left: 86, top: 55 },
  { left: 95, top: 72 },
]

export interface SnowGroundProps {
  /** 위치 클래스 (기본 relative). 예) "absolute inset-x-0 bottom-0" */
  className?: string
}

/** 화면 맨 아래 달빛 받은 눈밭. 위쪽에 계단식 눈 더미가 솟아 있다. */
export function SnowGround({ className = 'relative' }: SnowGroundProps) {
  return (
    <div aria-hidden="true" className={`pointer-events-none h-5 bg-mist-300 sm:h-7 ${className}`}>
      <div className="absolute inset-x-0 top-0 h-1 bg-cream" />
      {DRIFTS.map((d) => (
        <div
          key={d.left}
          className="absolute bottom-full flex flex-col items-center"
          style={{ left: `${d.left}%`, width: d.w }}
        >
          <div className="h-1 bg-cream" style={{ width: d.w - 24 }} />
          <div className="h-1 bg-cream" style={{ width: d.w - 10 }} />
        </div>
      ))}
      {SPECKS.map((s) => (
        <span
          key={s.left}
          className="absolute h-[2px] w-[2px] bg-mist-400"
          style={{ left: `${s.left}%`, top: `${s.top}%` }}
        />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 마을 스카이라인                                                     */
/* ------------------------------------------------------------------ */

/** 0: 꺼짐, 1: 은은한 불빛, 2: 밝은 불빛 */
type WindowLight = 0 | 1 | 2

interface FarBuilding {
  /** 폭 (화면 %) */
  w: number
  /** 높이 (px, 화면 크기에 따라 --sky-k 배율) */
  h: number
  cols: number
  windows: WindowLight[]
  tone: 'near' | 'far'
  chimney: boolean
}

/** 매번 같은 모양이 나오도록 고정 씨앗으로 만든 난수 */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

/** 먼 건물 실루엣 (폭 합계 100%) */
const FAR_SHAPES: [w: number, h: number][] = [
  [6, 54],
  [4, 86],
  [7, 62],
  [5, 104],
  [8, 48],
  [4, 76],
  [6, 92],
  [7, 58],
  [5, 70],
  [9, 44],
  [4, 98],
  [6, 66],
  [7, 82],
  [5, 52],
  [8, 74],
  [9, 60],
]

const FAR: FarBuilding[] = (() => {
  const rand = seeded(1225)
  return FAR_SHAPES.map(([w, h], i) => {
    const cols = w >= 7 ? 3 : w >= 5 ? 2 : 1
    const rows = Math.max(1, Math.floor((h - 18) / 13))
    const windows = Array.from({ length: cols * rows }, (): WindowLight => {
      const r = rand()
      return r < 0.12 ? 2 : r < 0.32 ? 1 : 0
    })
    return { w, h, cols, windows, tone: i % 3 === 1 ? 'near' : 'far', chimney: rand() < 0.35 }
  })
})()

type PropKind = 'house' | 'tree' | 'snowman'

interface TownProp {
  kind: PropKind
  /** 왼쪽 위치 (화면 %) */
  left: number
  /** 크기 클래스 (스프라이트 원본 크기의 정수배로) */
  size: string
  /** 보이는 화면 크기: all = 항상, sm = 640px 이상, lg = 1024px 이상 */
  show: 'all' | 'sm' | 'lg'
}

const HOUSE_SM = 'w-[48px] sm:w-[72px]' // 24px × 2 / × 3
const HOUSE_LG = 'w-[72px] sm:w-[96px]' // 24px × 3 / × 4
const TREE_SM = 'w-[48px]' // 24px × 2
const TREE_LG = 'w-[48px] sm:w-[72px]' // 24px × 2 / × 3
const SNOWMAN = 'w-[32px] sm:w-[48px]' // 16px × 2 / × 3

const TOWN: TownProp[] = [
  { kind: 'tree', left: 1, size: TREE_LG, show: 'all' },
  { kind: 'house', left: 7, size: HOUSE_LG, show: 'all' },
  { kind: 'tree', left: 21, size: TREE_SM, show: 'sm' },
  { kind: 'house', left: 26, size: HOUSE_SM, show: 'sm' },
  { kind: 'snowman', left: 35, size: SNOWMAN, show: 'all' },
  { kind: 'house', left: 41, size: HOUSE_LG, show: 'lg' },
  { kind: 'tree', left: 52, size: TREE_SM, show: 'lg' },
  { kind: 'house', left: 58, size: HOUSE_SM, show: 'all' },
  { kind: 'tree', left: 69, size: TREE_LG, show: 'sm' },
  { kind: 'house', left: 75, size: HOUSE_LG, show: 'sm' },
  { kind: 'tree', left: 86, size: TREE_LG, show: 'all' },
]

const SHOW_CLASS = { all: '', sm: 'hidden sm:block', lg: 'hidden lg:block' } as const

export interface TownSkylineProps {
  /** 루트에 덧붙일 클래스 (등장 애니메이션 등) */
  className?: string
}

/**
 * 화면 아래쪽 눈 내린 픽셀 마을: 먼 건물 실루엣(창문 불빛) + 집·트리·눈사람 + 눈밭.
 * 부모가 position: relative 이고 화면을 꽉 채운다고 가정한다 (absolute bottom-0).
 */
export function TownSkyline({ className = '' }: TownSkylineProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 [--sky-k:0.6] sm:[--sky-k:0.85] lg:[--sky-k:1] ${className}`}
    >
      <div className="relative">
        {/* 먼 건물 */}
        <div className="flex items-end">
          {FAR.map((b, i) => (
            <div
              key={i}
              className={`relative ${b.tone === 'near' ? 'bg-night-700' : 'bg-night-800'}`}
              style={{ width: `${b.w}%`, height: `calc(${b.h}px * var(--sky-k))` }}
            >
              {b.chimney && (
                <div
                  className={`absolute bottom-full left-[28%] h-2 w-[6px] ${b.tone === 'near' ? 'bg-night-700' : 'bg-night-800'}`}
                >
                  <div className="h-[2px] bg-night-300" />
                </div>
              )}
              <div className="absolute inset-x-0 top-0 h-[3px] bg-night-300" />
              <div className="absolute inset-x-0 bottom-0 top-[10px] overflow-hidden">
                <div
                  className="grid justify-center gap-x-[5px] gap-y-[9px]"
                  style={{ gridTemplateColumns: `repeat(${b.cols}, 3px)` }}
                >
                  {b.windows.map((light, j) => (
                    <span
                      key={j}
                      className={`h-1 w-[3px] ${light === 2 ? 'bg-gold-300' : light === 1 ? 'bg-gold-600' : 'bg-transparent'}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 앞쪽 집·트리·눈사람 (땅 위에 선다) */}
        {TOWN.map((p) => (
          <div key={p.left} className={`absolute bottom-0 ${SHOW_CLASS[p.show]}`} style={{ left: `${p.left}%` }}>
            <PixelSprite sprite={SPRITES[p.kind]} scale={4} fps={p.kind === 'tree' ? 2 : 0} className={`h-auto ${p.size}`} />
          </div>
        ))}
      </div>
      <SnowGround />
    </div>
  )
}
