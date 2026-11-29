import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GameMode, GameState, HistoryEntry, Id, QuestionState } from '../types'
import { sendPlayback } from '../sync/playback'
import { isAudienceWindow } from '../sync/role'
import { useLibrary } from './library'
import { usePlayerStatus } from './playerStatus'
import { appStorage } from './storage'
import { cellPool, closeEffect, emptyGame, pickWinner, remapTurnIndex, scoreOf, type CloseEffect } from './gameLogic'

export type OpenResult = 'ok' | 'empty' | 'busy'

interface GameActions {
  /** 점수·진행을 지우고 새 게임 시작 */
  startNewGame(mode: GameMode): void
  /** 진행 중인 게임을 이어서 (모드만 바꿀 수 있음) */
  resumeGame(mode?: GameMode): void
  setMode(mode: GameMode): void

  /** 칸을 골라 남은 곡 중 하나를 랜덤으로 연다 */
  openCell(genreId: Id, eraId: Id): OpenResult
  /** 같은 칸에서 다른 곡을 다시 뽑는다 (지금 곡은 이번 게임에서 제외) */
  rerollQuestion(): OpenResult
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

  reveal(): void
  /** 맞힌 팀 결정 ('none' = 아무도 못 맞힘). 점수·차례·우승을 바로 반영한다. */
  award(teamId: Id | 'none'): void
  adjustScore(teamId: Id, delta: number): void
  /** 마지막 점수 되돌리기 */
  undo(): HistoryEntry | null
  dismissWinner(): void
}

export type GameStore = GameState & GameActions

function libraryNow() {
  return useLibrary.getState()
}

function pickRandom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]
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
  return pickWinner(teams, scores, settings.targetScore, current, prefer)
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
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

      openCell(genreId, eraId) {
        const s = get()
        if (s.current) return 'busy'
        const pool = cellPool(libraryNow().songs, s.usedSongIds, genreId, eraId)
        if (!pool.length) return 'empty'
        const song = pickRandom(pool)
        const seq = s.questionSeq + 1
        set({
          questionSeq: seq,
          usedSongIds: [...s.usedSongIds, song.id],
          current: { songId: song.id, genreId, eraId, tier: -1, played: false, revealed: false, result: null, seq },
        })
        return 'ok'
      },

      rerollQuestion() {
        const s = get()
        const q = s.current
        if (!q || q.result) return 'busy'
        const pool = cellPool(libraryNow().songs, s.usedSongIds, q.genreId, q.eraId)
        if (!pool.length) return 'empty'
        sendPlayback({ type: 'pause' })
        const song = pickRandom(pool)
        const seq = s.questionSeq + 1
        set({
          questionSeq: seq,
          usedSongIds: [...s.usedSongIds, song.id],
          current: {
            songId: song.id,
            genreId: q.genreId,
            eraId: q.eraId,
            tier: -1,
            played: false,
            revealed: false,
            result: null,
            seq,
          },
        })
        return 'ok'
      },

      dismissQuestion() {
        const s = get()
        const q = s.current
        const effect = closeEffect(q)
        if (!q) return effect
        sendPlayback({ type: 'pause' })
        if (effect === 'pass') {
          get().award('none')
        } else if (effect === 'cancel') {
          set({ usedSongIds: s.usedSongIds.filter((id) => id !== q.songId) })
        }
        set({ current: null })
        return effect
      },

      playClip(index) {
        const q = get().current
        if (!q) return
        const seconds = libraryNow().settings.clipSeconds[index]
        if (!seconds) return
        set({ current: markPlayed(q, index) })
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
          set({ current: markPlayed(q, null) })
          sendPlayback({ type: 'play' })
        } else {
          sendPlayback({ type: 'pause' })
        }
      },

      seekTo(seconds) {
        const q = get().current
        if (!q) return
        set({ current: markPlayed(q, null) })
        sendPlayback({ type: 'seek', to: seconds })
      },

      toStart() {
        if (get().current) sendPlayback({ type: 'toStart' })
      },

      stopPlayback() {
        sendPlayback({ type: 'pause' })
      },

      reveal() {
        const q = get().current
        if (q && !q.revealed) set({ current: { ...q, revealed: true } })
      },

      award(teamId) {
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
        const entry: HistoryEntry = {
          kind: 'answer',
          teamId,
          points,
          songId: q.songId,
          turnBefore: s.turnIndex,
          winnerBefore: s.winnerTeamId,
        }
        set({
          scores,
          current: { ...q, revealed: true, result: { teamId, points } },
          history: [...s.history, entry],
          turnIndex: (s.turnIndex + 1) % Math.max(1, lib.teams.length),
          winnerTeamId: winner,
          winnerDismissed: winner !== s.winnerTeamId ? false : s.winnerDismissed,
          lastScoreEvent:
            teamId !== 'none' && points !== 0
              ? { nonce: (s.lastScoreEvent?.nonce ?? 0) + 1, teamId, delta: points }
              : s.lastScoreEvent,
        })
      },

      adjustScore(teamId, delta) {
        const s = get()
        if (!delta) return
        const scores = { ...s.scores, [teamId]: scoreOf(s.scores, teamId) + delta }
        // 빼는 쪽도 다시 판정한다: 잘못 준 점수를 −100으로 고치면 우승이 풀리고, 다음 진짜 우승 때 다시 우승 화면이 뜬다
        const winner = winnerFor(scores, s.winnerTeamId, teamId)
        set({
          scores,
          history: [
            ...s.history,
            { kind: 'adjust', teamId, points: delta, songId: null, turnBefore: s.turnIndex, winnerBefore: s.winnerTeamId },
          ],
          winnerTeamId: winner,
          winnerDismissed: winner !== s.winnerTeamId ? false : s.winnerDismissed,
          lastScoreEvent: { nonce: (s.lastScoreEvent?.nonce ?? 0) + 1, teamId, delta },
        })
      },

      undo() {
        const s = get()
        const entry = s.history[s.history.length - 1]
        if (!entry) return null
        const scores = { ...s.scores }
        if (entry.teamId !== 'none') scores[entry.teamId] = scoreOf(scores, entry.teamId) - entry.points
        let current = s.current
        // 그 문제가 아직 열려 있을 때만 결과를 지우고 차례도 되돌린다.
        // 이미 닫힌 문제는 다시 풀 수 없으니(이미 나온 곡) 차례는 넘어간 그대로 두고 점수만 되돌린다.
        // 점수 조정(adjust)은 원래 차례를 바꾸지 않았으므로 차례를 건드리지 않는다.
        const reopen = entry.kind === 'answer' && !!current && current.songId === entry.songId && !!current.result
        if (reopen && current) current = { ...current, result: null }
        const winner = winnerFor(scores, entry.winnerBefore)
        set({
          scores,
          current,
          history: s.history.slice(0, -1),
          turnIndex: reopen ? entry.turnBefore : s.turnIndex,
          winnerTeamId: winner,
          winnerDismissed: winner && winner === s.winnerTeamId ? s.winnerDismissed : false,
          lastScoreEvent:
            entry.teamId !== 'none' && entry.points !== 0
              ? { nonce: (s.lastScoreEvent?.nonce ?? 0) + 1, teamId: entry.teamId, delta: -entry.points }
              : s.lastScoreEvent,
        })
        return entry
      },

      dismissWinner() {
        set({ winnerDismissed: true })
      },
    }),
    {
      name: 'introquiz:game:v2',
      version: 1,
      storage: appStorage,
      partialize: (s): GameState => ({
        active: s.active,
        mode: s.mode,
        scores: s.scores,
        usedSongIds: s.usedSongIds,
        turnIndex: s.turnIndex,
        current: s.current,
        history: s.history,
        winnerTeamId: s.winnerTeamId,
        winnerDismissed: s.winnerDismissed,
        lastScoreEvent: s.lastScoreEvent,
        questionSeq: s.questionSeq,
      }),
    },
  ),
)

