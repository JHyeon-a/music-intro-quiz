import { Garland } from './Garland'
import { PixelSnow } from './PixelSnow'
import { TwinkleStars } from './TwinkleStars'

/** 밤하늘 + 별 + 눈 + 전구를 한 번에 까는 배경 (부모 relative, 콘텐츠는 relative z-10로) */
export interface NightSkyProps {
  /** 픽셀 눈 (기본 true) */
  snow?: boolean
  /** 반짝이는 별 (기본 true) */
  stars?: boolean
  /** 위쪽 전구 줄 (기본 true) */
  garland?: boolean
  className?: string
}

export function NightSky({ snow = true, stars = true, garland = true, className = '' }: NightSkyProps) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}>
      {stars && <TwinkleStars />}
      {snow && <PixelSnow />}
      {garland && <Garland />}
    </div>
  )
}
