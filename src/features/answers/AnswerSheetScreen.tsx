import { useId, useMemo, useState } from 'react'
import type { Category, Song } from '../../types'
import { PixelButton, PixelPanel, ScreenShell } from '../../components/ui'
import { CELL_OBJECTS, PixelSprite, SPRITES, type SpriteName } from '../../components/pixel'
import { playSfx } from '../../lib/sfx'
import { useLibrary } from '../../store/library'
import { songsInCell } from '../../store/gameLogic'
import { useUi } from '../../store/ui'
import { ICON_PRINT } from '../settings/icons'
import { PRINT_CSS } from './printCss'

type GroupBy = 'genre' | 'era'

interface Cell {
  genre: Category
  /** 게임판에서 이 장르 줄에 쓰는 물건 그림 */
  sprite: SpriteName
  era: Category
  songs: Song[]
}

interface Section {
  id: string
  name: string
  /** 장르별로 볼 때 제목 옆에 붙는 그림 */
  sprite: SpriteName | null
  songCount: number
  cells: Cell[]
}

const cellKey = (genreId: string, eraId: string) => `${genreId}|${eraId}`
const spriteFor = (genreIndex: number): SpriteName => CELL_OBJECTS[genreIndex % CELL_OBJECTS.length]

function printedAtText() {
  return new Date().toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function CellCard({ cell, showSprite }: { cell: Cell; showSprite: boolean }) {
  const titleId = useId()
  const { genre, era, songs, sprite } = cell
  return (
    <article
      aria-labelledby={titleId}
      className="px-frame px-frame-soft bg-night-800 p-4 sm:p-5 print:break-inside-avoid print:border print:border-black/40 print:bg-white print:p-3 print:shadow-none"
    >
      <header className="mb-3 flex items-center gap-3 border-b-2 border-night-500 pb-2.5 print:mb-2 print:border-b print:border-black/30 print:pb-1.5">
        {showSprite && <PixelSprite sprite={SPRITES[sprite]} scale={2} className="print:hidden" />}
        <h3
          id={titleId}
          className="font-pixel pixel-crisp min-w-0 flex-1 break-keep text-lg leading-snug text-gold-300 print:text-[11pt] print:font-bold print:text-black"
        >
          {genre.name} · {era.name}
        </h3>
        <span className="font-pixel pixel-crisp shrink-0 text-sm text-mist-300 print:text-[9pt] print:text-black">
          {songs.length}곡
        </span>
      </header>
      {songs.length ? (
        <ol className="flex flex-col gap-2 print:gap-1">
          {songs.map((song, i) => (
            <li key={song.id} className="flex gap-2.5 text-base leading-snug print:text-[10pt] print:leading-tight">
              <span className="font-pixel pixel-crisp min-w-8 shrink-0 text-right tabular-nums text-gold-400 print:min-w-6 print:text-black">
                {i + 1}.
              </span>
              <span className="min-w-0 break-keep break-words">
                <span className="font-semibold text-cream print:text-black">{song.title}</span>
                {song.artist && <span className="text-mist-300 print:text-black/70"> — {song.artist}</span>}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-base text-mist-400 print:text-[10pt] print:text-black/60">곡 없음</p>
      )}
    </article>
  )
}

/** 정답표: 칸(장르×연도)마다 곡 번호와 정답. 한 화면 모드에서 진행자가 캡처하거나 인쇄해 둔다. */
export function AnswerSheetScreen() {
  const genres = useLibrary((s) => s.settings.genres)
  const eras = useLibrary((s) => s.settings.eras)
  const songs = useLibrary((s) => s.songs)
  const go = useUi((s) => s.go)
  const [groupBy, setGroupBy] = useState<GroupBy>('genre')

  const cells = useMemo(() => {
    const map = new Map<string, Song[]>()
    for (const g of genres) for (const e of eras) map.set(cellKey(g.id, e.id), songsInCell(songs, g.id, e.id))
    return map
  }, [songs, genres, eras])

  const total = useMemo(() => {
    let n = 0
    for (const list of cells.values()) n += list.length
    return n
  }, [cells])

  const sections = useMemo<Section[]>(() => {
    const cellOf = (genre: Category, gi: number, era: Category): Cell => ({
      genre,
      era,
      sprite: spriteFor(gi),
      songs: cells.get(cellKey(genre.id, era.id)) ?? [],
    })
    const withCount = (s: Omit<Section, 'songCount'>): Section => ({
      ...s,
      songCount: s.cells.reduce((n, c) => n + c.songs.length, 0),
    })
    if (groupBy === 'genre') {
      return genres.map((g, gi) =>
        withCount({ id: g.id, name: g.name, sprite: spriteFor(gi), cells: eras.map((e) => cellOf(g, gi, e)) }),
      )
    }
    return eras.map((e) =>
      withCount({ id: e.id, name: e.name, sprite: null, cells: genres.map((g, gi) => cellOf(g, gi, e)) }),
    )
  }, [groupBy, genres, eras, cells])

  const choose = (next: GroupBy) => {
    if (next === groupBy) return
    playSfx('select')
    setGroupBy(next)
  }

  return (
    <ScreenShell
      title="정답표"
      eyebrow="ANSWER SHEET"
      icon={<PixelSprite sprite={SPRITES.gift} scale={3} />}
      actions={
        <PixelButton variant="gold" disabled={total === 0} onClick={() => window.print()}>
          <PixelSprite sprite={ICON_PRINT} scale={2} />
          인쇄하기
        </PixelButton>
      }
    >
      <style>{PRINT_CSS}</style>
      <div data-answer-sheet="" className="print:text-black">
        {/* 인쇄할 때만 보이는 머리말 */}
        <div className="mb-4 hidden border-b-2 border-black pb-2 print:block">
          <p className="text-[16pt] font-bold text-black">인트로 퀴즈 정답표</p>
          <p className="mt-1 text-[9pt] text-black/70">
            전체 {total}곡 · {printedAtText()} 기준 · 곡을 추가·삭제하면 번호가 바뀔 수 있어요.
          </p>
        </div>

        <div className="mb-8 flex flex-col gap-6 print:hidden">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-sm font-semibold text-mist-300">전체</span>
              <span className="font-pixel pixel-crisp text-4xl leading-none text-gold-400">{total}</span>
              <span className="font-pixel pixel-crisp text-lg text-cream">곡</span>
              <span className="text-sm text-mist-300">
                · 장르 {genres.length} × 연도 {eras.length}
              </span>
            </p>
            {total > 0 && (
              <div role="group" aria-label="정답표 보기 방식" className="flex flex-wrap gap-3 p-1">
                <PixelButton active={groupBy === 'genre'} onClick={() => choose('genre')}>
                  장르별로 보기
                </PixelButton>
                <PixelButton active={groupBy === 'era'} onClick={() => choose('era')}>
                  연도별로 보기
                </PixelButton>
              </div>
            )}
          </div>

          <div className="px-frame px-frame-thin flex items-start gap-4 bg-night-800 p-4 sm:items-center">
            <PixelSprite sprite={SPRITES.santa} scale={2} className="shrink-0" />
            <div className="text-base leading-relaxed">
              <p className="font-semibold text-cream">
                곡을 추가·삭제하면 번호가 바뀔 수 있어요. 게임 직전에 캡처하거나 인쇄해 두세요.
              </p>
              <p className="mt-1 text-sm text-mist-300">
                한 화면 모드에서 문제 창에 뜨는 ‘발라드 · 2000년대 · 3번’ 같은 번호를 여기서 찾아 정답을 확인해요.
              </p>
            </div>
          </div>
        </div>

        {total === 0 ? (
          <PixelPanel className="flex flex-col items-center gap-4 py-12 text-center print:hidden">
            <PixelSprite sprite={SPRITES.snowman} scale={4} />
            <p className="font-pixel pixel-crisp text-2xl text-cream">아직 등록한 곡이 없어요</p>
            <p className="text-base text-mist-300">곡 관리에서 곡을 추가하면 여기에 정답표가 만들어져요.</p>
            <PixelButton
              variant="gold"
              className="mt-2"
              onClick={() => {
                playSfx('select')
                go('songs')
              }}
            >
              곡 관리로 가기
            </PixelButton>
          </PixelPanel>
        ) : (
          <div className="flex flex-col gap-12 print:gap-5">
            {sections.map((section) => (
              <SectionBlock key={section.id} section={section} showCellSprites={groupBy === 'era'} />
            ))}
          </div>
        )}
      </div>
    </ScreenShell>
  )
}

function SectionBlock({ section, showCellSprites }: { section: Section; showCellSprites: boolean }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-5 flex items-center gap-3 print:mb-2 print:break-after-avoid">
        {section.sprite && <PixelSprite sprite={SPRITES[section.sprite]} scale={2} className="print:hidden" />}
        <h2
          id={headingId}
          className="font-pixel pixel-crisp text-2xl leading-tight text-cream print:text-[13pt] print:font-bold print:text-black"
        >
          {section.name}
        </h2>
        <span className="font-pixel pixel-crisp text-base text-mist-300 print:text-[9pt] print:text-black/70">
          {section.songCount}곡
        </span>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-3 print:gap-2.5">
        {section.cells.map((cell) => (
          <CellCard key={cellKey(cell.genre.id, cell.era.id)} cell={cell} showSprite={showCellSprites} />
        ))}
      </div>
    </section>
  )
}
