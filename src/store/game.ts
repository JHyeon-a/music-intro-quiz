import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  DrawState,
  GameCore,
  GameMode,
  GameState,
  Id,
  LogEntry,
  QuestionState,
  Song,
  SyncedGameState,
  UndoEntry,
  UndoKind,
} from '../types'
import { sendPlayback } from '../sync/playback'
import { isAudienceWindow } from '../sync/role'
import { useLibrary } from './library'
import { usePlayerStatus } from './playerStatus'
import { appStorage } from './storage'
import {
  DRAW_MAX_BALLS,
  cellPool,
  closeEffect,
  emptyGame,
  leaderIds,
  pickWinner,
  remapTurnIndex,
  scoreOf,
  spendsCurrent,
  targetOf,
  turnTeam,
  type CloseEffect,
} from './gameLogic'

export type OpenResult = 'ok' | 'empty' | 'busy'

export interface OpenOptions {
  /** 뽑을 곡이 여러 개면 공 뽑기 연출을 보여 준다 (움직임 줄이기면 끈다) */
  draw?: boolean
}

export interface RerollOptions extends OpenOptions {
  /** 지금 곡을 후보에서 빼고 넘김으로 남긴다 (재생할 수 없는 영상일 때) */
  discard?: boolean
}

/** undo()가 알려 주는 것: 무엇을 되돌렸는지, 문제 창이 다시 열렸는지·닫혔는지 */
export interface UndoResult {
  kind: UndoKind
  label: string
  reopened: boolean
  closed: boolean
}

interface GameActions {
  /** 점수·진행을 지우고 새 게임 시작 */
  startNewGame(mode: GameMode): void
  /** 진행 중인 게임을 이어서 (모드만 바꿀 수 있음) */
  resumeGame(mode?: GameMode): void
  setMode(mode: GameMode): void

  /** 칸을 골라 남은 곡 중 하나를 랜덤으로 연다 */
  openCell(genreId: Id, eraId: Id, opts?: OpenOptions): OpenResult
  /**
   * 랜덤 뽑기: 같은 칸에서 다시 랜덤으로 뽑는다. 아직 안 들려준 지금 곡도 후보에 들어가서 또 나올 수 있다.
   * 들려줬거나 정답을 본 곡(또는 discard)은 이번 게임에서 빼고 기록에 "넘김"으로 남긴다.
   * 더 뽑을 곡이 없으면 'empty'.
   */
  rerollQuestion(opts?: RerollOptions): OpenResult
  /** 공 뽑기 연출을 끝낸다 (시간이 다 됐거나 건너뛰기). seq를 주면 그 문제일 때만. */
  finishDraw(seq?: number): void
  /** 문제 취소: 지금 곡을 다시 뽑힐 수 있게 되돌리고 닫는다 (점수·차례는 그대로) */
  cancelQuestion(): boolean
  /** 문제 창 닫기. 처리 방식은 closeEffect()로 미리 알 수 있다. */
  dismissQuestion(): CloseEffect

  /** settings.clipSeconds[index]초만큼 재생 (그 버튼에 "들었음" 표시) */
  playClip(index: number): void
  /** 자유 재생/일시정지 */
  togglePlay(): void
  /** 재생 위치 이동 */
  seekTo(seconds: number): void
  /** 시작 지점으로 돌아가 멈춤 */
  toStart(): void
  stopPlayback(): void
  /** 광고 미리 넘기기를 기다리지 않는다 (광고가 남아 있으면 재생할 때 소리가 날 수 있다) */
  skipPrep(): void
  /** 지금 곡의 하이라이트를 튼다. 하이라이트를 넣지 않은 곡이면 false. */
  playHighlight(): boolean

