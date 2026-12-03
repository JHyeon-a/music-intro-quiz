import type { Category, Library, ScoreVisibility, ScreenStyle, Song, Team, WinRule } from '../types'
import { uid } from './id'
import { parseYouTubeUrl } from './youtube'

/** 재생 버튼 기본값 (초) */
export const DEFAULT_CLIP_SECONDS: readonly number[] = [3, 5, 10]
/** 정답 하나의 기본 점수 */
export const DEFAULT_POINTS = 100
export const DEFAULT_TARGET_SCORE = 1000

/** 맞혔을 때 하이라이트를 틀어 주는 길이 (초) */
export const DEFAULT_HIGHLIGHT_SECONDS = 6
export const MIN_HIGHLIGHT_SECONDS = 2
export const MAX_HIGHLIGHT_SECONDS = 30

/** 하이라이트 길이를 허용 범위의 정수(초)로 (숫자가 아니면 null) */
export function clampHighlightSeconds(v: number | null | undefined): number | null {
  if (v == null || !Number.isFinite(v)) return null
  return Math.min(MAX_HIGHLIGHT_SECONDS, Math.max(MIN_HIGHLIGHT_SECONDS, Math.round(v)))
}

/** 곡 안의 시간(초)은 0 ~ 10시간 (말이 안 되는 큰 값 방지) */
export const clampSongTime = (v: number) => Math.min(36000, Math.max(0, v))

/** 재생 버튼은 최대 6개, 한 버튼은 최대 10분 */
export const MAX_CLIPS = 6
export const MAX_CLIP_SECONDS = 600
export const MIN_POINTS = 1
export const MAX_POINTS = 99999

/** 정답 점수를 허용 범위의 정수로 (숫자가 아니면 null) */
export function clampPoints(v: number | null | undefined): number | null {
  if (v == null || !Number.isFinite(v)) return null
  return Math.min(MAX_POINTS, Math.max(MIN_POINTS, Math.round(v)))
}

const SCORE_VISIBILITY: readonly ScoreVisibility[] = ['all', 'leader', 'hidden']
const WIN_RULES: readonly WinRule[] = ['target', 'host']
const SCREEN_STYLES: readonly ScreenStyle[] = ['market', 'classic']

/** 점수 공개 범위 (모르는 값이면 null) */
export function scoreVisibility(v: unknown): ScoreVisibility | null {
  return SCORE_VISIBILITY.find((x) => x === v) ?? null
}

/** 우승 조건 (모르는 값이면 null) */
export function winRule(v: unknown): WinRule | null {
  return WIN_RULES.find((x) => x === v) ?? null
}

/** 게임 화면 모양 (모르는 값이면 null) */
export function screenStyle(v: unknown): ScreenStyle | null {
  return SCREEN_STYLES.find((x) => x === v) ?? null
}

/** 재생 버튼 길이 목록을 정리: 0.1초 단위, 중복 제거, 짧은 순, 최대 6개 */
export function normalizeClipSeconds(list: readonly number[]): number[] {
  const set = new Set<number>()
  for (const n of list) {
    if (!Number.isFinite(n) || n <= 0) continue
    set.add(Math.min(MAX_CLIP_SECONDS, Math.round(n * 10) / 10))
  }
  return [...set].sort((a, b) => a - b).slice(0, MAX_CLIPS)
}

export function defaultLibrary(): Library {
  const cat = (name: string): Category => ({ id: uid(), name })
  return {
    settings: {
      genres: ['아이돌', '발라드', 'OST', '밴드', '힙합·R&B'].map(cat),
      eras: ['2000년대', '2010년대', '2020년대'].map(cat),
      clipSeconds: [...DEFAULT_CLIP_SECONDS],
      pointsPerAnswer: DEFAULT_POINTS,
      highlightSeconds: DEFAULT_HIGHLIGHT_SECONDS,
      targetScore: DEFAULT_TARGET_SCORE,
      winRule: 'target',
      scoreVisibility: 'all',
      screenStyle: 'market',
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

/**
 * 재생 버튼 길이 목록. 숫자 배열(지금 형식)과, 예전 형식인 { seconds, points } 배열을 모두 받는다.
 * (예전 형식의 재생 시간별 점수는 버린다: 이제 정답 점수는 하나로 같다)
 */
function clipSeconds(v: unknown): number[] | null {
  if (!Array.isArray(v)) return null
  const raw: number[] = []
  for (const item of v.slice(0, 50)) {
    const n = num(isObj(item) ? item.seconds : item)
    if (n != null) raw.push(n)
  }
  const list = normalizeClipSeconds(raw)
  return list.length ? list : null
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
    const highlight = num(item.highlight)
    out.push({
      id: songId,
      genreId,
      eraId,
      url: url || `https://youtu.be/${videoId}`,
      videoId,
      start: clampSongTime(num(item.start) ?? 0),
      // 하이라이트는 넣은 곡만 (없으면 맞혀도 안 튼다)
      ...(highlight != null ? { highlight: clampSongTime(highlight) } : {}),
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
      clipSeconds: clipSeconds(s.clipSeconds) ?? clipSeconds(s.clips) ?? fallback.settings.clipSeconds,
      pointsPerAnswer: clampPoints(num(s.pointsPerAnswer)) ?? DEFAULT_POINTS,
      highlightSeconds: clampHighlightSeconds(num(s.highlightSeconds)) ?? DEFAULT_HIGHLIGHT_SECONDS,
      targetScore: Math.max(100, Math.round(num(s.targetScore) ?? DEFAULT_TARGET_SCORE)),
      winRule: winRule(s.winRule) ?? 'target',
      scoreVisibility: scoreVisibility(s.scoreVisibility) ?? 'all',
      screenStyle: screenStyle(s.screenStyle) ?? 'market',
    },
    teams: teams(root.teams) ?? fallback.teams,
    songs: songs(root.songs, new Set(genres.map((g) => g.id)), new Set(eras.map((e) => e.id)), maxSongs),
  }
}

/** 파일로 내보낼 때 감싸는 형식 */
export interface LibraryFile {
  app: 'music-intro-quiz'
  /** 2: 정답 점수 하나(pointsPerAnswer) + 재생 버튼 길이(clipSeconds). 1(예전)도 parseLibrary가 읽는다. */
  version: 2
  exportedAt: string
  library: Library
}

export function toLibraryFile(library: Library): LibraryFile {
  return { app: 'music-intro-quiz', version: 2, exportedAt: new Date().toISOString(), library }
}
