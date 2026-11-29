/**
 * 배경·연출 효과 모음.
 * - PixelSnow / TwinkleStars / Garland / NightSky: 부모(relative) 안을 채우는 장식 배경
 * - Fireworks: 우승 화면 불꽃놀이 (화면 전체 캔버스, portal={false}면 부모를 채움)
 * - PixelWipe: 픽셀 블록 화면 전환
 * - burstConfetti: 정답 공개 꽃가루
 * 모두 움직임 줄이기 설정을 따른다.
 */
export { PixelSnow, type PixelSnowProps } from './PixelSnow'
export { TwinkleStars, type TwinkleStarsProps } from './TwinkleStars'
export { Garland, type GarlandProps } from './Garland'
export { NightSky, type NightSkyProps } from './NightSky'
export { Fireworks, type FireworksProps } from './Fireworks'
export { PixelWipe, type PixelWipeProps } from './PixelWipe'
// 이 파일은 컴포넌트를 정의하지 않는 모음(barrel)이라 fast refresh에 영향이 없다. 실제 함수는 confetti.ts에 있다.
// oxlint-disable-next-line react/only-export-components
export { burstConfetti, type BurstOptions } from './confetti'
