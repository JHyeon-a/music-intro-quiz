import confetti from 'canvas-confetti'
import { FX_COLORS, clamp } from './shared'

export interface BurstOptions {
  /** 0~1 화면 비율 좌표 (기본 화면 가운데 위쪽) */
  x?: number
  y?: number
  /** 기본 1 */
  power?: number
}

const COLORS = [FX_COLORS.gold400, FX_COLORS.cream, FX_COLORS.berry300, FX_COLORS.pine300, FX_COLORS.gold300]

/**
 * 네모 꽃가루 한 번 터뜨리기 (정답 공개 때). 좌우로 비스듬한 두 줄기로 터진다.
 * 움직임 줄이기 설정이면 아무것도 하지 않는다. 실패해도 오류를 던지지 않는다.
 */
export function burstConfetti(opts: BurstOptions = {}): void {
  try {
    const x = clamp(opts.x ?? 0.5, 0, 1)
    const y = clamp(opts.y ?? 0.35, 0, 1)
    const power = clamp(opts.power ?? 1, 0.2, 3)
    const half = Math.max(4, Math.round((90 * power) / 2))
    const base: confetti.Options = {
      shapes: ['square'],
      scalar: 1.1,
      colors: COLORS,
      disableForReducedMotion: true,
      zIndex: 70,
      spread: 62,
      startVelocity: 28 + 8 * Math.min(power, 1.6),
      gravity: 0.9,
      decay: 0.9,
      ticks: 230,
    }
    for (const side of [-1, 1] as const) {
      const origin = { x: clamp(x + side * 0.03, 0, 1), y }
      const angle = 90 - side * 28
      // 대부분은 팔랑이는 네모, 일부는 회전 없이 떨어지는 또렷한 픽셀 네모
      const flat = Math.round(half * 0.3)
      void confetti({ ...base, particleCount: half - flat, angle, origin })
      if (flat > 0) void confetti({ ...base, particleCount: flat, angle, origin, flat: true, scalar: 1 })
    }
  } catch {
    // 꽃가루는 장식일 뿐 — 실패해도 진행에는 영향 없음
  }
}