  reveal(): void
  /**
   * 맞힌 팀 결정 ('none' = 아무도 못 맞힘). 점수·차례·우승을 바로 반영한다.
   * 누가 맞혔고 그 곡에 하이라이트가 있으면 하이라이트를 튼다.
   */
  award(teamId: Id | 'none'): void
  adjustScore(teamId: Id, delta: number): void
  /** 칸을 고를 차례를 이 팀으로 (게임 중 언제든). 바꿨으면 true */
  setTurn(teamId: Id): boolean
  /** 차례를 다음 팀으로 넘기기 */
  skipTurn(): boolean
  /**
   * 진행 기록: 지난 문제의 맞힌 팀 바꾸기 ('none' = 아무도 못 맞힘).
   * 점수만 옮기고 차례는 건드리지 않는다 (누가 맞혔든 차례는 원래 넘어가므로). 바꿨으면 true.
   */
  reassignAnswer(logId: number, teamId: Id | 'none'): boolean
  /**
   * 진행 기록: 지난 문제·넘긴 곡을 무효로. 받은 점수를 취소하고 곡을 다시 뽑힐 수 있게 한다.
   * 차례는 그대로. 했으면 true.
   */
  voidEntry(logId: number): boolean
  /** 마지막으로 한 일 하나를 되돌린다 (칸 열기·다른 곡 뽑기·문제 취소·정답 처리·점수 조정 등) */
  undo(): UndoResult | null
  /**
   * 게임 끝내기: 지금 1등(동점이면 모두)을 우승으로 우승 화면을 띄운다.
   * 열린 문제가 있거나 점수를 딴 팀이 없으면 false. 우승 화면의 '계속하기'(dismissWinner)로 이어서 할 수 있다.
   */
  finishGame(): boolean
  /** 우승 화면 닫고 계속하기 (진행자가 끝낸 게임이면 끝내기를 푼다) */
  dismissWinner(): void
}

export type GameStore = GameState & GameActions

/** 되돌리기는 최근 30개까지 */
const UNDO_LIMIT = 30

function libraryNow() {
  return useLibrary.getState()
}

function pickRandom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 공 뽑기 연출: 후보가 둘 이상이고 연출을 켰을 때만. 공이 너무 많으면 뽑힌 곡 + 랜덤으로 골라 넣는다. */
function drawFor(pool: Song[], picked: Song, enabled: boolean): DrawState | null {
  if (!enabled || pool.length < 2) return null
  const others = shuffled(pool.filter((s) => s.id !== picked.id)).slice(0, DRAW_MAX_BALLS - 1)
  return { songIds: shuffled([picked.id, ...others.map((s) => s.id)]) }
}

/** 새로 연 문제 (공 뽑기 연출 포함) */
function freshQuestion(song: Song, genreId: Id, eraId: Id, seq: number, draw: DrawState | null): QuestionState {
  return { songId: song.id, genreId, eraId, tier: -1, played: false, revealed: false, result: null, seq, draw }
}

/** 문제를 진행하기 시작하면(재생·정답 공개 등) 공 뽑기 연출은 바로 끝낸다 */
function settled(q: QuestionState): QuestionState {
  return q.draw ? { ...q, draw: null } : q
}

/** 그 곡의 하이라이트 지점 (넣지 않았으면 null) */
function highlightOf(songId: Id): number | null {
  return libraryNow().songs.find((x) => x.id === songId)?.highlight ?? null
}

/**
 * 재생 기록: 재생 버튼이면 그 번호까지 "들었음", 자유 재생·위치 이동이면 들려줬다는 표시만.
 * (점수와는 상관없다. 들려준 문제를 닫으면 "아무도 못 맞힘"으로 처리할지 묻는 데 쓴다)
 */
function markPlayed(q: QuestionState, clipIndex: number | null): QuestionState {
  const tier = clipIndex != null && clipIndex > q.tier ? clipIndex : q.tier
  if (tier === q.tier && q.played) return q
  return { ...q, tier, played: true }
}

/** 점수가 바뀐 뒤의 우승 팀 (지금 우승 팀이 목표 아래로 내려가면 풀리고, 목표를 넘은 다른 팀이 있으면 그 팀) */
function winnerFor(scores: Record<Id, number>, current: Id | null, prefer?: Id): Id | null {
  const { teams, settings } = libraryNow()
  return pickWinner(teams, scores, targetOf(settings), current, prefer)
}

function teamName(teamId: Id): string {
  return libraryNow().teams.find((t) => t.id === teamId)?.name ?? '삭제된 팀'
}

function cellName(genreId: Id, eraId: Id): string {
  const { genres, eras } = libraryNow().settings
  const g = genres.find((x) => x.id === genreId)?.name ?? '장르'
  const e = eras.find((x) => x.id === eraId)?.name ?? '연도'
  return `${g} · ${e}`
}

