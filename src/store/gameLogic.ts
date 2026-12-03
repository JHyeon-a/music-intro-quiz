/**
 * 게임 규칙을 순수 함수로 모아 둔다 (화면·저장소와 무관하게 테스트·재사용 가능).
 */
import type { GameState, Id, QuestionState, Settings, Song, Team } from '../types'

export function emptyGame(): GameState {
  return {
    active: false,
    mode: 'single',
    scores: {},
    usedSongIds: [],
    turnIndex: 0,
    current: null,
    log: [],
    logSeq: 0,
    undoStack: [],
    winnerTeamId: null,
    winnerDismissed: false,
    finished: false,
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

/** 공 뽑기 연출에 넣는 공의 최대 개수 (칸에 곡이 더 많으면 뽑힌 곡 + 랜덤으로 골라 넣는다) */
export const DRAW_MAX_BALLS = 15

/**
 * "랜덤 뽑기"를 하면 지금 곡을 어떻게 할지.
 * 들려줬거나 정답을 본 곡은 관객이 이미 들었으니 이번 게임에서 빼고(넘김),
 * 아직 안 들려준 곡은 다시 뽑힐 수 있게 후보에 넣는다.
 */
export function spendsCurrent(q: QuestionState): boolean {
  return q.revealed || hasPlayed(q)
}

/** 지금 문제의 점수: 결과가 났으면 받은 점수, 아니면 정답 점수 (몇 초를 들었는지와 상관없다) */
export function questionPoints(pointsPerAnswer: number, q: QuestionState | null): number {
  if (!q) return 0
  if (q.result) return q.result.points
  return pointsPerAnswer
}

/** 한 번이라도 소리를 들려줬는지 (예전 저장 상태에는 played가 없어서 tier로도 본다) */
export function hasPlayed(q: QuestionState): boolean {
  return !!q.played || q.tier >= 0
}

/** 팀 점수 (점수표는 평범한 객체라 toString 같은 상속된 값은 무시한다) */
export function scoreOf(scores: Record<Id, number>, teamId: Id): number {
  return Object.hasOwn(scores, teamId) ? scores[teamId] : 0
}

export function turnTeam(teams: Team[], turnIndex: number): Team | null {
  if (!teams.length) return null
  return teams[((turnIndex % teams.length) + teams.length) % teams.length]
}

/**
 * 팀 목록이 바뀐 뒤(삭제·순서 바꾸기·추가) 같은 팀을 가리키는 차례 번호.
 * 그 팀이 삭제됐으면 원래 순서에서 그다음 팀(= 그 자리를 이어받는 팀)으로.
 */
export function remapTurnIndex(before: Team[], after: Team[], turnIndex: number): number {
  const was = turnTeam(before, turnIndex)
  if (!was || !after.length) return 0
  const at = after.findIndex((t) => t.id === was.id)
  if (at >= 0) return at
  const from = before.findIndex((t) => t.id === was.id)
  for (let k = 1; k < before.length; k++) {
    const next = before[(from + k) % before.length]
    const j = after.findIndex((t) => t.id === next.id)
    if (j >= 0) return j
  }
  return 0
}

/** 우승 목표 점수 (진행자가 끝내는 규칙이면 목표가 없어서 null) */
export function targetOf(settings: Pick<Settings, 'winRule' | 'targetScore'>): number | null {
  return settings.winRule === 'host' ? null : settings.targetScore
}

/**
 * 우승 팀 판정. 지금 우승 팀이 아직 목표 점수 이상이면 그대로,
 * 아니면 목표 점수 이상인 팀 중 점수가 가장 높은 팀 (동점이면 prefer, 그다음은 팀 순서). 없으면 null.
 * 목표가 없으면(target null: 진행자가 끝내는 규칙) 늘 null.
 */
export function pickWinner(
  teams: Team[],
  scores: Record<Id, number>,
  target: number | null,
  current: Id | null,
  prefer?: Id,
): Id | null {
  if (target == null) return null
  if (current && teams.some((t) => t.id === current) && scoreOf(scores, current) >= target) return current
  let best: Id | null = null
  let bestScore = -Infinity
  for (const t of teams) {
    const v = scoreOf(scores, t.id)
    if (v < target) continue
    if (v > bestScore || (v === bestScore && t.id === prefer)) {
      best = t.id
      bestScore = v
    }
  }
  return best
}

/** 1위 팀들 (점수가 0보다 클 때만). 팀 순서대로. */
export function leaderIds(teams: Team[], scores: Record<Id, number>): Set<Id> {
  const max = Math.max(0, ...teams.map((t) => scoreOf(scores, t.id)))
  return new Set(max > 0 ? teams.filter((t) => scoreOf(scores, t.id) === max).map((t) => t.id) : [])
}

type WinnerView = Pick<GameState, 'winnerTeamId' | 'winnerDismissed' | 'finished' | 'current'>

/** 우승 화면이 떠 있는지: 목표 점수 우승 팀이 나왔거나(닫지 않았으면) 진행자가 끝냈고, 문제 창이 닫혀 있을 때 */
export function winnerShowing(s: WinnerView): boolean {
  return !s.current && (!!s.finished || (s.winnerTeamId != null && !s.winnerDismissed))
}

/** 우승 화면에 나오는 팀: 진행자가 끝냈으면 그때 1등 모두(공동 우승), 아니면 목표 점수에 닿은 우승 팀 */
export function shownWinnerIds(teams: Team[], s: Pick<GameState, 'finished' | 'winnerTeamId' | 'scores'>): Id[] {
  if (s.finished) return [...leaderIds(teams, s.scores)]
  return s.winnerTeamId != null ? [s.winnerTeamId] : []
}

/** 팀 순위 (1부터, 동점은 같은 순위) */
export function rankOf(teams: Team[], scores: Record<Id, number>, teamId: Id): number {
  const mine = scoreOf(scores, teamId)
  return 1 + teams.filter((t) => scoreOf(scores, t.id) > mine).length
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
  if (!q.revealed && !hasPlayed(q)) return 'cancel'
  return 'pass'
}
