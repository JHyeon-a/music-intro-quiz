import { useMemo, useState } from 'react'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { ConfirmDialog, FieldShell, PixelButton, PixelPanel, SelectField, inputClass } from '../../components/ui'
import { formatTime } from '../../lib/time'
import { songNumber, songsInCell } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { toast } from '../../store/ui'
import type { Category, Id, Song } from '../../types'
import { ALL_SONGS, isFiltered, matchesQuery, normalizeText, type SongFilter } from './filter'
import { PixelIcon } from './icons'

export interface SongListProps {
  songs: Song[]
  genres: Category[]
  eras: Category[]
  filter: SongFilter
  onFilterChange(next: SongFilter): void
  editingId: Id | null
  onEdit(song: Song): void
  /** 곡을 지운 뒤 (수정 중이던 곡이면 수정 취소용) */
  onDeleted(id: Id): void
}

interface Group {
  genre: Category
  era: Category
  total: number
  rows: { song: Song; no: number }[]
}

/** 등록한 곡 목록: 게임판 순서(장르 → 연도)대로 칸별로 묶고, 칸 안 번호는 정답표와 같다 */
export function SongList({ songs, genres, eras, filter, onFilterChange, editingId, onEdit, onDeleted }: SongListProps) {
  const [target, setTarget] = useState<Song | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const groups = useMemo(() => {
    const q = normalizeText(filter.query)
    const out: Group[] = []
    for (const genre of genres) {
      if (filter.genreId !== 'all' && genre.id !== filter.genreId) continue
      for (const era of eras) {
        if (filter.eraId !== 'all' && era.id !== filter.eraId) continue
        const cell = songsInCell(songs, genre.id, era.id)
        const rows = cell
          .filter((song) => matchesQuery(song, q))
          .map((song) => ({ song, no: songNumber(songs, song) }))
        if (rows.length) out.push({ genre, era, total: cell.length, rows })
      }
    }
    return out
  }, [songs, genres, eras, filter])

  const shown = groups.reduce((n, g) => n + g.rows.length, 0)
  const filtered = isFiltered(filter)
  const oneCell = filter.genreId !== 'all' && filter.eraId !== 'all' && !normalizeText(filter.query)

  const askDelete = (song: Song) => {
    setTarget(song)
    setConfirmOpen(true)
  }

  return (
    <PixelPanel
      title="등록한 곡"
      actions={
        <p className="font-pixel pixel-crisp text-sm text-mist-300" aria-live="polite">
          {filtered ? `${shown}곡 / 전체 ${songs.length}곡` : `전체 ${songs.length}곡`}
        </p>
      }
    >
      {songs.length === 0 ? (
        <div className="flex flex-col items-center gap-5 py-10 text-center">
          <PixelSprite sprite={SPRITES.snowman} scale={4} className="animate-bob motion-reduce:animate-none" />
          <p className="max-w-xs text-mist-300">
            아직 등록한 곡이 없어요. <span className="lg:hidden">위에서</span>
            <span className="hidden lg:inline">왼쪽에서</span> 첫 곡을 추가해 보세요.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="장르"
              value={filter.genreId}
              onChange={(e) => onFilterChange({ ...filter, genreId: e.target.value })}
              options={[{ value: 'all', label: '전체 장르' }, ...genres.map((g) => ({ value: g.id, label: g.name }))]}
            />
            <SelectField
              label="연도"
              value={filter.eraId}
              onChange={(e) => onFilterChange({ ...filter, eraId: e.target.value })}
              options={[{ value: 'all', label: '전체 연도' }, ...eras.map((x) => ({ value: x.id, label: x.name }))]}
            />
            <FieldShell label="검색" className="col-span-2">
              {({ inputId, describedBy }) => (
                <div className="relative">
                  <PixelIcon
                    name="search"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist-400"
                  />
                  <input
                    id={inputId}
                    aria-describedby={describedBy}
                    type="search"
                    autoComplete="off"
                    placeholder="제목이나 가수"
                    className={inputClass}
                    style={{ paddingLeft: '2.25rem' }}
                    value={filter.query}
                    onChange={(e) => onFilterChange({ ...filter, query: e.target.value })}
                  />
                </div>
              )}
            </FieldShell>
          </div>
          {filtered && (
            <div className="mt-3 flex justify-end">
              <PixelButton size="sm" variant="ghost" className="min-h-11" onClick={() => onFilterChange(ALL_SONGS)}>
                필터 지우기
              </PixelButton>
            </div>
          )}

          {groups.length === 0 ? (
            <div className="mt-6 flex flex-col items-center gap-4 py-8 text-center">
              <p className="text-mist-300">{oneCell ? '이 칸에는 아직 곡이 없어요.' : '조건에 맞는 곡이 없어요.'}</p>
              <PixelButton size="sm" className="min-h-11" onClick={() => onFilterChange(ALL_SONGS)}>
                전체 곡 보기
              </PixelButton>
            </div>
          ) : (
            <div className="mt-6 flex flex-col gap-7">
              {groups.map(({ genre, era, total, rows }) => (
                <section key={`${genre.id}|${era.id}`}>
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <h3 className="min-w-0 truncate font-pixel pixel-crisp text-base text-gold-400">
                      {genre.name} · {era.name}
                    </h3>
                    <span className="shrink-0 font-pixel pixel-crisp text-xs text-mist-400">
                      {rows.length === total ? `${total}곡` : `${rows.length} / ${total}곡`}
                    </span>
                  </div>
                  <ol className="flex flex-col gap-2.5">
                    {rows.map(({ song, no }) => (
                      <SongRow
                        key={song.id}
                        song={song}
                        no={no}
                        editing={song.id === editingId}
                        onEdit={() => onEdit(song)}
                        onDelete={() => askDelete(song)}
                      />
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (!target) return
          useLibrary.getState().removeSong(target.id)
          onDeleted(target.id)
          toast('곡을 지웠어요')
        }}
        title="이 곡을 지울까요?"
        description={
          target
            ? `${target.title}${target.artist ? ` · ${target.artist}` : ''} — 같은 칸에서 뒤에 있는 곡은 번호가 하나씩 앞당겨져요. 정답표를 뽑아 뒀다면 다시 뽑아 주세요.`
            : undefined
        }
        confirmLabel="지우기"
        danger
      />
    </PixelPanel>
  )
}

interface SongRowProps {
  song: Song
  no: number
  editing: boolean
  onEdit(): void
  onDelete(): void
}

function SongRow({ song, no, editing, onEdit, onDelete }: SongRowProps) {
  return (
    <li
      className={`px-frame px-frame-thin flex items-center gap-3 px-3 py-2 ${
        editing ? 'bg-night-600 [--px-c:var(--color-gold-400)]' : 'bg-night-700 px-frame-mist'
      }`}
    >
      <span className="w-10 shrink-0 text-center font-pixel pixel-crisp text-gold-400 tabular-nums">{no}번</span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-cream" title={song.title}>
          {song.title}
        </p>
        <p className="truncate text-sm text-mist-300">
          {song.artist || '가수 미입력'}
          <span aria-hidden> · </span>
          <span className="sr-only-text">, 시작 지점 </span>
          <span className="font-pixel pixel-crisp tabular-nums">{formatTime(song.start)}</span>부터
          {song.highlight != null && (
            <>
              <span aria-hidden> · </span>
              <span className="sr-only-text">, </span>
              하이라이트 <span className="font-pixel pixel-crisp tabular-nums text-gold-300">{formatTime(song.highlight)}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {editing ? (
          <span className="px-1 font-pixel pixel-crisp text-xs text-gold-300">수정 중</span>
        ) : (
          <PixelButton size="sm" className="min-h-11" aria-label={`${song.title} 수정`} onClick={onEdit}>
            수정
          </PixelButton>
        )}
        <PixelButton
          size="sm"
          variant="ghost"
          className="min-h-11"
          aria-label={`${song.title} 삭제`}
          onClick={onDelete}
        >
          삭제
        </PixelButton>
      </div>
    </li>
  )
}
