/**
 * 배경·연출 효과 — 임시 자리표시자.
 * (효과 담당 작업에서 실제 구현으로 교체한다. export 이름과 props는 유지.)
 */

export interface PixelSnowProps {
  /** 눈송이 개수 (기본 40) */
  count?: number
  className?: string
}
/** 네모난 픽셀 눈이 내리는 배경. 부모가 position: relative여야 한다. 움직임 줄이기면 정지. */
export function PixelSnow(_props: PixelSnowProps) {
  return null
}

export interface TwinkleStarsProps {
  count?: number
  className?: string
}
/** 반짝이는 픽셀 별 (골드·크림 3px 네모) */
export function TwinkleStars(_props: TwinkleStarsProps) {
  return null
}

export interface GarlandProps {
  /** 전구 개수 (기본 36) */
  count?: number
  className?: string
}
/** 화면 위쪽에 걸리는 크리스마스 전구 줄 (깜빡임) */
export function Garland(_props: GarlandProps) {
  return null
}

/** 밤하늘 + 별 + 눈 + 전구를 한 번에 까는 배경 (부모 relative, 콘텐츠는 relative z-10로) */
export interface NightSkyProps {
  snow?: boolean
  stars?: boolean
  garland?: boolean
  className?: string
}
export function NightSky(_props: NightSkyProps) {
  return null
}

export interface FireworksProps {
  /** true인 동안 계속 터진다 */
  active: boolean
  className?: string
}
/** 픽셀 불꽃놀이 (캔버스, 화면 전체 덮개). 우승 화면에서 쓴다. */
export function Fireworks(_props: FireworksProps) {
  return null
}

export interface PixelWipeProps {
  /** true가 되면 블록이 화면을 덮고 → onCovered → 다시 걷힌다 → onDone */
  playing: boolean
  onCovered?: () => void
  onDone?: () => void
}
/** 픽셀 블록 화면 전환 */
export function PixelWipe(_props: PixelWipeProps) {
  return null
}

export interface BurstOptions {
  /** 0~1 화면 비율 좌표 (기본 화면 가운데 위쪽) */
  x?: number
  y?: number
  /** 기본 1 */
  power?: number
}
/** 네모 꽃가루 한 번 터뜨리기 (정답 공개 때) */
export function burstConfetti(_opts?: BurstOptions): void {}
