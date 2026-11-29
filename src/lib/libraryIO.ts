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

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 200): string | null => (typeof v === 'string' ? v.trim().slice(0, max) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

function categories(v: unknown): Category[] | null {
  if (!Array.isArray(v)) return null
  const out: Category[] = []
  const seen = new Set<string>()
  for (const item of v) {
    if (!isObj(item)) continue
    const id = str(item.id, 40)
    const name = str(item.name, 40)
    if (!id || !name || seen.has(id)) continue
    seen.add(id)
    out.push({ id, name })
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
    if (!isObj(item)) continue
    const id = str(item.id, 40)
    const name = str(item.name, 30)
    if (!id || !name || seen.has(id)) continue
    seen.add(id)
    out.push({ id, name })
  }
  return out.length ? out.slice(0, 12) : null
}

function songs(v: unknown, genreIds: Set<string>, eraIds: Set<string>): Song[] {
  if (!Array.isArray(v)) return []
  const out: Song[] = []
  const seen = new Set<string>()
  v.forEach((item, i) => {
    if (!isObj(item)) return
    const id = str(item.id, 40)
    const genreId = str(item.genreId, 40)
    const eraId = str(item.eraId, 40)
    const url = str(item.url, 500) ?? ''
    const title = str(item.title, 120)
    if (!id || seen.has(id) || !genreId || !eraId || !title) return
    if (!genreIds.has(genreId) || !eraIds.has(eraId)) return
    const videoId = str(item.videoId, 20) ?? parseYouTubeUrl(url).videoId
    if (!videoId || !/^[\w-]{11}$/.test(videoId)) return
    seen.add(id)
    out.push({
      id,
      genreId,
      eraId,
      url: url || `https://youtu.be/${videoId}`,
      videoId,
      start: Math.max(0, num(item.start) ?? 0),
      title,
      artist: str(item.artist, 120) ?? '',
      createdAt: num(item.createdAt) ?? i,
    })
  })
  return out
}

/** 알 수 없는 값을 Library로 바꾼다. 형식이 틀리면 null. */
export function parseLibrary(input: unknown): Library | null {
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
    songs: songs(root.songs, new Set(genres.map((g) => g.id)), new Set(eras.map((e) => e.id))),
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
