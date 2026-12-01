import { useMemo } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { Id } from '../../types'
import { useGame } from '../../store/game'
import { cellInfo } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { toast } from '../../store/ui'
import { prefersReducedMotion } from '../../lib/motion'
import { BoardCell } from './board/BoardCell'
import { BOARD_LABEL } from './board/boardFocus'
import { playOpenSound } from './question/draw'

export interface BoardProps {
  /** false면 보기만 (게임 화면 창) */
  interactive: boolean
  /** 칸을 눌렀을 때. 없으면 useGame().openCell을 직접 부른다. */
  onPick?: (genreId: Id, eraId: Id) => void
  /** 진행자 화면의 작은 게임판 */
  compact?: boolean
  /**
   * 부모의 남은 높이를 줄마다 똑같이 나눠 채운다 (부모는 flex flex-col).
   * 칸 안의 그림·글자는 칸 크기에 맞춰 줄어든다. TV가 아니면 줄이 FILL_MIN_ROW보다 낮아지지 않고 페이지가 스크롤된다.
   */
  fill?: boolean
  /** 멀리서 보는 게임 화면(TV): 글자·간격을 화면 높이에 맞추고, 줄은 높이 제한 없이 화면을 채운다. fill과 같이 쓴다. */
  tv?: boolean
  /** 바깥(가로 스크롤) 래퍼에 붙일 클래스 */
  className?: string
}

/** 칸 크기 규칙 (rem). 열이 많으면 이 최소 너비를 지키고 게임판 안에서만 가로로 스크롤한다. */
const SIZES = {
  normal: { label: 'clamp(6rem, 11vw, 9.5rem)', minCell: 6.75, gap: 0.75 },
  compact: { label: '4.75rem', minCell: 5.25, gap: 0.5 },
  tv: { label: 'clamp(6rem, 12vw, 15rem)', minCell: 6.75, gap: 0.75 },
} as const

/** fill: 줄 하나의 최소·최대 높이 (rem, TV 제외) */
const FILL_MIN_ROW = 4
const FILL_MAX_ROW = 9

/** 칸 열기 기본 동작: 랜덤으로 한 곡을 뽑아 문제를 연다 (곡이 여러 개면 공 뽑기 연출과 함께) */
function openCellDefault(genreId: Id, eraId: Id) {
  const result = useGame.getState().openCell(genreId, eraId, { draw: !prefersReducedMotion() })
  if (result === 'ok') playOpenSound()
  else if (result === 'empty') toast('이 칸에 남은 곡이 없어요', 'error')
}

/**
 * 게임판: 장르(행) × 연도(열). 칸마다 남은 곡 수를 보여주고,
 * interactive면 칸을 눌러 문제를 연다. 게임 화면 창에서는 보기만 한다.
 */
