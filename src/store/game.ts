import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GameMode, GameState, HistoryEntry, Id, QuestionState } from '../types'
import { sendPlayback } from '../sync/playback'
import { useLibrary } from './library'
import { usePlayerStatus } from './playerStatus'
import { appStorage } from './storage'
import { cellPool, closeEffect, emptyGame, pointsForTier, sortClips, type CloseEffect } from './gameLogic'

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

  /** clips[index] 길이만큼 재생 (점수 단계도 그만큼 내려감) */
  playClip(index: number): void
  /** 자유 재생/일시정지 (재생을 시작하면 최저 점수 단계로) */
  togglePlay(): void
  /** 재생 위치 이동 (최저 점수 단계로) */
  seekTo(seconds: number): void
  /** 시작 지점으로 돌아가 멈춤 (점수 변화 없음) */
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

/** 정답 공개 전·결과 전에만 점수 단계를 내린다 */
function lowerTier(q: QuestionState, tier: number): QuestionState {
  if (q.revealed || q.result) return q
  return tier > q.tier ? { ...q, tier } : q
}

function winnerAfter(scores: Record<Id, number>, teamId: Id, current: Id | null): Id | null {
  if (current) return current
  return (scores[teamId] ?? 0) >= libraryNow().settings.targetScore ? teamId : null
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      ...emptyGame(),

      startNewGame(mode) {
        sendPlayback({ type: 'pause' })
        set({ ...emptyGame(), active: true, mode })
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
          current: { songId: song.id, genreId, eraId, tier: -1, revealed: false, result: null, seq },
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
          current: { songId: song.id, genreId: q.genreId, eraId: q.eraId, tier: -1, revealed: false, result: null, seq },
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
        const clips = sortClips(libraryNow().settings.clips)
        const clip = clips[index]
        if (!clip) return
        set({ current: lowerTier(q, index) })
        sendPlayback({ type: 'clip', seconds: clip.seconds })
      },

      togglePlay() {
        const q = get().current
        if (!q) return
        const st = usePlayerStatus.getState().state
        const starting = st !== 'playing' && st !== 'buffering'
        if (starting) {
          const last = sortClips(libraryNow().settings.clips).length - 1
          set({ current: lowerTier(q, last) })
        }
        sendPlayback({ type: 'toggle' })
      },

      seekTo(seconds) {
        const q = get().current
        if (!q) return
        const last = sortClips(libraryNow().settings.clips).length - 1
        set({ current: lowerTier(q, last) })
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
        const points = teamId === 'none' ? 0 : pointsForTier(lib.settings.clips, q.tier)
        const scores = { ...s.scores }
        let winner = s.winnerTeamId
        if (teamId !== 'none') {
          scores[teamId] = (scores[teamId] ?? 0) + points
          winner = winnerAfter(scores, teamId, s.winnerTeamId)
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
        const scores = { ...s.scores, [teamId]: (s.scores[teamId] ?? 0) + delta }
        const winner = delta > 0 ? winnerAfter(scores, teamId, s.winnerTeamId) : s.winnerTeamId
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
        if (entry.teamId !== 'none') scores[entry.teamId] = (scores[entry.teamId] ?? 0) - entry.points
        let current = s.current
        if (entry.kind === 'answer' && current && current.songId === entry.songId && current.result) {
          current = { ...current, result: null }
        }
        set({
          scores,
          current,
          history: s.history.slice(0, -1),
          turnIndex: entry.turnBefore,
          winnerTeamId: entry.winnerBefore,
          winnerDismissed: entry.winnerBefore ? s.winnerDismissed : false,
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