/*
 * 게임 밖에서 바뀌는 것에 게임 상태를 맞춘다. 게임 화면 창(audience)은 진행자 창의 상태를
 * 그대로 받아 보여주기만 하므로 여기서 고치지 않는다 (진행자 창이 고친 상태가 온다).
 */
if (!isAudienceWindow) {
  // 설정에서 팀을 지우거나 순서를 바꾸면 차례가 같은 팀에 남게, 목표 점수가 바뀌면 우승 팀을 다시 판정
  useLibrary.subscribe((lib, prev) => {
    const teamsChanged = lib.teams !== prev.teams
    if (!teamsChanged && lib.settings.targetScore === prev.settings.targetScore) return
    // (저장된 값 불러오기는 두 store를 만들 때 이미 끝났다: localStorage는 동기)
    const g = useGame.getState()
    if (!g.active) return
    const patch: Partial<GameState> = {}
    if (teamsChanged) {
      const turnIndex = remapTurnIndex(prev.teams, lib.teams, g.turnIndex)
      if (turnIndex !== g.turnIndex) patch.turnIndex = turnIndex
      // 되돌리기로 돌아갈 차례도 같은 팀을 가리키게
      let historyChanged = false
      const history = g.history.map((h) => {
        const turnBefore = remapTurnIndex(prev.teams, lib.teams, h.turnBefore)
        if (turnBefore === h.turnBefore) return h
        historyChanged = true
        return { ...h, turnBefore }
      })
      if (historyChanged) patch.history = history
    }
    // 우승 팀이 삭제됐거나 목표 아래가 됐으면 풀고, 우승 팀이 없는데 목표를 넘은 팀이 있으면 그 팀이 우승
    const winner = pickWinner(lib.teams, g.scores, lib.settings.targetScore, g.winnerTeamId)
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

/** 게임 상태만 꺼낸다 (동기화 메시지용) */
export function gameSnapshot(): GameState {
  const s = useGame.getState()
  return {
    active: s.active,
    mode: s.mode,
    scores: s.scores,
    usedSongIds: s.usedSongIds,
    turnIndex: s.turnIndex,
    current: s.current,
    history: s.history,
    winnerTeamId: s.winnerTeamId,
    winnerDismissed: s.winnerDismissed,
    lastScoreEvent: s.lastScoreEvent,
    questionSeq: s.questionSeq,
  }
}
