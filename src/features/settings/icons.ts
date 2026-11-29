/**
 * 설정·정답표 화면에서 쓰는 작은 픽셀 아이콘.
 * 색은 currentColor라서 버튼 글자색을 그대로 따라간다.
 */
import type { Sprite } from '../../components/pixel'

const icon = (rows: string[]): Sprite => ({
  w: rows[0].length,
  h: rows.length,
  palette: { X: 'currentColor' },
  frames: [rows],
})

export const ICON_UP = icon([
  '...X...',
  '..XXX..',
  '.XXXXX.',
  'XXXXXXX',
  '..XXX..',
  '..XXX..',
  '..XXX..',
])

export const ICON_DOWN = icon([
  '..XXX..',
  '..XXX..',
  '..XXX..',
  'XXXXXXX',
  '.XXXXX.',
  '..XXX..',
  '...X...',
])

export const ICON_X = icon([
  'XX...XX',
  'XXX.XXX',
  '.XXXXX.',
  '..XXX..',
  '.XXXXX.',
  'XXX.XXX',
  'XX...XX',
])

export const ICON_TRASH = icon([
  '..XXX..',
  'XXXXXXX',
  '.......',
  '.XXXXX.',
  '.X.X.X.',
  '.X.X.X.',
  '.XXXXX.',
])

export const ICON_PLUS = icon([
  '..XX..',
  '..XX..',
  'XXXXXX',
  'XXXXXX',
  '..XX..',
  '..XX..',
])

export const ICON_MINUS = icon([
  '......',
  '......',
  'XXXXXX',
  'XXXXXX',
  '......',
  '......',
])

export const ICON_PRINT = icon([
  '..XXXXX..',
  '..X...X..',
  'XXXXXXXXX',
  'X.......X',
  'X......XX',
  'XXXXXXXXX',
  '..X...X..',
  '..XXXXX..',
])
