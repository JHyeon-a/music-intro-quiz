import type { ReactNode } from 'react'
import type { Category, Id } from '../../../types'
import type { CellInfo } from '../../../store/gameLogic'
import { CELL_OBJECTS, PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { pad2 } from './format'

export interface BoardCellProps {
  genre: Category
  era: Category
  info: CellInfo
  /** 장르(행) 순서 — 칸 물건 그림을 고른다 */
  rowIndex: number
  /** 연도(열) 순서 — 선물 상자 포장색을 번갈아 쓴다 */
  colIndex: number
  interactive: boolean
  compact: boolean
  /** 지금 열려 있는 문제의 칸 */
  active: boolean
  /** 큰 화면에서 그림을 4배로 키워도 되는지 (줄 수가 적을 때) */
  roomy: boolean
  onPick: (genreId: Id, eraId: Id) => void
}

/*
 * 높이가 넉넉한 큰 화면(TV)에서만 그림·숫자를 한 단계 키운다.
 * Tailwind가 소스에서 클래스를 찾을 수 있도록 전체 문자열로 적어 둔다.
 */
const BIG_SPRITE = '[@media(min-height:60rem)_and_(min-width:80rem)]:size-16'
const BIG_OPEN_SPRITE =
  '[@media(min-height:60rem)_and_(min-width:80rem)]:h-12 [@media(min-height:60rem)_and_(min-width:80rem)]:w-16'
const BIG_COUNT = '[@media(min-height:60rem)_and_(min-width:80rem)]:text-2xl'

function cellLabel(genre: Category, era: Category, info: CellInfo): string {
  const where = `${genre.name} ${era.name}`
  if (info.status === 'empty') return `${where}, 곡 없음`
  if (info.status === 'done') return `${where}, 모두 열었어요`
  return `${where}, 남은 곡 ${info.remaining}곡`
}

export function BoardCell({ genre, era, info, rowIndex, colIndex, interactive, compact, active, roomy, onPick }: BoardCellProps) {
  const { status, remaining } = info
  const objectName = CELL_OBJECTS[rowIndex % CELL_OBJECTS.length]
  const wrap = colIndex % 2 === 0 ? WRAP_COLORS.berry : WRAP_COLORS.pine
  const scale = compact ? 2 : 3
  const big = !compact && roomy

  let body: ReactNode
  if (status === 'open') {
    body = (
      <>
        <span
          aria-hidden="true"
          className={[
            'grid place-items-center',
            active ? 'animate-bob' : interactive ? 'group-hover:animate-bob group-focus-visible:animate-bob' : '',
          ].join(' ')}
        >
          <PixelSprite
            sprite={SPRITES[objectName]}
            scale={scale}
            colors={objectName === 'gift' ? wrap : undefined}
            className={big ? BIG_SPRITE : undefined}
          />
        </span>
        {compact ? (
          <span className="flex flex-col items-start leading-none">
            <span className="font-pixel pixel-crisp text-lg font-bold tabular-nums text-cream">{pad2(remaining)}</span>
            <span className="mt-0.5 text-[11px] text-mist-300">남은 곡</span>
          </span>
        ) : (
          <span className="flex items-baseline gap-1.5 leading-none">
            <span className="text-xs text-mist-300">남은 곡</span>
            <span
              className={`font-pixel pixel-crisp text-xl font-bold tabular-nums text-cream ${big ? BIG_COUNT : ''}`}
            >
              {pad2(remaining)}
            </span>
          </span>
        )}
      </>
    )
  } else if (status === 'done') {
    body = (
      <>
        <PixelSprite
          sprite={SPRITES.giftOpen}
          scale={scale}
          colors={WRAP_COLORS.night}
          className={`opacity-60 ${big ? BIG_OPEN_SPRITE : ''}`}
        />
        <span className={`leading-none text-mist-400 ${compact ? 'text-[11px]' : 'text-xs'}`}>
          {compact ? '완료' : '모두 열었어요'}
        </span>
      </>
    )
  } else {
    body = <span className={`leading-none text-mist-400 ${compact ? 'text-[11px]' : 'text-xs'}`}>곡 없음</span>
  }

  const layout = compact
    ? status === 'open'
      ? 'flex-row gap-2 px-1.5'
      : 'flex-col gap-1 px-1'
    : 'flex-col gap-1.5 px-2 py-1.5'

  const look =
    status === 'empty'
      ? 'border-2 border-dashed border-mist-400/45 bg-night-900/40'
      : status === 'done'
        ? `bg-night-800 px-frame px-frame-mist ${compact ? 'px-frame-thin' : ''}`
        : [
            'px-frame px-frame-soft',
            compact ? 'px-frame-thin' : '',
            active ? 'bg-night-600 [--px-c:var(--color-gold-400)]' : 'bg-night-700',
          ].join(' ')

  const base = `relative flex h-full w-full min-w-0 select-none items-center justify-center text-center ${layout} ${look}`

  if (!interactive) {
    return <div className={base}>{body}</div>
  }

  const pickable = status === 'open'
  return (
    <button
      type="button"
      disabled={!pickable}
      aria-label={cellLabel(genre, era, info)}
      aria-current={active ? 'true' : undefined}
      onClick={() => onPick(genre.id, era.id)}
      className={[
        base,
        'group outline-none',
        pickable
          ? [
              'transition-[translate,background-color,box-shadow] duration-150',
              'hover:-translate-y-1 hover:bg-night-600 hover:[--px-c:var(--color-gold-400)]',
              'active:translate-y-0 motion-reduce:hover:translate-y-0',
              'focus-visible:bg-night-600 focus-visible:[--px-c:var(--color-cream)] focus-visible:[--px-w:4px]',
            ].join(' ')
          : 'cursor-not-allowed',
      ].join(' ')}
    >
      {body}
    </button>
  )
}
