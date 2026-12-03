/**
 * 픽셀 그림에 쓰는 색. index.css의 디자인 토큰과 같은 값 + 피부·갈색 등 캐릭터용 색.
 * 픽셀 그림은 SVG fill에 직접 들어가므로 CSS 변수 대신 hex로 둔다.
 */
export const PX = {
  outline: '#0d0a1e',
  night900: '#15112d',
  night800: '#1f1941',
  night700: '#271e4d',
  night500: '#3b2a63',
  night400: '#4f3f7d',
  night300: '#6e5f9c',
  mist: '#b8b0d8',
  cream: '#fbefda',
  white: '#ffffff',
  gold: '#e9b754',
  goldLight: '#f9da7f',
  goldDark: '#c68c39',
  berry: '#a33a51',
  berryLight: '#c84f63',
  berryDark: '#7b2b44',
  santaRed: '#c8323f',
  pine: '#33604a',
  pineLight: '#5f9a69',
  pineDark: '#264c40',
  skin: '#f2c9a0',
  skinShade: '#d9a27a',
  brown: '#7a4a2a',
  brownLight: '#a0683e',
  brownDark: '#4a2c18',
  nose: '#ff4d4d',
  pink: '#f9a9ab',
  orange: '#e8833a',
} as const

/** 선물 상자(gift) 포장 색 바꾸기용: W 포장, S 그림자, H 하이라이트 */
export const WRAP_COLORS = {
  berry: { W: PX.berry, S: PX.berryDark, H: PX.berryLight },
  pine: { W: PX.pine, S: PX.pineDark, H: PX.pineLight },
  night: { W: PX.night400, S: PX.night500, H: PX.night300 },
  cream: { W: PX.cream, S: PX.mist, H: PX.white },
} as const

export type WrapColor = keyof typeof WRAP_COLORS
