import { useCallback, useEffect, useMemo, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Id } from '../../../types'
import { playSfx } from '../../../lib/sfx'
import { YT_LOAD_ERROR, type PrepState } from '../../../lib/youtube'
import { useGame } from '../../../store/game'
import { cellInfo, closeEffect, spendsCurrent } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { usePlayerStatus } from '../../../store/playerStatus'
import { toast } from '../../../store/ui'
import { usePresenterConnection } from '../../presenter/connectionStore'
import { undoLast } from '../screen/gameCommands'
import { useScoreVisibility } from '../useScoreVisibility'
import { DRAW_POP_MS, DRAW_TOTAL_MS, isDrawing, playDrawPicked, playOpenSound, skipDraw, stopDrawSound } from './draw'
import { useQuestionShortcuts } from './useQuestionShortcuts'
import { useQuestionView, type QuestionView } from './useQuestionView'

/** 진행자 화면에서 게임 화면(TV) 창의 상태: 연결 안 됨 / 연결됐지만 클릭 전 / 준비됨 (한 화면 모드는 늘 ok) */
export type TvLink = 'off' | 'unarmed' | 'ok'

export interface QuestionActions {
  open: boolean
  view: QuestionView | null
  tv: TvLink
  /** 게임 화면 창이 다른 창에 가려짐 (진행자 화면) */
  tvHidden: boolean
  ready: boolean
  error: number | null
  prep: PrepState
  /** 지금 재생 버튼을 누를 수 있는지 (아니면 누르면 이유를 알려 준다) */
  canPlay: boolean
  /** 공 뽑기 연출 중 */
  drawing: boolean
  /** 랜덤 뽑기 버튼 옆 설명 ("이 곡 빼고 6곡") */
  rerollNote: string
  /** 같은 설명의 짧은 꼴 ("6곡", "없음") */
  rerollShort: string
  /** 한 화면 모드에서 점수를 숨기는 설정이면 false ("+100" 대신 "정답") */
  showPoints: boolean
  hasHighlight: boolean
  playClip(index: number): void
  togglePlay(): void
  toStart(): void
  skipPrep(): void
  reveal(): void
  award(teamId: Id | 'none'): void
  reroll(): void
  next(): void
  replayHighlight(): void
  undo(): void
  requestClose(): void
  /** 들려준 문제를 닫을 때 고르는 창 */
  closeDialog: { open: boolean; onClose(): void; onPass(): void; onCancel(): void }
}

/**
 * 문제 진행 동작 (진행하는 창에서 한 번만 쓴다: 진행자 화면의 조작부, 한 화면 모드의 진행 매대).
 * 효과음·단축키·공 뽑기 시간 재기를 여기서 맡는다.
 */
