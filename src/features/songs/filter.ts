import type { Id, Song } from '../../types'

/** 곡 목록 필터 ('all'이면 그 조건은 안 거른다) */
export interface SongFilter {
  genreId: Id | 'all'
  eraId: Id | 'all'
  query: string
}

export const ALL_SONGS: SongFilter = { genreId: 'all', eraId: 'all', query: '' }

/** 검색용: 대소문자·띄어쓰기 무시 */
export function normalizeText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '')
}

export function matchesQuery(song: Pick<Song, 'title' | 'artist'>, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true
  return normalizeText(song.title).includes(normalizedQuery) || normalizeText(song.artist).includes(normalizedQuery)
}

export function isFiltered(filter: SongFilter): boolean {
  return filter.genreId !== 'all' || filter.eraId !== 'all' || normalizeText(filter.query) !== ''
}
