import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from 'motion/react'
import type { Id } from '../../../types'
import { Dialog, PixelButton } from '../../../components/ui'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { playSfx } from '../../../lib/sfx'
import { YT_LOAD_ERROR, youTubeErrorMessage, type PrepState } from '../../../lib/youtube'
import { useGame } from '../../../store/game'
import { cellInfo, closeEffect, spendsCurrent } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { usePlayerStatus } from '../../../store/playerStatus'
import { toast } from '../../../store/ui'
import { usePresenterConnection } from '../../presenter/connectionStore'
import { undoLast } from '../screen/gameCommands'
import { useScoreVisibility } from '../useScoreVisibility'
import {
  DRAW_POP_MS,
  DRAW_TOTAL_MS,
  isDrawing,
  playDrawPicked,
  playOpenSound,
  skipDraw,
  stopDrawSound,
} from './draw'
import { PlayerBar } from './PlayerBar'
import { CheckIcon, CloseIcon, DiceIcon, NoteIcon, SkipIcon, ToStartIcon } from './pixelIcons'
import { useQuestionShortcuts } from './useQuestionShortcuts'
import { useQuestionView, type QuestionView } from './useQuestionView'

/** 문제 진행 버튼들 */
export interface QuestionControlsProps {
  /** single: 한 화면 모드 문제 창 안, presenter: 진행자 화면 */
  variant: 'single' | 'presenter'
}

/** 진행자 화면에서 게임 화면(TV) 창의 상태: 연결 안 됨 / 연결됐지만 클릭 전 / 준비됨 (한 화면 모드는 늘 ok) */
type TvLink = 'off' | 'unarmed' | 'ok'

/**
 * 진행자용 조작부: 공 뽑기 건너뛰기, 재생 버튼, 재생바, 정답 공개, 맞힌 팀, 랜덤 뽑기, 닫기, 단축키.
 * 진행하는 창에서만 그리므로 효과음·타이머를 여기서 써도 된다.
 */