export function useQuestionActions(presenter: boolean): QuestionActions {
  const { open, view } = useQuestionView()
  const ready = usePlayerStatus((s) => s.ready)
  const error = usePlayerStatus((s) => s.error)
  const statusVideoId = usePlayerStatus((s) => s.videoId)
  const prep = usePlayerStatus((s) => s.prep)
  const songs = useLibrary((s) => s.songs)
  const usedSongIds = useGame((s) => s.usedSongIds)
  const tvConnected = usePresenterConnection((s) => s.connected)
  const tvArmed = usePresenterConnection((s) => s.armed)
  const tvHidden = usePresenterConnection((s) => s.hidden)
  const reduce = useReducedMotion()
  const showPoints = useScoreVisibility() === 'all'
  const [confirmClose, setConfirmClose] = useState(false)

  /**
   * 진행자 화면: 게임 화면 창이 연결되고 한 번 클릭돼야 TV에서 소리가 난다.
   * 그 전에는 재생·이동 버튼을 막는다 (소리 없이 "들었음" 표시만 남지 않게). 정답 공개·맞힌 팀은 그대로 쓸 수 있다.
   */
  const tv: TvLink = !presenter ? 'ok' : !tvConnected ? 'off' : !tvArmed ? 'unarmed' : 'ok'
  const song = view?.song ?? null
  /**
   * 광고를 소리 없이 미리 넘기는 중 (useGamePlayer → YTController.prepare).
   * 이때 재생하면 광고 소리가 관객에게 나가므로 재생 버튼을 막는다. 진짜 곡이 확인되면 풀린다.
   */
  const warming =
    ready &&
    (prep === 'loading' ||
      prep === 'ad' ||
      // 진행자 화면: 게임 화면 창이 새 곡의 상태를 보내오기 전 (지난 곡의 '준비 완료'가 잠깐 남아 있다)
      (!!song && statusVideoId != null && statusVideoId !== song.videoId))
  const canPlay = open && !!song && tv === 'ok' && ready && error == null && !warming
  const drawing = open && !!view?.draw
  const genreId = view?.q.genreId
  const eraId = view?.q.eraId
  const remaining = useMemo(
    () => (genreId && eraId ? cellInfo(songs, usedSongIds, genreId, eraId).remaining : 0),
    [songs, usedSongIds, genreId, eraId],
  )
  /** 이 영상은 재생이 막혀 있음 (플레이어 스크립트를 못 불러온 건 곡 탓이 아니라서 빼고) */
  const broken =
    tv === 'ok' && error != null && error !== YT_LOAD_ERROR && !!song && (statusVideoId == null || statusVideoId === song.videoId)
  /** 랜덤 뽑기를 하면 지금 곡을 이번 게임에서 빼는지 (들려줬거나 정답을 봤거나 재생할 수 없는 곡) */
  const spend = !!view && (!song || broken || spendsCurrent(view.q))
  const rerollNote = spend
    ? remaining > 0
      ? `이 곡 빼고 ${remaining}곡`
      : '남은 곡 없음'
    : remaining > 0
      ? `지금 곡 포함 ${remaining + 1}곡`
      : '다른 곡 없음'
  const rerollShort = remaining > 0 ? `${spend ? remaining : remaining + 1}곡` : '없음'

  const explainBlocked = () => {
    if (!song) toast('곡 정보를 찾을 수 없어요. 다른 곡을 뽑아 주세요.', 'error')
    else if (tv === 'off') toast('게임 화면 창과 연결되지 않았어요. 게임 화면을 열어 주세요.')
    else if (tv === 'unarmed') toast('게임 화면 창을 한 번 클릭해 주세요. 그래야 TV에서 소리가 나요.')
    else if (error != null) toast('이 영상은 재생할 수 없어요. 다른 곡을 뽑아 주세요.', 'error')
    else if (warming)
      toast(
        prep === 'ad'
          ? '광고를 소리 없이 넘기는 중이에요. 끝나면 바로 재생할 수 있어요.'
          : '곡을 준비하는 중이에요. 잠시만 기다려 주세요.',
      )
    else if (presenter) toast('게임 화면 창의 플레이어를 기다리고 있어요.')
    else toast('플레이어를 준비하고 있어요. 잠시만 기다려 주세요.')
  }

  const playClip = (index: number) => {
    if (!view || index < 0 || index >= view.clipSeconds.length) return
    if (!canPlay) {
      explainBlocked()
      return
    }
    playSfx('tick')
    useGame.getState().playClip(index)
  }

  const togglePlay = () => {
    if (!canPlay) {
      explainBlocked()
      return
    }
    useGame.getState().togglePlay()
  }

  const toStart = () => {
    useGame.getState().toStart()
  }

  /** 광고가 길 때: 기다리지 않고 재생할 수 있게 */
  const skipPrep = () => {
    useGame.getState().skipPrep()
    toast('바로 재생할 수 있어요. 광고가 남아 있으면 광고 소리가 먼저 나올 수 있어요.')
  }

  const reveal = () => {
    const q = useGame.getState().current
    if (!q || q.revealed) return
    useGame.getState().reveal()
    playSfx('reveal')
  }

  const award = (teamId: Id | 'none') => {
    const g = useGame.getState()
    const q = g.current
    if (!q || q.result) return
    const points = teamId === 'none' ? 0 : useLibrary.getState().settings.pointsPerAnswer
    g.award(teamId)
    // 우승 팡파르는 우승 화면이 맡는다
    playSfx(points > 0 ? 'coin' : 'pass')
  }

  const reroll = () => {
    if (drawing) return
    const r = useGame.getState().rerollQuestion({ draw: !reduce, discard: broken })
    if (r === 'ok') {
      playOpenSound()
    } else if (r === 'empty') {
      playSfx('error')
      toast(spend ? '이 칸에 남은 곡이 없어요' : '이 칸에는 이 곡 말고 뽑을 곡이 없어요')
    }
  }

  const next = () => {
    playSfx('select')
    useGame.getState().dismissQuestion()
  }

  /** 하이라이트 (다시) 듣기 */
  const replayHighlight = () => {
    if (!canPlay) {
      explainBlocked()
      return
    }
    playSfx('tick')
    useGame.getState().playHighlight()
  }

  /** 결과의 되돌리기: 이 문제의 정답 처리만 되돌린다 (그 뒤에 다른 일을 했으면 그것부터 위쪽 되돌리기로) */
  const undo = () => {
    const g = useGame.getState()
    const last = g.undoStack[g.undoStack.length - 1]
    if (!g.current?.result || !last || last.kind !== 'award' || last.songId !== g.current.songId) {
      playSfx('error')
      toast(
        presenter
          ? '이 문제 뒤에 한 일이 있어요. 위쪽 되돌리기로 하나씩 되돌려 주세요.'
          : '이 문제 뒤에 한 일이 있어요. 문제를 닫고 되돌리기로 하나씩 되돌려 주세요.',
      )
      return
    }
    // 되돌린 내용을 알려 준다 ("되돌렸어요: 정답 처리 (1팀 +100점)")
    undoLast()
  }

  const requestClose = useCallback(() => {
    const q = useGame.getState().current
    if (!q) return
    if (closeEffect(q) === 'pass') {
      setConfirmClose(true)
      return
    }
    playSfx('select')
    useGame.getState().dismissQuestion()
  }, [])

  /** 들려준 문제를 닫을 때: 아무도 못 맞힘(0점, 차례 넘김) */
  const closeAsPass = () => {
    setConfirmClose(false)
    const effect = useGame.getState().dismissQuestion()
    playSfx(effect === 'pass' ? 'pass' : 'select')
  }

  /** 들려준 문제를 닫을 때: 문제 취소 (곡을 다시 뽑힐 수 있게, 차례 그대로) */
  const closeAsCancel = () => {
    setConfirmClose(false)
    if (useGame.getState().cancelQuestion()) {
      playSfx('select')
      toast('문제를 취소했어요. 이 곡은 다시 뽑힐 수 있어요.')
    }
  }

  useQuestionShortcuts(open, {
    clip: playClip,
    // 공 뽑기 중에 Space는 건너뛰기
    toggle: () => (useGame.getState().current?.draw ? skipDraw() : togglePlay()),
    reveal,
    close: requestClose,
  })

  /* 공 뽑기 연출: 시간이 되면 공이 나오는 소리, 다 끝나면 문제로 */
  const drawSeq = useGame((s) => (s.current?.draw ? s.current.seq : null))
  useEffect(() => {
    if (drawSeq == null) return
    const pick = window.setTimeout(() => playDrawPicked(drawSeq), DRAW_POP_MS)
    const end = window.setTimeout(() => useGame.getState().finishDraw(drawSeq), DRAW_TOTAL_MS)
    return () => {
      window.clearTimeout(pick)
      window.clearTimeout(end)
      // 재생 버튼·닫기 등으로 연출이 먼저 끝났으면 섞는 소리도 끈다 (연출이 아직 진행 중이면 그대로)
      if (!isDrawing(drawSeq)) stopDrawSound()
    }
  }, [drawSeq])

  return {
    open,
    view,
    tv,
    tvHidden,
    ready,
    error,
    prep,
    canPlay,
    drawing,
    rerollNote,
    rerollShort,
    showPoints,
    hasHighlight: view?.song?.highlight != null,
    playClip,
    togglePlay,
    toStart,
    skipPrep,
    reveal,
    award,
    reroll,
    next,
    replayHighlight,
    undo,
    requestClose,
    closeDialog: {
      open: confirmClose && open,
      onClose: () => setConfirmClose(false),
      onPass: closeAsPass,
      onCancel: closeAsCancel,
    },
  }
}
