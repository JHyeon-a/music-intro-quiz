import type { Sprite } from '../../../components/pixel'
import { PX } from '../../../components/pixel'

/**
 * 우승 화면용 픽셀 트로피 16×16.
 * K 외곽선, G 금색, L 밝은 금색(하이라이트), D 어두운 금색(그림자), W 반짝임
 * 프레임 2장: 컵 오른쪽 위가 반짝인다.
 */
const base = [
  '..KKKKKKKKKKKK..',
  'KKKGLLGGGGGGDKKK',
  'K.KGLGGGGGGGDK.K',
  'K.KGLGGGGGGGDK.K',
  'K.KGLGGGGGGGDK.K',
  '.KKGGGGGGGGGDKK.',
  '..KDGGGGGGGGDK..',
  '...KDGGGGGGDK...',
  '....KKDGGDKK....',
  '......KGDK......',
  '......KGDK......',
  '.....KDGGDK.....',
  '....KKKKKKKK....',
  '....KGLGGGDK....',
  '...KDDDDDDDDK...',
  '...KKKKKKKKKK...',
]

const sparkle = base.map((row, y) => {
  if (y === 2) return row.slice(0, 10) + 'W' + row.slice(11)
  if (y === 3) return row.slice(0, 9) + 'WWW' + row.slice(12)
  if (y === 4) return row.slice(0, 10) + 'W' + row.slice(11)
  return row
})

export const TROPHY: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    G: PX.gold,
    L: PX.goldLight,
    D: PX.goldDark,
    W: PX.white,
  },
  frames: [base, sparkle],
}
