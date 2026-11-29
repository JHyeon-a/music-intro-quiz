import { PixelSprite, type Sprite } from '../../components/pixel'

/** 7×7 픽셀 아이콘. 글자색(currentColor)을 따라간다. */
const ROWS = {
  play: ['X......', 'XXX....', 'XXXXX..', 'XXXXXXX', 'XXXXX..', 'XXX....', 'X......'],
  stop: ['.......', '.XXXXX.', '.XXXXX.', '.XXXXX.', '.XXXXX.', '.XXXXX.', '.......'],
  flag: ['XX.....', 'XXXXXX.', 'XXXXXXX', 'XXXXXX.', 'XX.....', 'XX.....', 'XX.....'],
  search: ['.XXX...', 'X...X..', 'X...X..', 'X...X..', '.XXXX..', '....XX.', '.....XX'],
  plus: ['...X...', '...X...', '...X...', 'XXXXXXX', '...X...', '...X...', '...X...'],
  alert: ['...X...', '..XXX..', '..XXX..', '..XXX..', '...X...', '.......', '...X...'],
  down: ['...X...', '...X...', '...X...', 'X..X..X', '.X.X.X.', '..XXX..', 'XXXXXXX'],
  up: ['XXXXXXX', '..XXX..', '.X.X.X.', 'X..X..X', '...X...', '...X...', '...X...'],
  key: ['.XXX...', 'X...X..', 'X...X..', '.XXXXXX', '....X.X', '....X.X', '.......'],
} as const satisfies Record<string, readonly string[]>

export type IconName = keyof typeof ROWS

const SPRITES = {} as Record<IconName, Sprite>
for (const name of Object.keys(ROWS) as IconName[]) {
  SPRITES[name] = { w: 7, h: 7, palette: { X: 'currentColor' }, frames: [[...ROWS[name]]] }
}

export interface PixelIconProps {
  name: IconName
  /** 한 칸 크기 (기본 2 → 14px) */
  scale?: number
  className?: string
}

/** 버튼 안에 넣는 작은 픽셀 아이콘 (장식용 — 화면 낭독기에는 숨김) */
export function PixelIcon({ name, scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={SPRITES[name]} scale={scale} className={className} />
}
