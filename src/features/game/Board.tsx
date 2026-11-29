import { useMemo } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { Id } from '../../types'
import { useGame } from '../../store/game'
import { cellInfo } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { toast } from '../../store/ui'
import { playSfx } from '../../lib/sfx'
import { BoardCell } from './board/BoardCell'

export interface BoardProps {
  /** false면 보기만 (관객 화면) */
  interactive: boolean
  /** 칸을 눌렀을 때. 없으면 useGame().openCell을 직접 부른다. */
  onPick?: (genreId: Id, eraId: Id) => void
  /** 진행자 화면의 작은 게임판 */
  compact?: boolean
  /** 바깥(가로 스크롤) 래퍼에 붙일 클래스 */
  className?: string
}

/** 칸 크기 규칙 (rem). 열이 많으면 이 최소 너비를 지키고 게임판 안에서만 가로로 스크롤한다. */
const SIZES = {
  normal: { label: 'clamp(6rem, 11vw, 9.5rem)', minCell: 6.75, gap: 0.75 },
  compact: { label: '4.75rem', minCell: 5.25, gap: 0.5 },
} as const

/** 칸 열기 기본 동작: 랜덤으로 한 곡을 뽑아 문제를 연다 */
function openCellDefault(genreId: Id, eraId: Id) {
  const result = useGame.getState().openCell(genreId, eraId)
  if (result === 'ok') playSfx('open')
  else if (result === 'empty') toast('이 칸에 남은 곡이 없어요', 'error')
}

/**
 * 게임판: 장르(행) × 연도(열). 칸마다 남은 곡 수를 보여주고,
 * interactive면 칸을 눌러 문제를 연다. 관객 화면에서는 보기만 한다.
 */
export function Board({ interactive, onPick, compact = false, className = '' }: BoardProps) {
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

  const size = compact ? SIZES.compact : SIZES.normal
  const columns = `${size.label} repeat(${eras.length}, minmax(${size.minCell}rem, 1fr))`
  const minWidth = `calc(${size.label} + ${eras.length} * ${size.minCell + size.gap}rem + 1rem)`
  const rowHeight = compact ? '3.5rem' : `clamp(5.5rem, calc((100dvh - 21rem) / ${Math.max(1, genres.length)}), 9rem)`
  const roomy = genres.length <= 5

  const pick = (genreId: Id, eraId: Id) => {
    if (onPick) onPick(genreId, eraId)
    else openCellDefault(genreId, eraId)
  }

  return (
    <div className={`overflow-x-auto overscroll-x-contain ${className}`}>
      <div
        role="table"
        aria-label="게임판"
        className={`flex flex-col p-2 ${compact ? 'gap-2' : 'gap-3'}`}
        style={{ minWidth }}
      >
        <div role="row" className={`grid items-end ${compact ? 'gap-x-2' : 'gap-x-3'}`} style={{ gridTemplateColumns: columns }}>
          <div role="columnheader">
            <span className="sr-only-text">장르</span>
          </div>
          {eras.map((era) => (
            <div
              key={era.id}
              role="columnheader"
              className={[
                'min-w-0 truncate px-1 text-center font-pixel pixel-crisp leading-tight text-gold-400',
                compact ? 'text-xs' : 'text-base lg:text-lg 2xl:text-xl',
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
            className={`grid ${compact ? 'gap-x-2' : 'gap-x-3'}`}
            style={{ gridTemplateColumns: columns, height: rowHeight }}
          >
            <div role="rowheader" className={`flex min-w-0 items-center ${compact ? 'gap-1.5 pr-1' : 'gap-2 pr-2'}`}>
              <span aria-hidden="true" className="size-1.5 shrink-0 bg-gold-400" />
              <span
                className={[
                  'line-clamp-2 min-w-0 break-keep font-pixel pixel-crisp leading-tight text-cream',
                  compact ? 'text-xs' : 'text-base lg:text-lg 2xl:text-xl',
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
                className="min-w-0"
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
