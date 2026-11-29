import { Garland } from './Garland'
import { PixelSnow } from './PixelSnow'
import { TwinkleStars } from './TwinkleStars'

/** 밤하늘 + 별 + 눈 + 전구를 한 번에 까는 화면 전체 배경 (부모 relative, 콘텐츠는 relative z-10로) */
export interface NightSkyProps {
  /** 픽셀 눈 (기본 true, 화면에 고정돼 스크롤해도 따라온다) */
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
      {/* 눈은 화면에 고정된 층: 곡 관리·정답표처럼 긴 페이지에서도 눈송이 수가 늘지 않는다.
          (이 상자의 z-0 쌓임 맥락 안에 그려지므로 내용(z-10)보다 아래에 있다) */}
      {snow && <PixelSnow fixed />}
      {garland && <Garland />}
    </div>
  )
}
