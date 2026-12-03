import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Category, Id, Library, ScoreVisibility, ScreenStyle, Song, Team, WinRule } from '../types'
import { uid } from '../lib/id'
import {
  MAX_CATEGORIES,
  MAX_TEAMS,
  clampHighlightSeconds,
  clampPoints,
  defaultLibrary,
  normalizeClipSeconds,
  parseLibrary,
  scoreVisibility,
  screenStyle,
  winRule,
} from '../lib/libraryIO'
import { appStorage } from './storage'

export type SongInput = Omit<Song, 'id' | 'createdAt'>
type CategoryKind = 'genres' | 'eras'

interface LibraryActions {
  addSong(input: SongInput): Song
  updateSong(id: Id, patch: Partial<SongInput>): void
  removeSong(id: Id): void

  addTeam(name?: string): void
  renameTeam(id: Id, name: string): void
  removeTeam(id: Id): void
  moveTeam(id: Id, dir: -1 | 1): void

  /** 장르·연도 추가 (이름이 비었거나 중복이면 false) */
  addCategory(kind: CategoryKind, name: string): boolean
  renameCategory(kind: CategoryKind, id: Id, name: string): boolean
  /** 장르·연도를 지우면 그 칸의 곡도 같이 지운다 (UI에서 곡 수를 보여주고 확인받을 것) */
  removeCategory(kind: CategoryKind, id: Id): void
  moveCategory(kind: CategoryKind, id: Id, dir: -1 | 1): void

  /** 재생 버튼 길이(초) 목록 (정리해서 저장, 비면 무시) */
  setClipSeconds(seconds: number[]): void
  /** 정답 하나의 점수 */
  setPointsPerAnswer(points: number): void
  /** 맞혔을 때 하이라이트를 틀어 주는 길이(초) */
  setHighlightSeconds(seconds: number): void
  setTargetScore(score: number): void
  /** 우승 조건 (목표 점수 / 진행자가 끝낼 때) */
  setWinRule(rule: WinRule): void
  /** 모두가 보는 화면의 점수 공개 범위 */
  setScoreVisibility(visibility: ScoreVisibility): void
  setScreenStyle(style: ScreenStyle): void

  /** 파일·클라우드에서 불러온 곡 세트로 통째로 바꾼다 */
  replaceLibrary(lib: Library): void
  /** 저장·내보내기용 순수 데이터 */
  snapshot(): Library
}

export type LibraryStore = Library & LibraryActions

const clean = (name: string, max = 40) => name.replace(/\s+/g, ' ').trim().slice(0, max)