export function QuestionControls({ variant }: QuestionControlsProps) {
  const presenter = variant === 'presenter'
  const { open, view } = useQuestionView()
  const ready = usePlayerStatus((s) => s.ready)
  const error = usePlayerStatus((s) => s.error)
  const statusVideoId = usePlayerStatus((s) => s.videoId)
  const prep = usePlayerStatus((s) => s.prep)
  const teams = useLibrary((s) => s.teams)
  const songs = useLibrary((s) => s.songs)
  const usedSongIds = useGame((s) => s.usedSongIds)
  const result = useGame((s) => s.current?.result ?? null)
  const tvConnected = usePresenterConnection((s) => s.connected)
  const tvArmed = usePresenterConnection((s) => s.armed)
  const tvHidden = usePresenterConnection((s) => s.hidden)
  const reduce = useReducedMotion()
  /** 한 화면 모드에서 점수를 숨기는 설정이면 "+100" 대신 "정답"만 (진행자 화면은 늘 보여 준다) */
  const showPoints = useScoreVisibility() === 'all'
  const rootRef = useRef<HTMLDivElement>(null)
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
  /** 공 뽑기 연출 중 (화면에 추첨기가 떠 있음) */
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

  /* ---------------- 동작 ---------------- */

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

  /** 결과 창의 되돌리기: 이 문제의 정답 처리만 되돌린다 (그 뒤에 다른 일을 했으면 그것부터 위쪽 되돌리기로) */
  const undo = () => {
    const g = useGame.getState()
    const last = g.undoStack[g.undoStack.length - 1]
    if (!g.current?.result || !last || last.kind !== 'award' || last.songId !== g.current.songId) {
      playSfx('error')
      toast(
        presenter
          ? '이 문제 뒤에 한 일이 있어요. 위쪽 되돌리기로 하나씩 되돌려 주세요.'
          : '이 문제 뒤에 한 일이 있어요. 문제를 닫고 위쪽 되돌리기로 하나씩 되돌려 주세요.',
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

  /* ---------------- 공 뽑기 연출: 시간이 되면 공이 나오는 소리, 다 끝나면 문제로 ---------------- */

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

  /* ---------------- 누른 버튼이 사라지면 포커스를 알맞은 곳으로 ---------------- */

  const hasResult = result != null
  const revealed = !!view?.q.revealed
  const focusKey = `${hasResult}-${revealed}-${drawing}`
  const lastFocusKey = useRef(focusKey)
  useEffect(() => {
    const prev = lastFocusKey.current
    if (prev === focusKey) return
    lastFocusKey.current = focusKey
    const active = document.activeElement
    // 공 뽑기의 건너뛰기 버튼은 사라지는 중이라 거기 있던 포커스도 옮긴다
    if (active && active !== document.body && !active.matches('[data-draw-skip]')) return
    // 건너뛰기 버튼이 사라졌으면 첫 듣기 버튼으로
    const drawEnded = prev.endsWith('-true') && !drawing
    const target = rootRef.current?.querySelector<HTMLElement>(
      hasResult ? '[data-next-question]' : drawEnded ? '[data-clip-index="0"]' : '[data-award-first]',
    )
    target?.focus({ preventScroll: true })
  }, [focusKey, hasResult, drawing])

  /* ---------------- 그리기 ---------------- */

  if (presenter && !open) return <PresenterEmpty />
  if (!view) return null

  const q = view.q
  const rerollNote = spend
    ? remaining > 0
      ? `이 곡 빼고 ${remaining}곡`
      : '남은 곡 없음'
    : remaining > 0
      ? `지금 곡 포함 ${remaining + 1}곡`
      : '다른 곡 없음'
  const hasHighlight = view.song?.highlight != null

  return (
    <div ref={rootRef} className={`@container flex min-w-0 flex-col ${presenter ? 'gap-6' : 'gap-5'}`}>
      {/* 공 뽑기 건너뛰기: 한 화면 모드는 추첨기 그림 위, 진행자 화면은 이 줄 (그림이 TV에만 있으므로) */}
      {presenter && <PresenterStrip view={view} live={tv === 'ok'} drawing={drawing} onSkip={skipDraw} />}
      {presenter && tv === 'ok' && tvHidden && <HiddenTvNote />}

      <ClipButtons view={view} big={presenter} canPlay={canPlay} onPlay={playClip} />

      <div className="flex flex-col gap-3">
        <PlayerBar songStart={song?.start ?? 0} disabled={!canPlay} big={presenter} onToggle={togglePlay} />
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-48">
            <StatusLine
              presenter={presenter}
              tv={tv}
              missing={!song}
              error={error}
              ready={ready}
              prep={prep}
              onSkipPrep={skipPrep}
            />
          </div>
          <PixelButton size="sm" onClick={toStart} disabled={!canPlay} className="ml-auto">
            <ToStartIcon />
            시작 지점으로
          </PixelButton>
        </div>
      </div>

      <PixelButton
        variant="gold"
        size={presenter ? 'xl' : 'lg'}
        onClick={reveal}
        disabled={q.revealed}
        className="w-full"
      >
        {q.revealed ? '정답 공개됨' : '정답 공개'}
      </PixelButton>

      {q.result ? (
        <ResultPanel
          view={view}
          big={presenter}
          showPoints={showPoints}
          onUndo={undo}
          onNext={next}
          onHighlight={hasHighlight ? replayHighlight : null}
        />
      ) : (
        <AwardButtons view={view} big={presenter} showPoints={showPoints} teams={teams} onAward={award} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PixelButton size={presenter ? 'md' : 'sm'} onClick={reroll} disabled={!!q.result || drawing}>
          <DiceIcon />
          랜덤 뽑기
          <span className="font-sans text-xs font-medium text-mist-300">{rerollNote}</span>
        </PixelButton>
        <PixelButton size={presenter ? 'md' : 'sm'} onClick={requestClose}>
          <CloseIcon />
          닫기
        </PixelButton>
      </div>

      <ShortcutLegend clipCount={view.clipSeconds.length} />

      {/* 결과를 화면 낭독기에 알린다 (영역이 미리 있어야 바뀐 내용을 읽어 준다) */}
      <p className="sr-only-text" aria-live="polite">
        {q.result
          ? q.result.teamId === 'none'
            ? '아무도 못 맞혔어요.'
            : showPoints
              ? `${view.winnerName} ${q.result.points}점 획득!`
              : `${view.winnerName} 정답!`
          : ''}
      </p>

      {createPortal(
        <Dialog
          open={confirmClose && open}
          onClose={() => setConfirmClose(false)}
          title="이 문제를 어떻게 닫을까요?"
          description="이미 노래를 들려줬거나 정답을 공개한 문제예요."
          width={520}
          footer={
            <PixelButton onClick={() => setConfirmClose(false)} data-autofocus="">
              계속 진행
            </PixelButton>
          }
        >
          <div className="flex flex-col gap-3">
            <CloseChoice
              title="아무도 못 맞힘"
              detail="0점으로 끝내고 차례를 다음 팀으로 넘겨요. 이 곡은 이번 게임에서 다시 안 나와요."
              onClick={closeAsPass}
            />
            <CloseChoice
              title="문제 취소 (곡 되돌리기)"
              detail="없던 문제로 해요. 이 곡은 다시 뽑힐 수 있고, 차례는 그대로예요. 칸을 잘못 열었을 때 써요."
              onClick={closeAsCancel}
            />
          </div>
        </Dialog>,
        document.body,
      )}
    </div>
  )
}

/** 닫는 방법 고르기 버튼 (제목 + 설명) */
function CloseChoice({ title, detail, onClick }: { title: string; detail: string; onClick(): void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-frame px-frame-soft flex flex-col items-start gap-1.5 bg-night-700 px-4 py-3.5 text-left transition-colors hover:bg-night-600 hover:[--px-c:var(--color-gold-400)]"
    >
      <span className="font-pixel pixel-crisp text-lg leading-tight text-cream">{title}</span>
      <span className="text-sm leading-relaxed text-mist-300">{detail}</span>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* 재생 버튼                                                            */
/* ------------------------------------------------------------------ */

interface ClipButtonsProps {
  view: QuestionView
  big: boolean
  canPlay: boolean
  onPlay(index: number): void
}

function ClipButtons({ view, big, canPlay, onPlay }: ClipButtonsProps) {
  const state = usePlayerStatus((s) => s.state)
  const time = usePlayerStatus((s) => s.time)
  const clipEnd = usePlayerStatus((s) => s.clipEnd)
  const start = view.song?.start ?? 0
  // 재생할 수 없을 때(게임 화면 창 연결 끊김 등)는 남아 있는 지난 상태로 재생 표시를 하지 않는다
  const playing = canPlay && (state === 'playing' || state === 'buffering')
  const playingIndex =
    playing && clipEnd != null ? view.clipSeconds.findIndex((sec) => Math.abs(start + sec - clipEnd) < 0.05) : -1
  const cols = Math.max(1, Math.min(view.clipSeconds.length, 4))

  return (
    <div
      role="group"
      aria-label="인트로 듣기"
      className={`grid ${big ? 'gap-4' : 'gap-3'}`}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {view.clipSeconds.map((seconds, i) => {
        const heard = i <= view.q.tier
        const isPlaying = i === playingIndex
        const progress = isPlaying ? Math.min(1, Math.max(0, (time - start) / seconds)) : 0
        return (
          <button
            key={`${seconds}-${i}`}
            type="button"
            data-clip-index={i}
            aria-disabled={canPlay ? undefined : true}
            aria-label={`${seconds}초 듣기${heard ? ', 들었음' : ''}`}
            onClick={() => onPlay(i)}
            className={[
              'px-frame relative flex flex-col items-center justify-center overflow-hidden px-2 font-pixel pixel-crisp leading-none',
              'transition-[background-color,transform] duration-100 active:translate-y-px',
              'aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              big ? 'min-h-22 gap-2' : 'min-h-16 gap-1.5',
              heard ? 'bg-berry-500 text-cream hover:bg-berry-700' : 'bg-night-700 text-cream hover:bg-night-600',
              // 테두리 색은 한 가지만: 재생 중 골드 > 들었음 버건디 > 기본(은은한 골드, 올리면 골드)
              isPlaying
                ? '[--px-c:var(--color-gold-400)]'
                : heard
                  ? '[--px-c:var(--color-berry-300)]'
                  : 'px-frame-soft hover:[--px-c:var(--color-gold-400)]',
            ].join(' ')}
          >
            <span className={`text-center break-keep ${big ? 'text-lg @md:text-xl' : 'text-base'}`}>
              {seconds}초 듣기
            </span>
            <span
              aria-hidden="true"
              className={`flex items-center gap-1 ${big ? 'text-base' : 'text-xs'} ${
                heard ? 'text-gold-300' : 'text-mist-300'
              }`}
            >
              {heard ? (
                <>
                  <CheckIcon />
                  들었음
                </>
              ) : (
                `단축키 ${i + 1}`
              )}
            </span>
            {isPlaying && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 h-1 bg-gold-400"
                style={{ width: `${progress * 100}%` }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 상태 줄                                                              */
/* ------------------------------------------------------------------ */

interface StatusLineProps {
  presenter: boolean
  tv: TvLink
  missing: boolean
  error: number | null
  ready: boolean
  prep: PrepState
  onSkipPrep(): void
}

function StatusLine({ presenter, tv, missing, error, ready, prep, onSkipPrep }: StatusLineProps) {
  if (missing) {
    return (
      <p role="alert" className="bg-berry-700 px-3 py-2 text-sm font-semibold text-cream">
        곡 정보를 찾을 수 없어요. ‘랜덤 뽑기’로 바꿔 주세요.
      </p>
    )
  }
  if (tv !== 'ok') {
    // 게임 화면 창이 준비되기 전에는 재생 버튼이 막혀 있는 이유를 알려 준다 (지난 플레이어 상태는 믿지 않는다)
    return (
      <p role="status" aria-live="polite" className="text-sm leading-relaxed text-gold-300">
        {tv === 'off'
          ? '게임 화면 창과 연결되면 재생할 수 있어요.'
          : '게임 화면 창을 한 번 클릭하면 재생할 수 있어요.'}
      </p>
    )
  }
  if (error != null) {
    return (
      <p role="alert" className="bg-berry-700 px-3 py-2 text-sm font-semibold leading-relaxed text-cream">
        {youTubeErrorMessage(error)} ‘랜덤 뽑기’로 다른 곡을 뽑아 보세요.
      </p>
    )
  }
  if (ready && (prep === 'loading' || prep === 'ad')) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2 leading-relaxed text-gold-300 ${presenter ? 'text-sm' : 'text-xs'}`}
        >
          <span aria-hidden="true" className="size-2 shrink-0 animate-blink bg-gold-400" />
          {prep === 'ad' ? '광고를 소리 없이 넘기는 중이에요…' : '곡을 준비하는 중이에요…'}
        </p>
        {/* 광고가 길거나 확인이 안 될 때 진행자가 기다리지 않고 넘어갈 수 있게 */}
        {prep === 'ad' && (
          <PixelButton size="sm" onClick={onSkipPrep}>
            기다리지 않고 재생
          </PixelButton>
        )}
      </div>
    )
  }
  return (
    <p role="status" aria-live="polite" className={`text-mist-300 ${presenter ? 'text-sm' : 'text-xs'}`}>
      {!ready
        ? presenter
          ? '게임 화면 창의 플레이어를 기다리고 있어요…'
          : '플레이어를 준비하고 있어요…'
        : ''}
    </p>
  )
}

/* ------------------------------------------------------------------ */
/* 맞힌 팀 / 결과                                                        */
/* ------------------------------------------------------------------ */

interface AwardButtonsProps {
  view: QuestionView
  big: boolean
  /** 버튼에 받을 점수(+100)를 쓸지 */
  showPoints: boolean
  teams: { id: Id; name: string }[]
  onAward(teamId: Id | 'none'): void
}

function AwardButtons({ view, big, showPoints, teams, onAward }: AwardButtonsProps) {
  // "아무도 못 맞힘"이 마지막 줄의 빈자리를 채우도록 (조작부 너비가 넓으면 3열)
  const n = teams.length
  const span2 = n % 2 === 0 ? 'col-span-2' : 'col-span-1'
  const span3 = n % 3 === 0 ? '@lg:col-span-3' : n % 3 === 1 ? '@lg:col-span-2' : '@lg:col-span-1'
  return (
    <div role="group" aria-label="맞힌 팀 고르기" className="flex flex-col gap-3">
      <p className={`font-pixel pixel-crisp text-mist-300 ${big ? 'text-base' : 'text-sm'}`}>맞힌 팀</p>
      <div className={`grid grid-cols-2 @lg:grid-cols-3 ${big ? 'gap-4' : 'gap-3'}`}>
        {teams.map((team, i) => (
          <PixelButton
            key={team.id}
            variant="pine"
            size={big ? 'lg' : 'md'}
            onClick={() => onAward(team.id)}
            data-award-first={i === 0 ? '' : undefined}
            aria-label={showPoints ? `${team.name} 정답, ${view.points}점` : `${team.name} 정답`}
            className={`w-full min-w-0 ${showPoints ? 'justify-between' : ''}`}
          >
            <span className="min-w-0 truncate">{team.name}</span>
            {showPoints && <span className="shrink-0 text-gold-300">+{view.points}</span>}
          </PixelButton>
        ))}
        <PixelButton
          size={big ? 'lg' : 'md'}
          onClick={() => onAward('none')}
          className={`w-full min-w-0 ${span2} ${span3}`}
        >
          아무도 못 맞힘
        </PixelButton>
      </div>
    </div>
  )
}

interface ResultPanelProps {
  view: QuestionView
  big: boolean
  /** 받은 점수를 쓸지 (아니면 "정답!") */
  showPoints: boolean
  onUndo(): void
  onNext(): void
  /** 하이라이트를 넣어 둔 곡이면 (다시) 듣기 */
  onHighlight: (() => void) | null
}

/** 결과: 저절로 넘어가지 않고 진행자가 '다음 문제'를 누를 때까지 그대로 둔다 */
function ResultPanel({ view, big, showPoints, onUndo, onNext, onHighlight }: ResultPanelProps) {
  const highlightSeconds = useLibrary((s) => s.settings.highlightSeconds)
  const result = view.q.result
  if (!result) return null
  const none = result.teamId === 'none'

  return (
    <div className="px-frame px-frame-soft flex flex-col gap-4 bg-night-700 p-4 sm:p-5">
      <div className="flex items-center gap-3">
        {none ? (
          <PixelSprite sprite={SPRITES.snowman} scale={big ? 3 : 2} />
        ) : (
          <PixelSprite sprite={SPRITES.gift} colors={WRAP_COLORS.pine} scale={big ? 3 : 2} />
        )}
        <p className={`min-w-0 font-pixel pixel-crisp leading-tight ${big ? 'text-3xl' : 'text-2xl'}`}>
          {none ? (
            <span className="text-cream">아무도 못 맞혔어요</span>
          ) : (
            <>
              <span className="break-keep text-cream">{view.winnerName}</span>{' '}
              <span className="text-gold-400">{showPoints ? `+${result.points}점` : '정답!'}</span>
            </>
          )}
        </p>
      </div>

      {onHighlight && !none && (
        <p className="text-xs text-mist-300">하이라이트를 {highlightSeconds}초 들려줘요.</p>
      )}

      <PixelButton variant="gold" size={big ? 'xl' : 'lg'} onClick={onNext} data-next-question="" className="w-full">
        다음 문제
      </PixelButton>

      <div className="flex flex-wrap items-center gap-3">
        <PixelButton size="sm" onClick={onUndo}>
          되돌리기
        </PixelButton>
        {onHighlight && (
          <PixelButton size="sm" onClick={onHighlight}>
            <NoteIcon />
            {none ? '하이라이트 듣기' : '하이라이트 다시 듣기'}
          </PixelButton>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 진행자 화면 전용                                                       */
/* ------------------------------------------------------------------ */

interface PresenterStripProps {
  view: QuestionView
  /** 게임 화면 창이 준비됨 (아니면 플레이어 상태가 오래된 것일 수 있어 "재생 중"을 띄우지 않는다) */
  live: boolean
  /** TV에서 공 뽑기 연출 중이면 재생 상태 대신 건너뛰기 버튼 (Space로도 건너뛴다) */
  drawing: boolean
  onSkip(): void
}

function PresenterStrip({ view, live, drawing, onSkip }: PresenterStripProps) {
  const state = usePlayerStatus((s) => s.state)
  const prep = usePlayerStatus((s) => s.prep)
  const statusVideoId = usePlayerStatus((s) => s.videoId)
  // 게임 화면 창이 아직 지난 곡의 상태를 보내오는 중이면 새 곡을 준비하는 중으로 본다
  const otherVideo = !!view.song && statusVideoId != null && statusVideoId !== view.song.videoId
  const playing = live && !otherVideo && (state === 'playing' || state === 'buffering')
  const warming = live && (prep === 'loading' || prep === 'ad' || otherVideo)
  const chip = !live
    ? '게임 화면 대기'
    : playing
      ? '재생 중'
      : prep === 'loading' || (otherVideo && prep !== 'ad')
        ? '곡 준비 중'
        : prep === 'ad'
          ? '광고 넘기는 중'
          : prep === 'ready' && state === 'idle'
            ? '준비 완료'
            : '멈춤'
  const result = view.q.result
  const none = result?.teamId === 'none'

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="font-pixel pixel-crisp text-sm text-mist-300">
          {result ? (none ? '이번 문제' : `${view.winnerName} 획득`) : '맞히면'}
        </p>
        <p
          className={`mt-1 font-pixel pixel-crisp text-5xl leading-none tabular-nums ${
            none ? 'text-mist-300' : 'text-gold-400'
          }`}
        >
          {result ? (none ? '0점' : `+${result.points}점`) : `${view.points}점`}
        </p>
      </div>
      {drawing ? (
        <div className="flex flex-col items-end gap-2">
          <p role="status" className="flex items-center gap-2 font-pixel pixel-crisp text-sm leading-none text-gold-300">
            <span aria-hidden="true" className="size-2 shrink-0 animate-blink bg-gold-400" />
            게임 화면에서 공을 뽑는 중
          </p>
          <PixelButton variant="gold" onClick={onSkip} aria-keyshortcuts="Space">
            건너뛰기
            <SkipIcon />
          </PixelButton>
        </div>
      ) : (
        <Chip tone={playing ? 'on' : warming ? 'wait' : 'off'}>{chip}</Chip>
      )}
    </div>
  )
}

function Chip({ tone, children }: { tone: 'on' | 'wait' | 'off'; children: string }) {
  return (
    <span
      className={`flex items-center gap-2 px-2.5 py-1.5 font-pixel pixel-crisp text-sm leading-none ${
        tone === 'on' ? 'bg-pine-500 text-cream' : tone === 'wait' ? 'bg-night-700 text-gold-300' : 'bg-night-700 text-mist-300'
      }`}
    >
      {tone === 'wait' && <span aria-hidden="true" className="size-2 shrink-0 animate-blink bg-gold-400" />}
      {children}
    </span>
  )
}

/**
 * 게임 화면 창이 다른 창에 가려졌거나 최소화됐을 때.
 * 브라우저는 가려진 창을 절전 상태로 두어 영상 불러오기를 미루거나 타이머를 늦춘다 (사이트가 끌 수 없음).
 * 재생 버튼은 막지 않는다 (보통은 그래도 재생된다).
 */
function HiddenTvNote() {
  return (
    <p
      role="status"
      className="px-frame px-frame-thin bg-night-800 px-3 py-2.5 text-sm leading-relaxed text-gold-300 [--px-c:var(--color-gold-400)]"
    >
      게임 화면 창이 다른 창에 가려져 있어요. 가려진 창은 브라우저가 소리를 늦게 내거나 막을 수 있어요.
      게임 화면을 TV로 옮기거나, 한 화면이면 진행자 화면 옆에 나란히 띄워 주세요.
    </p>
  )
}

function PresenterEmpty() {
  return (
    <div className="px-frame px-frame-soft flex flex-col items-center gap-4 bg-night-800 px-6 py-10 text-center">
      <PixelSprite sprite={SPRITES.gift} colors={WRAP_COLORS.night} scale={4} className="animate-float" />
      <p className="font-pixel pixel-crisp text-xl text-cream">열린 문제가 없어요</p>
      <p className="text-sm text-mist-300">게임판에서 칸을 고르면 여기서 문제를 진행해요.</p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 단축키 안내                                                           */
/* ------------------------------------------------------------------ */

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="mx-0.5 inline-block min-w-6 bg-night-700 px-1.5 py-0.5 text-center font-pixel pixel-crisp text-[11px] leading-none text-cream">
      {children}
    </kbd>
  )
}

function ShortcutLegend({ clipCount }: { clipCount: number }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-mist-300 max-sm:hidden">
      <span className="sr-only-text">키보드 단축키:</span>
      <span>
        <Kbd>1</Kbd>
        {clipCount > 1 && (
          <>
            ~<Kbd>{String(Math.min(clipCount, 9))}</Kbd>
          </>
        )}{' '}
        듣기
      </span>
      <span>
        <Kbd>Space</Kbd> 재생·정지
      </span>
      <span>
        <Kbd>R</Kbd> 정답 공개
      </span>
      <span>
        <Kbd>Esc</Kbd> 닫기
      </span>
    </p>
  )
}