function signed(n: number): string {
  return n >= 0 ? `+${n}` : `−${Math.abs(n)}`
}

/**
 * 되돌리기로 돌아갈 지금 상태 (상태는 늘 새 객체로 바꾸므로 참조만 담아도 안전하다).
 * changedLogId: 이 일이 고치는 기록 줄 (그 줄의 지금 모습을 남겨 둔다)
 */
function coreOf(s: GameState, changedLogId?: number): GameCore {
  return {
    scores: s.scores,
    usedSongIds: s.usedSongIds,
    turnIndex: s.turnIndex,
    turnTeamId: turnTeam(libraryNow().teams, s.turnIndex)?.id ?? null,
    current: s.current,
    logLength: s.log.length,
    logEntryBefore: changedLogId != null ? (s.log.find((x) => x.id === changedLogId) ?? null) : null,
    winnerTeamId: s.winnerTeamId,
    winnerDismissed: s.winnerDismissed,
  }
}

function withUndo(s: GameState, kind: UndoKind, label: string, songId: Id | null, changedLogId?: number): UndoEntry[] {
  const entry: UndoEntry = { kind, label, songId, before: coreOf(s, changedLogId) }
  return [...s.undoStack.slice(-(UNDO_LIMIT - 1)), entry]
}

/** 되돌린 뒤의 기록: 그 뒤에 붙은 줄을 떼고, 고친 줄은 원래 모습으로 */
function restoredLog(live: LogEntry[], before: GameCore): LogEntry[] {
  let log = live.length > before.logLength ? live.slice(0, before.logLength) : live
  const old = before.logEntryBefore
  if (old) log = log.map((x) => (x.id === old.id ? old : x))
  return log
}

function songLog(
  s: GameState,
  kind: 'answer' | 'skip',
  q: QuestionState,
  teamId: Id | 'none',
  points: number,
): LogEntry {
  const song = libraryNow().songs.find((x) => x.id === q.songId)
  return {
    id: s.logSeq + 1,
    kind,
    teamId,
    points,
    songId: q.songId,
    title: song?.title ?? '',
    artist: song?.artist ?? '',
    genreId: q.genreId,
    eraId: q.eraId,
    revealed: q.revealed,
    voided: false,
  }
}

/** 되돌린 문제 상태: 되돌린 뒤에도 이미 본 정답과 들려준 표시는 남긴다 (관객이 이미 봤으니까) */
function restoredQuestion(kind: UndoKind, before: QuestionState, live: QuestionState | null): QuestionState {
  let q = before
  if (live && live.songId === before.songId && live.seq === before.seq) {
    q = {
      ...q,
      tier: Math.max(q.tier, live.tier),
      played: !!(q.played || live.played),
      revealed: q.revealed || live.revealed,
    }
  }
  // 정답 처리는 늘 정답을 공개하므로, 그걸 되돌려도 공개된 채로 둔다
  if (kind === 'award') q = { ...q, revealed: true }
  // 공 뽑기 연출은 다시 보여 주지 않는다
  return settled(q)
}

/** 문제 창을 바꾸는 일 (되돌리면 문제 창도 그때로) */
const QUESTION_KINDS = new Set<UndoKind>(['open', 'reroll', 'cancel', 'award', 'pass'])

