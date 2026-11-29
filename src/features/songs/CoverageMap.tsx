import { useMemo } from 'react'
import { PixelButton, PixelPanel } from '../../components/ui'
import type { Category, Id, Song } from '../../types'
import { PixelIcon } from './icons'

export interface CoverageMapProps {
  songs: Song[]
  genres: Category[]
  eras: Category[]
  /** 목록 필터 (둘 다 정해져 있으면 그 칸이 선택된 것) */
  selected: { genreId: Id | 'all'; eraId: Id | 'all' }
  /** 칸 누르기 (같은 칸을 다시 누르면 선택 해제는 부모가 처리) */
  onSelect(genreId: Id, eraId: Id): void
  onClear(): void
  /** 선택한 칸으로 곡 추가 폼을 맞춘다. 수정 중이면 null */
  onAddHere: (() => void) | null
}

/** 칸마다 이 정도 있으면 넉넉하다 */
const PLENTY = 3

const key = (genreId: Id, eraId: Id) => `${genreId}|${eraId}`

function cellTone(count: number, selected: boolean): string {
  const frame = selected ? '[--px-c:var(--color-gold-400)] [--px-w:3px]' : ''
  if (count === 0) return `bg-berry-700 text-cream ${selected ? frame : '[--px-c:var(--color-berry-500)]'}`
  if (count >= PLENTY) return `bg-pine-700 text-gold-300 ${selected ? frame : '[--px-c:var(--color-pine-500)]'}`
  return `bg-night-700 text-cream ${selected ? frame : 'px-frame-mist'}`
}

/** 장르×연도 칸마다 곡이 몇 개인지 한눈에 보는 표 */
export function CoverageMap({ songs, genres, eras, selected, onSelect, onClear, onAddHere }: CoverageMapProps) {
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of songs) map.set(key(s.genreId, s.eraId), (map.get(key(s.genreId, s.eraId)) ?? 0) + 1)
    return map
  }, [songs])

  let emptyCells = 0
  let total = 0
  for (const g of genres) {
    for (const e of eras) {
      const n = counts.get(key(g.id, e.id)) ?? 0
      total += n
      if (n === 0) emptyCells++
    }
  }

  const selGenre = selected.genreId !== 'all' ? genres.find((g) => g.id === selected.genreId) : undefined
  const selEra = selected.eraId !== 'all' ? eras.find((e) => e.id === selected.eraId) : undefined
  const cellSelected = !!selGenre && !!selEra

  return (
    <PixelPanel
      title="칸별 곡 수"
      actions={
        <p className="font-pixel pixel-crisp text-sm text-cream">
          곡 {total}개 <span className="text-mist-400">·</span>{' '}
          <span className={emptyCells > 0 ? 'text-gold-300' : 'text-mist-300'}>빈 칸 {emptyCells}개</span>
        </p>
      }
    >
      <p className="text-sm text-mist-300">
        칸을 누르면 그 칸의 곡만 보여요. 게임 중 같은 칸을 여러 번 고를 수 있으니 칸마다 {PLENTY}곡 이상이면 넉넉해요.
      </p>

      <div className="-mx-1 mt-2 overflow-x-auto p-1">
        <table className="w-full border-separate [border-spacing:6px]">
          <caption className="sr-only-text">장르와 연도별로 등록한 곡 수</caption>
          <thead>
            <tr>
              <th scope="col" className="w-0">
                <span className="sr-only-text">장르</span>
              </th>
              {eras.map((e) => (
                <th
                  key={e.id}
                  scope="col"
                  className="px-1 pb-1 align-bottom font-pixel pixel-crisp text-xs font-normal text-mist-300 sm:text-sm"
                >
                  <span className="block truncate" title={e.name}>
                    {e.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {genres.map((g) => (
              <tr key={g.id}>
                <th scope="row" className="pr-2 text-left font-pixel pixel-crisp text-sm font-normal text-cream">
                  <span className="block max-w-[6.5rem] truncate sm:max-w-[9rem]" title={g.name}>
                    {g.name}
                  </span>
                </th>
                {eras.map((e) => {
                  const n = counts.get(key(g.id, e.id)) ?? 0
                  const isSel = selected.genreId === g.id && selected.eraId === e.id
                  return (
                    <td key={e.id} className="p-0">
                      <button
                        type="button"
                        aria-pressed={isSel}
                        aria-label={`${g.name} · ${e.name}, ${n}곡`}
                        onClick={() => onSelect(g.id, e.id)}
                        className={`px-frame px-frame-thin flex min-h-11 w-full min-w-11 items-center justify-center font-pixel pixel-crisp text-lg tabular-nums transition-[filter] hover:brightness-125 ${cellTone(n, isSel)}`}
                      >
                        {n}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-mist-300" aria-label="색 안내">
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 bg-berry-700 outline outline-berry-500" />
          비어 있음
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 bg-night-700 outline outline-night-300" />
          1~{PLENTY - 1}곡
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 bg-pine-700 outline outline-pine-500" />
          {PLENTY}곡 이상
        </li>
      </ul>

      {cellSelected && (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-night-500 pt-4">
          <p className="mr-auto text-sm text-mist-300">
            <span className="font-pixel pixel-crisp text-gold-400">
              {selGenre.name} · {selEra.name}
            </span>{' '}
            칸만 보고 있어요
          </p>
          {onAddHere && (
            <PixelButton size="sm" pixel className="min-h-11" onClick={onAddHere}>
              <PixelIcon name="plus" />이 칸에 곡 추가
            </PixelButton>
          )}
          <PixelButton size="sm" variant="ghost" className="min-h-11" onClick={onClear}>
            전체 보기
          </PixelButton>
        </div>
      )}
    </PixelPanel>
  )
}
