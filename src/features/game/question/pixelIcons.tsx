import { PixelSprite, type Sprite } from '../../../components/pixel'

/** 글자색(currentColor)을 따르는 한 가지 색 픽셀 아이콘 */
function glyph(rows: string[]): Sprite {
  return { w: rows[0]?.length ?? 0, h: rows.length, palette: { X: 'currentColor' }, frames: [rows] }
}

const PLAY = glyph(['X......', 'XXX....', 'XXXXX..', 'XXXXXXX', 'XXXXX..', 'XXX....', 'X......'])
const PAUSE = glyph(['XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX'])
const TO_START = glyph(['X.....X', 'X...XXX', 'X.XXXXX', 'XXXXXXX', 'X.XXXXX', 'X...XXX', 'X.....X'])
const CLOSE = glyph(['XX...XX', 'XXX.XXX', '.XXXXX.', '..XXX..', '.XXXXX.', 'XXX.XXX', 'XX...XX'])
const CHECK = glyph(['......X', '.....XX', 'X...XX.', 'XX.XX..', '.XXX...', '..X....'])
const SKIP = glyph(['X...X...', 'XX..XX..', 'XXX.XXX.', 'XXXXXXXX', 'XXX.XXX.', 'XX..XX..', 'X...X...'])
const DICE = glyph(['.XXXXX.', 'XX.XX.X', 'XXXXXXX', 'X.XXX.X', 'XXXXXXX', 'X.XX.XX', '.XXXXX.'])
const NOTE = glyph(['...XXX', '...X.X', '...X..', '...X..', '.XXX..', 'XXXX..', '.XX...'])

export interface PixelIconProps {
  /** 한 픽셀 크기 (기본 2 → 14px) */
  scale?: number
  className?: string
}

export function PlayIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={PLAY} scale={scale} className={className} />
}

export function PauseIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={PAUSE} scale={scale} className={className} />
}

export function ToStartIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={TO_START} scale={scale} className={className} />
}

export function CloseIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={CLOSE} scale={scale} className={className} />
}

export function CheckIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={CHECK} scale={scale} className={className} />
}

/** ▶▶ 건너뛰기 */
export function SkipIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={SKIP} scale={scale} className={className} />
}

/** 주사위 (랜덤 뽑기) */
export function DiceIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={DICE} scale={scale} className={className} />
}

/** 음표 (하이라이트 듣기) */
export function NoteIcon({ scale = 2, className }: PixelIconProps) {
  return <PixelSprite sprite={NOTE} scale={scale} className={className} />
}