export const useGame = create<GameStore>()(
  persist(
    (set, get) => {
      /** 맞힌 팀 결정 (close면 결과를 띄우지 않고 바로 닫는다: 들려준 문제를 그냥 닫을 때) */
      const resolve = (teamId: Id | 'none', close: boolean) => {
        const s = get()
        const q = s.current
        if (!q || q.result) return
        const lib = libraryNow()
        const points = teamId === 'none' ? 0 : lib.settings.pointsPerAnswer
        const scores = { ...s.scores }
        let winner = s.winnerTeamId
        if (teamId !== 'none') {
          scores[teamId] = scoreOf(scores, teamId) + points
          winner = winnerFor(scores, s.winnerTeamId, teamId)
        }
        const label = teamId === 'none' ? '아무도 못 맞힘 처리' : `정답 처리 (${teamName(teamId)} +${points}점)`
        set({
          scores,
          current: close ? null : { ...q, revealed: true, result: { teamId, points }, draw: null },
          log: [...s.log, songLog(s, 'answer', q, teamId, points)],
          logSeq: s.logSeq + 1,
          turnIndex: (s.turnIndex + 1) % Math.max(1, lib.teams.length),
          winnerTeamId: winner,
          winnerDismissed: winner !== s.winnerTeamId ? false : s.winnerDismissed,
          lastScoreEvent:
            teamId !== 'none' && points !== 0
              ? { nonce: (s.lastScoreEvent?.nonce ?? 0) + 1, teamId, delta: points }
              : s.lastScoreEvent,
          // 그냥 닫으면서 처리(pass)한 건 정답을 보여 준 적이 없으니, 되돌려도 정답을 공개하지 않는다
          undoStack: withUndo(s, close ? 'pass' : 'award', label, q.songId),
        })
      }

      return {
        ...emptyGame(),

        startNewGame(mode) {
          sendPlayback({ type: 'pause' })
          // 문제 번호는 게임이 바뀌어도 이어서 센다 (같은 번호면 정답 공개 효과가 안 터진다)
          set({ ...emptyGame(), active: true, mode, questionSeq: get().questionSeq })
        },
        resumeGame(mode) {
          set((s) => ({ active: true, mode: mode ?? s.mode }))
        },
        setMode(mode) {
          set({ mode })
        },

        openCell(genreId, eraId, { draw = false } = {}) {
          const s = get()
          if (s.current) return 'busy'
          const pool = cellPool(libraryNow().songs, s.usedSongIds, genreId, eraId)
          if (!pool.length) return 'empty'
          const song = pickRandom(pool)
          const seq = s.questionSeq + 1
          set({
            questionSeq: seq,
            usedSongIds: [...s.usedSongIds, song.id],
            current: freshQuestion(song, genreId, eraId, seq, drawFor(pool, song, draw)),
            undoStack: withUndo(s, 'open', `칸 열기 (${cellName(genreId, eraId)})`, song.id),
          })
          return 'ok'
        },

        rerollQuestion({ draw = false, discard = false } = {}) {
          const s = get()
          const q = s.current
          if (!q || q.result) return 'busy'
          const songs = libraryNow().songs
          // 들려줬거나 정답을 봤거나 재생할 수 없는(지워진) 곡은 이번 게임에서 뺀다. 아니면 지금 곡도 다시 후보로.
          const spend = discard || spendsCurrent(q) || !songs.some((x) => x.id === q.songId)
          const used = spend ? s.usedSongIds : s.usedSongIds.filter((id) => id !== q.songId)
          const pool = cellPool(songs, used, q.genreId, q.eraId)
          // 후보가 지금 곡 하나뿐이면 다시 뽑아도 같은 곡이라 뽑을 게 없다
          if (!pool.length || (!spend && pool.length < 2)) return 'empty'
          sendPlayback({ type: 'pause' })
          const song = pickRandom(pool)
          const seq = s.questionSeq + 1
          set({
            questionSeq: seq,
            usedSongIds: [...used, song.id],
            current: freshQuestion(song, q.genreId, q.eraId, seq, drawFor(pool, song, draw)),
            ...(spend ? { log: [...s.log, songLog(s, 'skip', q, 'none', 0)], logSeq: s.logSeq + 1 } : {}),
            undoStack: withUndo(s, 'reroll', '랜덤 뽑기', q.songId),
          })
          return 'ok'
        },

        finishDraw(seq) {
          const q = get().current
          if (!q?.draw || (seq != null && q.seq !== seq)) return
          set({ current: settled(q) })
        },

        cancelQuestion() {
          const s = get()
          const q = s.current
          if (!q || q.result) return false
          sendPlayback({ type: 'pause' })
          set({
            current: null,
            usedSongIds: s.usedSongIds.filter((id) => id !== q.songId),
            undoStack: withUndo(s, 'cancel', `문제 취소 (${cellName(q.genreId, q.eraId)})`, q.songId),
          })
          return true
        },

        dismissQuestion() {
          const q = get().current
          const effect = closeEffect(q)
          if (!q) return effect
          sendPlayback({ type: 'pause' })
          if (effect === 'close') set({ current: null })
          else if (effect === 'cancel') get().cancelQuestion()
          else resolve('none', true)
          return effect
        },

        playClip(index) {
          const q = get().current
          if (!q) return
          const seconds = libraryNow().settings.clipSeconds[index]
          if (!seconds) return
          set({ current: settled(markPlayed(q, index)) })
          sendPlayback({ type: 'clip', seconds })
        },

        togglePlay() {
          const q = get().current
          if (!q) return
          // 누른 순간 보이는 상태로 한 번만 정하고, 플레이어 창에는 그 결정을 그대로 보낸다
          // (진행자 화면에서는 상태가 조금 늦게 오므로 받는 창이 다시 판단하면 어긋날 수 있다)
          const st = usePlayerStatus.getState().state
          const starting = st !== 'playing' && st !== 'buffering'
          if (starting) {
            set({ current: settled(markPlayed(q, null)) })
            sendPlayback({ type: 'play' })
          } else {
            sendPlayback({ type: 'pause' })
          }
        },

        seekTo(seconds) {
          const q = get().current
          if (!q) return
          set({ current: settled(markPlayed(q, null)) })
          sendPlayback({ type: 'seek', to: seconds })
        },

        toStart() {
          if (get().current) sendPlayback({ type: 'toStart' })
        },

        stopPlayback() {
          sendPlayback({ type: 'pause' })
        },

        skipPrep() {
          if (get().current) sendPlayback({ type: 'skipPrep' })
        },

        playHighlight() {
          const q = get().current
          if (!q) return false
          const at = highlightOf(q.songId)
          if (at == null) return false
          sendPlayback({ type: 'highlight', at, seconds: libraryNow().settings.highlightSeconds })
          return true
        },

        reveal() {
          const q = get().current
          if (q && !q.revealed) set({ current: { ...q, revealed: true, draw: null } })
        },

        award(teamId) {
          const before = get().current
          resolve(teamId, false)
          // 누가 맞혔으면 그 곡의 하이라이트를 틀어 준다 (넣어 둔 곡만)
          if (teamId !== 'none' && before && !before.result && get().current?.result) get().playHighlight()
        },

        adjustScore(teamId, delta) {
          const s = get()
          if (!delta) return
          const scores = { ...s.scores, [teamId]: scoreOf(s.scores, teamId) + delta }
          // 빼는 쪽도 다시 판정한다: 잘못 준 점수를 빼서 고치면 우승이 풀리고, 다음 진짜 우승 때 다시 우승 화면이 뜬다
          const winner = winnerFor(scores, s.winnerTeamId, teamId)
          const entry: LogEntry = {
            id: s.logSeq + 1,
            kind: 'adjust',
            teamId,
            points: delta,
            songId: null,
            title: '',
            artist: '',
            genreId: null,
            eraId: null,
            revealed: true,
            voided: false,
          }
          set({
            scores,
            log: [...s.log, entry],
            logSeq: s.logSeq + 1,
            winnerTeamId: winner,
            winnerDismissed: winner !== s.winnerTeamId ? false : s.winnerDismissed,
            lastScoreEvent: { nonce: (s.lastScoreEvent?.nonce ?? 0) + 1, teamId, delta },
            undoStack: withUndo(s, 'adjust', `점수 조정 (${teamName(teamId)} ${signed(delta)}점)`, null),
          })
        },

        setTurn(teamId) {
          const s = get()
          const teams = libraryNow().teams
          const index = teams.findIndex((t) => t.id === teamId)
          if (index < 0 || turnTeam(teams, s.turnIndex)?.id === teamId) return false
          set({ turnIndex: index, undoStack: withUndo(s, 'turn', `차례 바꾸기 (${teams[index].name})`, null) })
          return true
        },

        skipTurn() {
          const teams = libraryNow().teams
          if (teams.length < 2) return false
          const s = get()
          const next = teams[(((s.turnIndex + 1) % teams.length) + teams.length) % teams.length]
          return get().setTurn(next.id)
        },

        reassignAnswer(logId, teamId) {
          const s = get()
          const e = s.log.find((x) => x.id === logId)
          if (!e || e.kind !== 'answer' || e.voided || e.teamId === teamId) return false
          if (teamId !== 'none' && !libraryNow().teams.some((t) => t.id === teamId)) return false
          const scores = { ...s.scores }
          if (e.teamId !== 'none') scores[e.teamId] = scoreOf(scores, e.teamId) - e.points
          // 원래 점수가 있었으면 그 점수 그대로 옮기고, 못 맞힘이었으면 지금 정답 점수
          const points = teamId === 'none' ? 0 : e.points > 0 ? e.points : libraryNow().settings.pointsPerAnswer
          if (teamId !== 'none') scores[teamId] = scoreOf(scores, teamId) + points
          const current =
            s.current?.result && s.current.songId === e.songId
              ? { ...s.current, result: { teamId, points } }
              : s.current
          const winner = winnerFor(scores, s.winnerTeamId, teamId === 'none' ? undefined : teamId)
          const from = e.teamId === 'none' ? '못 맞힘' : teamName(e.teamId)
          const to = teamId === 'none' ? '못 맞힘' : teamName(teamId)
          const nonce = (s.lastScoreEvent?.nonce ?? 0) + 1
          set({
            scores,
            current,
            log: s.log.map((x) => (x.id === logId ? { ...x, teamId, points } : x)),
            winnerTeamId: winner,
            winnerDismissed: winner !== s.winnerTeamId ? false : s.winnerDismissed,
            lastScoreEvent:
              teamId !== 'none'
                ? { nonce, teamId, delta: points }
                : e.teamId !== 'none' && e.points
                  ? { nonce, teamId: e.teamId, delta: -e.points }
                  : s.lastScoreEvent,
            undoStack: withUndo(s, 'reassign', `맞힌 팀 바꾸기 (${from} → ${to})`, e.songId, logId),
          })
          return true
        },

        voidEntry(logId) {
          const s = get()
          const e = s.log.find((x) => x.id === logId)
          if (!e || e.voided || (e.kind !== 'answer' && e.kind !== 'skip')) return false
          const scores = { ...s.scores }
          const lost = e.kind === 'answer' && e.teamId !== 'none' ? e.points : 0
          if (lost && e.teamId !== 'none') scores[e.teamId] = scoreOf(scores, e.teamId) - lost
          // 그 문제의 결과 창이 아직 떠 있으면 닫는다 (다시 뽑힐 곡이 열린 채 남지 않게)
          const current = s.current && s.current.songId === e.songId ? null : s.current
          if (current !== s.current) sendPlayback({ type: 'pause' })
          const winner = winnerFor(scores, s.winnerTeamId)
          const name = e.title ? `'${e.title}'` : '곡'
          set({
            scores,
            current,
            usedSongIds: e.songId ? s.usedSongIds.filter((id) => id !== e.songId) : s.usedSongIds,
            log: s.log.map((x) => (x.id === logId ? { ...x, voided: true } : x)),
            winnerTeamId: winner,
            winnerDismissed: winner !== s.winnerTeamId ? false : s.winnerDismissed,
            lastScoreEvent:
              lost && e.teamId !== 'none'
                ? { nonce: (s.lastScoreEvent?.nonce ?? 0) + 1, teamId: e.teamId, delta: -lost }
                : s.lastScoreEvent,
            undoStack: withUndo(s, 'void', lost ? `문제 무효 (${name})` : `곡 되살리기 (${name})`, e.songId, logId),
          })
          return true
        },

        undo() {
          const s = get()
          const entry = s.undoStack[s.undoStack.length - 1]
          if (!entry) return null
          const lib = libraryNow()
          const b = entry.before

          // 문제 창: 문제를 바꾼 일이면 그때 문제로 (그 곡이 그사이 지워졌으면 닫힌 채로), 아니면 지금 그대로
          let current = s.current
          // 무효 처리는 그 곡의 결과 창이 떠 있을 때만 그 창을 닫았으므로, 그 경우에만 다시 연다
          const voidClosedIt = entry.kind === 'void' && !s.current && b.current?.songId === entry.songId
          if (QUESTION_KINDS.has(entry.kind) || voidClosedIt) {
            const exists = b.current && lib.songs.some((x) => x.id === b.current!.songId)
            current = b.current && exists ? restoredQuestion(entry.kind, b.current, s.current) : null
          } else if (entry.kind === 'reassign' && current && b.current && b.current.seq === current.seq) {
            // 맞힌 팀 바꾸기를 되돌리면, 아직 떠 있는 그 문제의 결과도 원래 팀으로
            current = { ...current, result: b.current.result }
          }

          // 차례: 그때 차례였던 팀 (팀 순서가 바뀌었어도 같은 팀)
          const len = lib.teams.length
          const byId = b.turnTeamId ? lib.teams.findIndex((t) => t.id === b.turnTeamId) : -1
          const turnIndex = byId >= 0 ? byId : len ? ((b.turnIndex % len) + len) % len : 0

          const winner = pickWinner(lib.teams, b.scores, targetOf(lib.settings), b.winnerTeamId)

          // 점수판 애니메이션: 가장 크게 바뀐 팀 하나
          let lastScoreEvent = s.lastScoreEvent
          let biggest = 0
          for (const t of lib.teams) {
            const d = scoreOf(b.scores, t.id) - scoreOf(s.scores, t.id)
            if (Math.abs(d) > Math.abs(biggest)) {
              biggest = d
              lastScoreEvent = { nonce: (s.lastScoreEvent?.nonce ?? 0) + 1, teamId: t.id, delta: d }
            }
          }

          // 우승 화면을 닫은 상태: 우승 팀이 지금과 같으면 지금 그대로(이미 닫았으면 다시 안 뜬다),
          // 그때 우승 팀으로 돌아가면 그때 상태, 새로 우승 팀이 생기면 띄운다
          const winnerDismissed = !winner
            ? false
            : winner === s.winnerTeamId
              ? s.winnerDismissed
              : winner === b.winnerTeamId
                ? b.winnerDismissed
                : false

          // 다른 곡으로 바뀌거나, 맞힌 결과가 떠 있어서 하이라이트가 나오고 있을 수 있으면 멈춘다
          const live = s.current
          const highlightOn =
            entry.kind === 'award' &&
            !!live?.result &&
            live.result.teamId !== 'none' &&
            highlightOf(live.songId) != null
          if (live?.songId !== current?.songId || highlightOn) sendPlayback({ type: 'pause' })
          set({
            scores: b.scores,
            usedSongIds: b.usedSongIds,
            turnIndex,
            current,
            log: restoredLog(s.log, b),
            winnerTeamId: winner,
            winnerDismissed,
            lastScoreEvent,
            undoStack: s.undoStack.slice(0, -1),
          })
          return { kind: entry.kind, label: entry.label, reopened: !s.current && !!current, closed: !!s.current && !current }
        },

        finishGame() {
          const s = get()
          if (s.current || s.finished) return false
          if (!leaderIds(libraryNow().teams, s.scores).size) return false
          sendPlayback({ type: 'pause' })
          set({ finished: true })
          return true
        },

        dismissWinner() {
          // 진행자가 끝낸 게임도 '계속하기'로 이어서 한다
          set((s) => ({ winnerDismissed: s.winnerTeamId != null || s.winnerDismissed, finished: false }))
        },
      }
    },
    {
      name: 'introquiz:game:v2',
      version: 3,
      storage: appStorage,
      partialize: (s): GameState => ({
        active: s.active,
        mode: s.mode,
        scores: s.scores,
        usedSongIds: s.usedSongIds,
        turnIndex: s.turnIndex,
        // 공 뽑기 연출은 저장하지 않는다 (새로고침하면 바로 문제로)
        current: s.current && settled(s.current),
        log: s.log,
        logSeq: s.logSeq,
        undoStack: s.undoStack,
        winnerTeamId: s.winnerTeamId,
        winnerDismissed: s.winnerDismissed,
        finished: !!s.finished,
        lastScoreEvent: s.lastScoreEvent,
        questionSeq: s.questionSeq,
      }),
      // 1 → 2: 점수 기록(history)이 진행 기록(log) + 되돌리기(undoStack)로 바뀌었다
      // 2 → 3: 되돌리기 칸이 기록 전체 대신 기록 길이만 기억한다 (예전 되돌리기 기록은 비운다)
      migrate: (persisted, version) => {
        const p = (persisted && typeof persisted === 'object' ? persisted : {}) as Record<string, unknown>
        if (version === 2) return { ...p, undoStack: [] } as unknown as GameState
        if (version >= 3) return p as unknown as GameState
        const history = Array.isArray(p.history) ? (p.history as Record<string, unknown>[]) : []
        const songs = useLibrary.getState().songs
        const log: LogEntry[] = []
        for (const h of history) {
          if (!h || typeof h !== 'object') continue
          const kind = h.kind === 'adjust' ? 'adjust' : 'answer'
          const songId = typeof h.songId === 'string' ? h.songId : null
          const song = songId ? songs.find((x) => x.id === songId) : undefined
          log.push({
            id: log.length + 1,
            kind,
            teamId: typeof h.teamId === 'string' ? h.teamId : 'none',
            points: typeof h.points === 'number' ? h.points : 0,
            songId,
            title: song?.title ?? '',
            artist: song?.artist ?? '',
            genreId: song?.genreId ?? null,
            eraId: song?.eraId ?? null,
            revealed: true,
            voided: false,
          })
        }
        const rest = { ...p }
        delete rest.history
        return { ...rest, log, logSeq: log.length, undoStack: [] } as unknown as GameState
      },
    },
  ),
)

