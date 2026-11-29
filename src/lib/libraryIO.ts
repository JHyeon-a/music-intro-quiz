import type { Category, ClipRule, Library, Song, Team } from '../types'
import { uid } from './id'
import { parseYouTubeUrl } from './youtube'

export const DEFAULT_CLIPS: ClipRule[] = [
  { seconds: 3, points: 300 },
  { seconds: 5, points: 200 },
  { seconds: 10, points: 100 },
]

export const DEFAULT_TARGET_SCORE = 1000

export function defaultLibrary(): Library {
  const cat = (name: string): Category => ({ id: uid(), name })
  return {
    settings: {
      genres: ['아이돌', '발라드', 'OST', '밴드', '힙합·R&B'].map(cat),
      eras: ['2000년대', '2010년대', '2020년대'].map(cat),
      clips: DEFAULT_CLIPS.map((c) => ({ ...c })),
      targetScore: DEFAULT_TARGET_SCORE,
    },
    teams: [
      { id: uid(), name: '1팀' },
      { id: uid(), name: '2팀' },
    ],
    songs: [],
  }
}

/* ------------------------------------------------------------------ */
/* 검증: 파일 불러오기·클라우드 불러오기에서 들어온 값을 믿지 않고 하나씩 확인  */
/* ------------------------------------------------------------------ */

/** 앱에서 만들 수 있는 최대 개수와 같게 (store/library.ts, 설정 화면) */
export const MAX_CATEGORIES = 10
export const MAX_TEAMS = 12
export const MAX_SONGS = 2000

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 200): string | null => (typeof v === 'string' ? v.trim().slice(0, max) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/
/** 'none'은 "아무도 못 맞힘" 표시, 나머지는 점수표(평범한 객체)에서 상속된 값과 겹치는 이름 */
const RESERVED_IDS = new Set(['none', '__proto__', 'constructor', 'prototype'])

/** uid()가 만드는 것 같은 id만 받는다 (toString 같은 Object.prototype 이름도 거부) */
function validId(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  if (!ID_RE.test(s) || RESERVED_IDS.has(s) || s in Object.prototype) return null
  return s
}

function categories(v: unknown): Category[] | null {
  if (!Array.isArray(v)) return null
  const out: Category[] = []
  const seen = new Set<string>()
  for (const item of v) {
    if (out.length >= MAX_CATEGORIES) break
    if (!isObj(item)) continue
    const catId = validId(item.id)
    const name = str(item.name, 40)
    if (!catId || !name || seen.has(catId)) continue
    seen.add(catId)
    out.push({ id: catId, name })
  }
  return out.length ? out : null
}

function clips(v: unknown): ClipRule[] | null {
  if (!Array.isArray(v)) return null
  const out: ClipRule[] = []
  for (const item of v) {
    if (!isObj(item)) continue
    const seconds = num(item.seconds)
    const points = num(item.points)
    if (seconds == null || points == null || seconds <= 0 || points < 0) continue
    out.push({ seconds: Math.min(600, seconds), points: Math.round(points) })
  }
  return out.length ? out.sort((a, b) => a.seconds - b.seconds).slice(0, 6) : null
}

function teams(v: unknown): Team[] | null {
  if (!Array.isArray(v)) return null
  const out: Team[] = []
  const seen = new Set<string>()
  for (const item of v) {
    if (out.length >= MAX_TEAMS) break
    if (!isObj(item)) continue
    const teamId = validId(item.id)
    const name = str(item.name, 30)
    if (!teamId || !name || seen.has(teamId)) continue
    seen.add(teamId)
    out.push({ id: teamId, name })
  }
  return out.length ? out : null
}

function songs(v: unknown, genreIds: Set<string>, eraIds: Set<string>, max: number): Song[] {
  if (!Array.isArray(v)) return []
  const out: Song[] = []
  const seen = new Set<string>()
  v.forEach((item, i) => {
    if (out.length >= max || !isObj(item)) return
    const songId = validId(item.id)
    const genreId = str(item.genreId, 40)
    const eraId = str(item.eraId, 40)
    const url = str(item.url, 500) ?? ''
    const title = str(item.title, 120)
    if (!songId || seen.has(songId) || !genreId || !eraId || !title) return
    if (!genreIds.has(genreId) || !eraIds.has(eraId)) return
    const videoId = str(item.videoId, 20) ?? parseYouTubeUrl(url).videoId
    if (!videoId || !/^[\w-]{11}$/.test(videoId)) return
    seen.add(songId)
    out.push({
      id: songId,
      genreId,
      eraId,
      url: url || `https://youtu.be/${videoId}`,
      videoId,
      // 10시간까지 (말이 안 되는 큰 값 방지)
      start: Math.min(36000, Math.max(0, num(item.start) ?? 0)),
      title,
      artist: str(item.artist, 120) ?? '',
      createdAt: num(item.createdAt) ?? i,
    })
  })
  return out
}

export interface ParseLibraryOptions {
  /**
   * 곡 수 상한 (기본 MAX_SONGS). 파일·클라우드에서 들어온 값에 쓴다.
   * 이 기기에 저장해 둔 목록을 다시 읽을 때는 직접 등록한 곡이 사라지지 않게 Infinity로.
   */
  maxSongs?: number
}

/** 알 수 없는 값을 Library로 바꾼다. 형식이 틀리면 null. */
export function parseLibrary(input: unknown, { maxSongs = MAX_SONGS }: ParseLibraryOptions = {}): Library | null {
  if (!isObj(input)) return null
  const root = isObj(input.library) ? input.library : input
  if (!isObj(root.settings)) return null
  const s = root.settings
  const genres = categories(s.genres)
  const eras = categories(s.eras)
  if (!genres || !eras) return null
  const fallback = defaultLibrary()
  return {
    settings: {
      genres,
      eras,
      clips: clips(s.clips) ?? fallback.settings.clips,
      targetScore: Math.max(100, Math.round(num(s.targetScore) ?? DEFAULT_TARGET_SCORE)),
    },
    teams: teams(root.teams) ?? fallback.teams,
    songs: songs(root.songs, new Set(genres.map((g) => g.id)), new Set(eras.map((e) => e.id)), maxSongs),
  }
}

/** 파일로 내보낼 때 감싸는 형식 */
export interface LibraryFile {
  app: 'music-intro-quiz'
  version: 1
  exportedAt: string
  library: Library
}

export function toLibraryFile(library: Library): LibraryFile {
  return { app: 'music-intro-quiz', version: 1, exportedAt: new Date().toISOString(), library }
}
