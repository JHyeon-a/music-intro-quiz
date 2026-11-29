import { useRef, useState } from 'react'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { ScreenShell } from '../../components/ui'
import { useLibrary } from '../../store/library'
import type { Id, Song } from '../../types'
import { BackupPanel } from './BackupPanel'
import { CoverageMap } from './CoverageMap'
import { ALL_SONGS, type SongFilter } from './filter'
import { SongForm, type SongFormHandle } from './SongForm'
import { SongList } from './SongList'

/**
 * 곡 관리 화면.
 * 왼쪽: 곡 추가·수정 폼(미리듣기 포함) + 백업 / 오른쪽: 칸별 곡 수 + 곡 목록.
 * 좁은 화면에서는 위아래로 쌓인다.
 */
export function SongsScreen() {
  const songs = useLibrary((s) => s.songs)
  const genres = useLibrary((s) => s.settings.genres)
  const eras = useLibrary((s) => s.settings.eras)

  const [editingId, setEditingId] = useState<Id | null>(null)
  /** 곡을 추가할 칸 (없거나 사라진 장르·연도면 첫 번째로) */
  const [cell, setCell] = useState<{ genreId: Id; eraId: Id } | null>(null)
  const [filter, setFilter] = useState<SongFilter>(ALL_SONGS)
  const formRef = useRef<SongFormHandle>(null)
  /** 새 곡을 적다가 수정을 시작했을 때 그 곡의 칸 (수정이 끝나면 되돌린다. 적던 내용은 SongForm이 보관) */
  const draftCellRef = useRef<{ genreId: Id; eraId: Id } | null>(null)

  const editing = editingId ? (songs.find((s) => s.id === editingId) ?? null) : null
  const genreId = cell && genres.some((g) => g.id === cell.genreId) ? cell.genreId : (genres[0]?.id ?? '')
  const eraId = cell && eras.some((e) => e.id === cell.eraId) ? cell.eraId : (eras[0]?.id ?? '')

  // 필터가 가리키는 장르·연도가 사라졌으면 전체로 본다
  const view: SongFilter = {
    query: filter.query,
    genreId: filter.genreId !== 'all' && genres.some((g) => g.id === filter.genreId) ? filter.genreId : 'all',
    eraId: filter.eraId !== 'all' && eras.some((e) => e.id === filter.eraId) ? filter.eraId : 'all',
  }

  function startEdit(song: Song) {
    if (!editing && formRef.current?.hasDraft()) draftCellRef.current = { genreId, eraId }
    setEditingId(song.id)
    setCell({ genreId: song.genreId, eraId: song.eraId })
    formRef.current?.reveal('title')
  }

  function endEdit() {
    setEditingId(null)
    if (draftCellRef.current) {
      setCell(draftCellRef.current)
      draftCellRef.current = null
    }
  }

  function selectCell(g: Id, e: Id) {
    if (view.genreId === g && view.eraId === e) setFilter({ ...view, genreId: 'all', eraId: 'all' })
    else setFilter({ ...view, genreId: g, eraId: e })
  }

  function addToSelectedCell() {
    if (view.genreId === 'all' || view.eraId === 'all') return
    setCell({ genreId: view.genreId, eraId: view.eraId })
    formRef.current?.reveal('link')
  }

  return (
    <ScreenShell title="곡 관리" icon={<PixelSprite sprite={SPRITES.gift} scale={3} />}>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          <SongForm
            ref={formRef}
            editing={editing}
            genreId={genreId}
            eraId={eraId}
            onCellChange={(g, e) => setCell({ genreId: g, eraId: e })}
            onEditEnd={endEdit}
          />
          <BackupPanel
            onReplaced={() => {
              setEditingId(null)
              draftCellRef.current = null
              setCell(null)
              setFilter(ALL_SONGS)
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <CoverageMap
            songs={songs}
            genres={genres}
            eras={eras}
            selected={view}
            onSelect={selectCell}
            onClear={() => setFilter({ ...view, genreId: 'all', eraId: 'all' })}
            onAddHere={editing ? null : addToSelectedCell}
          />
          <SongList
            songs={songs}
            genres={genres}
            eras={eras}
            filter={view}
            onFilterChange={setFilter}
            editingId={editingId}
            onEdit={startEdit}
            onDeleted={(id) => {
              if (id === editingId) endEdit()
            }}
          />
        </div>
      </div>
    </ScreenShell>
  )
}