/*
 * 게임 밖에서 바뀌는 것에 게임 상태를 맞춘다. 게임 화면 창(audience)은 진행자 창의 상태를
 * 그대로 받아 보여주기만 하므로 여기서 고치지 않는다 (진행자 창이 고친 상태가 온다).
 */
if (!isAudienceWindow) {
  // 설정에서 팀을 지우거나 순서를 바꾸면 차례가 같은 팀에 남게, 목표 점수·우승 조건이 바뀌면 우승 팀을 다시 판정
  // (되돌리기 기록은 차례를 팀 id로도 기억하므로 따로 고치지 않는다)
  useLibrary.subscribe((lib, prev) => {
    const teamsChanged = lib.teams !== prev.teams
    const target = targetOf(lib.settings)
    if (!teamsChanged && target === targetOf(prev.settings)) return
    // (저장된 값 불러오기는 두 store를 만들 때 이미 끝났다: localStorage는 동기)
    const g = useGame.getState()
    if (!g.active) return
    const patch: Partial<GameState> = {}
    if (teamsChanged) {
      const turnIndex = remapTurnIndex(prev.teams, lib.teams, g.turnIndex)
      if (turnIndex !== g.turnIndex) patch.turnIndex = turnIndex
      // 끝낸 게임에서 점수를 딴 팀이 모두 지워졌으면 우승 화면을 내린다
      if (g.finished && !leaderIds(lib.teams, g.scores).size) patch.finished = false
    }
    // 우승 팀이 삭제됐거나 목표 아래가 됐으면 풀고, 우승 팀이 없는데 목표를 넘은 팀이 있으면 그 팀이 우승
    // (진행자가 끝내는 규칙이면 목표가 없어서 우승 팀도 없다)
    const winner = pickWinner(lib.teams, g.scores, target, g.winnerTeamId)
    if (winner !== g.winnerTeamId) {
      patch.winnerTeamId = winner
      patch.winnerDismissed = false
    }
    if (Object.keys(patch).length) useGame.setState(patch)
  })

  // 문제 번호는 새 게임·초기화(emptyGame) 뒤에도 줄어들지 않게 (게임 화면 창이 같은 번호를 다시 보면 정답 공개 효과가 안 터진다)
  useGame.subscribe((s, prev) => {
    if (s.questionSeq < prev.questionSeq) useGame.setState({ questionSeq: prev.questionSeq })
  })
}

/** 게임 화면 창으로 보낼 게임 상태 (되돌리기 기록은 그 창에 필요 없어서 뺀다) */
export function gameSnapshot(): SyncedGameState {
  const s = useGame.getState()
  return {
    active: s.active,
    mode: s.mode,
    scores: s.scores,
    usedSongIds: s.usedSongIds,
    turnIndex: s.turnIndex,
    current: s.current,
    log: s.log,
    logSeq: s.logSeq,
    winnerTeamId: s.winnerTeamId,
    winnerDismissed: s.winnerDismissed,
    finished: !!s.finished,
    lastScoreEvent: s.lastScoreEvent,
    questionSeq: s.questionSeq,
  }
}
