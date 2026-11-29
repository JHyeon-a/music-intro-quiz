/**
 * 픽셀 그림에 쓰는 색. index.css의 디자인 토큰과 같은 값 + 피부·갈색 등 캐릭터용 색.
 * 픽셀 그림은 SVG fill에 직접 들어가므로 CSS 변수 대신 hex로 둔다.
 */
export const PX = {
  outline: '#080b16',
  night900: '#0e1325',
  night800: '#151c33',
  night700: '#1b2440',
  night500: '#26304f',
  night400: '#3a4466',
  night300: '#5a6988',
  mist: '#a3abc2',
  cream: '#f5eddc',
  white: '#ffffff',
  gold: '#e7bc63',
  goldLight: '#f3d48f',
  goldDark: '#b88934',
  berry: '#8c2433',
  berryLight: '#c0485a',
  berryDark: '#5e1622',
  santaRed: '#c8323f',
  pine: '#1f5c47',
  pineLight: '#3a8f6e',
  pineDark: '#143f31',
  skin: '#f2c9a0',
  skinShade: '#d9a27a',
  brown: '#7a4a2a',
  brownLight: '#a0683e',
  brownDark: '#4a2c18',
  nose: '#ff4d4d',
  pink: '#e58a9a',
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