function move<T extends { id: Id }>(list: T[], id: Id, dir: -1 | 1): T[] {
  const i = list.findIndex((x) => x.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

export const useLibrary = create<LibraryStore>()(
  persist(
    (set, get) => ({
      ...defaultLibrary(),

      addSong(input) {
        const song: Song = {
          ...input,
          title: clean(input.title, 120),
          artist: clean(input.artist, 120),
          id: uid(),
          createdAt: Date.now(),
        }
        set((s) => ({ songs: [...s.songs, song] }))
        return song
      },
      updateSong(id, patch) {
        set((s) => ({
          songs: s.songs.map((x) =>
            x.id === id
              ? {
                  ...x,
                  ...patch,
                  title: patch.title != null ? clean(patch.title, 120) : x.title,
                  artist: patch.artist != null ? clean(patch.artist, 120) : x.artist,
                }
              : x,
          ),
        }))
      },
      removeSong(id) {
        set((s) => ({ songs: s.songs.filter((x) => x.id !== id) }))
      },

      addTeam(name) {
        set((s) => {
          if (s.teams.length >= MAX_TEAMS) return s
          // 기본 이름은 아직 안 쓴 "N팀" ([2팀, 3팀]에서 추가해도 3팀이 둘이 되지 않게)
          const used = new Set(s.teams.map((t) => t.name))
          let n = s.teams.length + 1
          while (used.has(`${n}팀`)) n++
          const team: Team = { id: uid(), name: clean(name ?? '', 30) || `${n}팀` }
          return { teams: [...s.teams, team] }
        })
      },
      renameTeam(id, name) {
        set((s) => ({ teams: s.teams.map((t) => (t.id === id ? { ...t, name: name.slice(0, 30) } : t)) }))
      },
      removeTeam(id) {
        set((s) => (s.teams.length <= 1 ? s : { teams: s.teams.filter((t) => t.id !== id) }))
      },
      moveTeam(id, dir) {
        set((s) => ({ teams: move(s.teams, id, dir) }))
      },

      addCategory(kind, name) {
        const n = clean(name)
        const list = get().settings[kind]
        if (!n || list.some((c) => c.name === n) || list.length >= MAX_CATEGORIES) return false
        const cat: Category = { id: uid(), name: n }
        set((s) => ({ settings: { ...s.settings, [kind]: [...s.settings[kind], cat] } }))
        return true
      },
      renameCategory(kind, id, name) {
        const n = clean(name)
        const list = get().settings[kind]
        if (!n || list.some((c) => c.name === n && c.id !== id)) return false
        set((s) => ({
          settings: { ...s.settings, [kind]: s.settings[kind].map((c) => (c.id === id ? { ...c, name: n } : c)) },
        }))
        return true
      },
      removeCategory(kind, id) {
        set((s) => {
          if (s.settings[kind].length <= 1) return s
          const key = kind === 'genres' ? 'genreId' : 'eraId'
          return {
            settings: { ...s.settings, [kind]: s.settings[kind].filter((c) => c.id !== id) },
            songs: s.songs.filter((song) => song[key] !== id),
          }
        })
      },
      moveCategory(kind, id, dir) {
        set((s) => ({ settings: { ...s.settings, [kind]: move(s.settings[kind], id, dir) } }))
      },

      setClipSeconds(seconds) {
        const next = normalizeClipSeconds(seconds)
        if (next.length) set((s) => ({ settings: { ...s.settings, clipSeconds: next } }))
      },
      setPointsPerAnswer(points) {
        const next = clampPoints(points)
        if (next != null) set((s) => ({ settings: { ...s.settings, pointsPerAnswer: next } }))
      },
      setHighlightSeconds(seconds) {
        const next = clampHighlightSeconds(seconds)
        if (next != null) set((s) => ({ settings: { ...s.settings, highlightSeconds: next } }))
      },
      setTargetScore(score) {
        if (!Number.isFinite(score)) return
        set((s) => ({ settings: { ...s.settings, targetScore: Math.max(100, Math.round(score)) } }))
      },
      setWinRule(rule) {
        const next = winRule(rule)
        if (next && next !== get().settings.winRule) set((s) => ({ settings: { ...s.settings, winRule: next } }))
      },
      setScoreVisibility(visibility) {
        const next = scoreVisibility(visibility)
        if (next && next !== get().settings.scoreVisibility) set((s) => ({ settings: { ...s.settings, scoreVisibility: next } }))
      },

      setScreenStyle(style) {
        const next = screenStyle(style)
        if (next && next !== get().settings.screenStyle) set((s) => ({ settings: { ...s.settings, screenStyle: next } }))
      },

      replaceLibrary(lib) {
        set({ settings: lib.settings, teams: lib.teams, songs: lib.songs })
      },
      snapshot() {
        const { settings, teams, songs } = get()
        return { settings, teams, songs }
      },
    }),
    {
      name: 'introquiz:library:v2',
      // 2: 재생 시간별 점수(clips) → 정답 점수 하나(pointsPerAnswer) + 재생 버튼 길이(clipSeconds)
      version: 2,
      storage: appStorage,
      partialize: (s) => ({ settings: s.settings, teams: s.teams, songs: s.songs }),
      // 예전 형식은 불러오면서 바로 새 형식으로 바꿔 다시 저장한다 (persist가 바꾼 결과를 저장해 준다)
      migrate: (persisted) => (parseLibrary(persisted, { maxSongs: Infinity }) ?? persisted) as LibraryStore,
      merge: (persisted, current) => {
        // 이 기기에서 직접 등록한 곡은 곡 수 상한으로 잘라내지 않는다
        const lib = parseLibrary(persisted, { maxSongs: Infinity })
        return lib ? { ...current, ...lib } : current
      },
    },
  ),
)
