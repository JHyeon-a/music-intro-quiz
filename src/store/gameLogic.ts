/**
 * 게임 규칙을 순수 함수로 모아 둔다 (화면·저장소와 무관하게 테스트·재사용 가능).
 */
import type { ClipRule, GameState, Id, QuestionState, Song, Team } from '../types'

export function emptyGame(): GameState {
  return {
    active: false,
    mode: 'single',
    scores: {},
    usedSongIds: [],
    turnIndex: 0,
    current: null,
    history: [],
    winnerTeamId: null,
    winnerDismissed: false,
    lastScoreEvent: null,
    questionSeq: 0,
  }
}

/** 칸(장르×연도)에 속한 곡을 등록 순서대로 */
export function songsInCell(songs: Song[], genreId: Id, eraId: Id): Song[] {
  return songs
    .filter((s) => s.genreId === genreId && s.eraId === eraId)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}

/** 정답표 번호: 칸 안에서 몇 번째로 등록된 곡인지 (1부터). 없으면 0. */
export function songNumber(songs: Song[], song: Pick<Song, 'id' | 'genreId' | 'eraId'>): number {
  return songsInCell(songs, song.genreId, song.eraId).findIndex((s) => s.id === song.id) + 1
}

export type CellStatus = 'open' | 'done' | 'empty'

export interface CellInfo {
  total: number
  remaining: number
  /** open: 고를 수 있음, done: 이번 게임에서 다 나옴, empty: 등록된 곡 없음 */
  status: CellStatus
}

export function cellInfo(songs: Song[], usedSongIds: readonly Id[], genreId: Id, eraId: Id): CellInfo {
  const used = new Set(usedSongIds)
  let total = 0
  let remaining = 0
  for (const s of songs) {
    if (s.genreId !== genreId || s.eraId !== eraId) continue
    total++
    if (!used.has(s.id)) remaining++
  }
  return { total, remaining, status: total === 0 ? 'empty' : remaining === 0 ? 'done' : 'open' }
}

/** 아직 안 나온 곡 목록 */
export function cellPool(songs: Song[], usedSongIds: readonly Id[], genreId: Id, eraId: Id): Song[] {
  const used = new Set(usedSongIds)
  return songs.filter((s) => s.genreId === genreId && s.eraId === eraId && !used.has(s.id))
}

export function sortClips(clips: ClipRule[]): ClipRule[] {
  return [...clips].sort((a, b) => a.seconds - b.seconds)
}

/** tier(-1이면 아직 안 들음)에 해당하는 점수 */
export function pointsForTier(clips: ClipRule[], tier: number): number {
  const sorted = sortClips(clips)
  if (!sorted.length) return 0
  const i = Math.min(Math.max(tier, 0), sorted.length - 1)
  return sorted[i].points
}

/** 지금 맞히면 받는 점수 */
export function currentPoints(clips: ClipRule[], q: QuestionState | null): number {
  if (!q) return 0
  if (q.result) return q.result.points
  return pointsForTier(clips, q.tier)
}

export function turnTeam(teams: Team[], turnIndex: number): Team | null {
  if (!teams.length) return null
  return teams[((turnIndex % teams.length) + teams.length) % teams.length]
}

/** 1위 팀들 (점수가 0보다 클 때만) */
export function leaderIds(teams: Team[], scores: Record<Id, number>): Set<Id> {
  const max = Math.max(0, ...teams.map((t) => scores[t.id] ?? 0))
  return new Set(max > 0 ? teams.filter((t) => (scores[t.id] ?? 0) === max).map((t) => t.id) : [])
}

/** 팀 순위 (1부터, 동점은 같은 순위) */
export function rankOf(teams: Team[], scores: Record<Id, number>, teamId: Id): number {
  const mine = scores[teamId] ?? 0
  return 1 + teams.filter((t) => (scores[t.id] ?? 0) > mine).length
}

/**
 * 문제 창을 닫으면 어떻게 처리되는지:
 * - close: 이미 맞힌 팀이 정해짐 → 그냥 닫기
 * - cancel: 한 번도 안 듣고 정답도 안 봄 → 없던 일로 (곡은 다시 뽑힐 수 있음)
 * - pass: 들었거나 정답을 봤음 → "아무도 못 맞힘"으로 처리하고 닫기
 */
export type CloseEffect = 'close' | 'cancel' | 'pass'

export function closeEffect(q: QuestionState | null): CloseEffect {
  if (!q || q.result) return 'close'
  if (!q.revealed && q.tier < 0) return 'cancel'
  return 'pass'
}