export function Board({ interactive, onPick, compact = false, fill = false, tv = false, className = '' }: BoardProps) {
  const genres = useLibrary((s) => s.settings.genres)
  const eras = useLibrary((s) => s.settings.eras)
  const songs = useLibrary((s) => s.songs)
  const usedSongIds = useGame((s) => s.usedSongIds)
  const activeGenreId = useGame((s) => s.current?.genreId ?? null)
  const activeEraId = useGame((s) => s.current?.eraId ?? null)
  const reduce = useReducedMotion()

  const infos = useMemo(
    () => genres.map((g) => eras.map((e) => cellInfo(songs, usedSongIds, g.id, e.id))),
    [genres, eras, songs, usedSongIds],
  )

  const fit = fill && !compact
  const big = fit && tv
  const rows = Math.max(1, genres.length)
  const size = compact ? SIZES.compact : big ? SIZES.tv : SIZES.normal
  const columns = `${size.label} repeat(${eras.length}, minmax(${size.minCell}rem, 1fr))`
  const minWidth = `calc(${size.label} + ${eras.length} * ${size.minCell + size.gap}rem + 1rem)`
  const rowHeight = compact ? '3.5rem' : `clamp(5.5rem, calc((100dvh - 21rem) / ${rows}), 9rem)`
  const roomy = genres.length <= 5

  const rowGap = compact ? 'gap-2' : big ? 'gap-[1.3vh]' : 'gap-3'
  const colGap = compact ? 'gap-x-2' : big ? 'gap-x-[0.9vw]' : 'gap-x-3'
  const headText = compact
    ? 'text-xs'
    : big
      ? 'text-[length:clamp(0.875rem,2.5vh,1.75rem)]'
      : 'text-base lg:text-lg 2xl:text-xl'
  const genreText = compact
    ? 'text-xs'
    : big
      ? 'text-[length:clamp(0.875rem,2.7vh,1.875rem)]'
      : 'text-base lg:text-lg 2xl:text-xl'
  // TV에서 줄이 많아 낮아지면 장르 이름을 한 줄로
  const genreLines = big && rows > 7 ? 'line-clamp-1' : 'line-clamp-2'

  const pick = (genreId: Id, eraId: Id) => {
    if (onPick) onPick(genreId, eraId)
    else openCellDefault(genreId, eraId)
  }

  return (
    <div
      // fill: 기본 크기 0px에서 남은 높이만큼 자란다 (내용 높이로 부모를 키우지 않게. 0%는 높이가 정해지지 않은 부모에서 내용 크기로 취급된다)
      className={
        fit
          ? `flex min-h-0 flex-[1_1_0px] flex-col overflow-x-auto overflow-y-hidden overscroll-x-contain ${className}`
          : `overflow-x-auto overscroll-x-contain ${className}`
      }
      // TV가 아니면 줄이 너무 낮아지기 전에 페이지가 스크롤되게 최소 높이를 둔다 (줄 + 간격 + 머리줄 + 안쪽 여백)
      style={fit && !big ? { minHeight: `${rows * (FILL_MIN_ROW + 0.75) + 2.75}rem` } : undefined}
    >
      <div
        role="table"
        aria-label={BOARD_LABEL}
        // 고를 칸이 하나도 안 남았을 때 문제 창이 닫히면 포커스를 여기로 돌려준다
        tabIndex={interactive ? -1 : undefined}
        className={
          fit ? `grid min-h-0 flex-1 content-center p-2 ${rowGap}` : `flex flex-col p-2 ${rowGap}`
        }
        style={
          fit
            ? {
                minWidth,
                gridTemplateRows: `auto repeat(${rows}, minmax(0, ${big ? '1fr' : `${FILL_MAX_ROW}rem`}))`,
              }
            : { minWidth }
        }
      >
        <div role="row" className={`grid items-end ${colGap}`} style={{ gridTemplateColumns: columns }}>
          <div role="columnheader">
            <span className="sr-only-text">장르</span>
          </div>
          {eras.map((era) => (
            <div
              key={era.id}
              role="columnheader"
              className={[
                'min-w-0 truncate px-1 text-center font-pixel pixel-crisp leading-tight text-gold-400',
                headText,
              ].join(' ')}
              title={era.name}
            >
              {era.name}
            </div>
          ))}
        </div>

        {genres.map((genre, r) => (
          <div
            key={genre.id}
            role="row"
            className={`grid ${fit ? 'min-h-0' : ''} ${colGap}`}
            style={{ gridTemplateColumns: columns, height: fit ? undefined : rowHeight }}
          >
            <div
              role="rowheader"
              className={`flex min-w-0 items-center ${fit ? 'min-h-0 overflow-hidden' : ''} ${
                compact ? 'gap-1.5 pr-1' : 'gap-2 pr-2'
              }`}
            >
              <span aria-hidden="true" className={`shrink-0 bg-gold-400 ${big ? 'size-[max(0.375rem,0.8vh)]' : 'size-1.5'}`} />
              <span
                className={[
                  'min-w-0 break-keep font-pixel pixel-crisp leading-tight text-cream',
                  genreLines,
                  genreText,
                ].join(' ')}
                title={genre.name}
              >
                {genre.name}
              </span>
            </div>
            {eras.map((era, c) => (
              <motion.div
                key={era.id}
                role="cell"
                // fill: 칸이 크기 기준(container)이 되어 안의 그림·글자가 칸 높이(cqh)에 맞춰 줄어든다
                className={fit ? 'min-h-0 min-w-0 [container-type:size]' : 'min-w-0'}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut', delay: Math.min(0.45, (r + c) * 0.035) }}
              >
                <BoardCell
                  genre={genre}
                  era={era}
                  info={infos[r]?.[c] ?? { total: 0, remaining: 0, status: 'empty' }}
                  rowIndex={r}
                  colIndex={c}
                  interactive={interactive}
                  compact={compact}
                  fill={fit}
                  active={activeGenreId === genre.id && activeEraId === era.id}
                  roomy={roomy}
                  onPick={pick}
                />
              </motion.div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
