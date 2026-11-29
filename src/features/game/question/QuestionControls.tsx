import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'motion/react'
import type { Id } from '../../../types'
import { Dialog, PixelButton } from '../../../components/ui'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { playSfx } from '../../../lib/sfx'
import { youTubeErrorMessage } from '../../../lib/youtube'
import { useGame } from '../../../store/game'
import { cellInfo, closeEffect } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { usePlayerStatus } from '../../../store/playerStatus'
import { toast } from '../../../store/ui'
import { usePresenterConnection } from '../../presenter/connectionStore'
import { undoLast } from '../screen/gameCommands'
import { PlayerBar } from './PlayerBar'
import { CheckIcon, CloseIcon, ToStartIcon } from './pixelIcons'
import { useQuestionShortcuts } from './useQuestionShortcuts'
import { useQuestionView, type QuestionView } from './useQuestionView'

/** 문제 진행 버튼들 */
export interface QuestionControlsProps {
  /** single: 한 화면 모드 문제 창 안, presenter: 진행자 화면 */
  variant: 'single' | 'presenter'
}

/** 진행자 화면에서 게임 화면(TV) 창의 상태: 연결 안 됨 / 연결됐지만 클릭 전 / 준비됨 (한 화면 모드는 늘 ok) */
type TvLink = 'off' | 'unarmed' | 'ok'

/** 결과가 나온 뒤 저절로 다음 문제로 넘어가기까지 */
const AUTO_NEXT_MS = 2800

/**
 * 진행자용 조작부: 재생 버튼, 재생바, 정답 공개, 맞힌 팀, 다른 곡 뽑기, 닫기, 단축키.
 * 진행하는 창에서만 그리므로 효과음·타이머를 여기서 써도 된다.
 */
export function QuestionControls({ variant }: QuestionControlsProps) {
  const presenter = variant === 'presenter'
  const { open, view } = useQuestionView()
  const ready = usePlayerStatus((s) => s.ready)
  const error = usePlayerStatus((s) => s.error)
  const teams = useLibrary((s) => s.teams)
  const songs = useLibrary((s) => s.songs)
  const usedSongIds = useGame((s) => s.usedSongIds)
  const result = useGame((s) => s.current?.result ?? null)
  const tvConnected = usePresenterConnection((s) => s.connected)
  const tvArmed = usePresenterConnection((s) => s.armed)
  const rootRef = useRef<HTMLDivElement>(null)
  const [confirmClose, setConfirmClose] = useState(false)

  /**
   * 진행자 화면: 게임 화면 창이 연결되고 한 번 클릭돼야 TV에서 소리가 난다.
   * 그 전에는 재생·이동 버튼을 막는다 (소리 없이 "들었음" 표시만 남지 않게). 정답 공개·맞힌 팀은 그대로 쓸 수 있다.
   */
  const tv: TvLink = !presenter ? 'ok' : !tvConnected ? 'off' : !tvArmed ? 'unarmed' : 'ok'
  const song = view?.song ?? null
  const canPlay = open && !!song && tv === 'ok' && ready && error == null
  const genreId = view?.q.genreId
  const eraId = view?.q.eraId
  const remaining = useMemo(
    () => (genreId && eraId ? cellInfo(songs, usedSongIds, genreId, eraId).remaining : 0),
    [songs, usedSongIds, genreId, eraId],
  )

  /* ---------------- 동작 ---------------- */

  const explainBlocked = () => {
    if (!song) toast('곡 정보를 찾을 수 없어요. 다른 곡을 뽑아 주세요.', 'error')
    else if (tv === 'off') toast('게임 화면 창과 연결되지 않았어요. 게임 화면을 열어 주세요.')
    else if (tv === 'unarmed') toast('게임 화면 창을 한 번 클릭해 주세요. 그래야 TV에서 소리가 나요.')
    else if (error != null) toast('이 영상은 재생할 수 없어요. 다른 곡을 뽑아 주세요.', 'error')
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
    const r = useGame.getState().rerollQuestion()
    if (r === 'ok') {
      playSfx('open')
    } else if (r === 'empty') {
      playSfx('error')
      toast('이 칸에 남은 곡이 없어요')
    }
  }

  const next = () => {
    playSfx('select')
    useGame.getState().dismissQuestion()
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

  useQuestionShortcuts(open, { clip: playClip, toggle: togglePlay, reveal, close: requestClose })

  /* ---------------- 결과 뒤 자동으로 다음 문제 ---------------- */

  /**
   * "그대로 두기"를 누른 문제 (문제 번호로 기억한다: 기록 창에서 맞힌 팀을 바꿔 결과가 새로 바뀌어도
   * 이 문제는 계속 자동으로 넘어가지 않는다)
   */
  const seq = useGame((s) => s.current?.seq ?? null)
  const [heldSeq, setHeldSeq] = useState<number | null>(null)
  const held = result != null && seq != null && heldSeq === seq
  useEffect(() => {
    if (!result || held) return
    const t = window.setTimeout(() => {
      const g = useGame.getState()
      if (g.current && g.current.result === result) g.dismissQuestion()
    }, AUTO_NEXT_MS)
    return () => window.clearTimeout(t)
  }, [result, held])

  /* ---------------- 누른 버튼이 사라지면 포커스를 알맞은 곳으로 ---------------- */

  const hasResult = result != null
  const revealed = !!view?.q.revealed
  const focusKey = `${hasResult}-${revealed}`
  const lastFocusKey = useRef(focusKey)
  useEffect(() => {
    if (lastFocusKey.current === focusKey) return
    lastFocusKey.current = focusKey
    const active = document.activeElement
    if (active && active !== document.body) return
    const target = rootRef.current?.querySelector<HTMLElement>(
      hasResult ? '[data-next-question]' : '[data-award-first]',
    )
    target?.focus({ preventScroll: true })
  }, [focusKey, hasResult])

  /* ---------------- 그리기 ---------------- */

  if (presenter && !open) return <PresenterEmpty />
  if (!view) return null

  const q = view.q

  return (
    <div ref={rootRef} className={`@container flex min-w-0 flex-col ${presenter ? 'gap-6' : 'gap-5'}`}>
      {presenter && <PresenterStrip view={view} live={tv === 'ok'} />}

      <ClipButtons view={view} big={presenter} canPlay={canPlay} onPlay={playClip} />

      <div className="flex flex-col gap-3">
        <PlayerBar songStart={song?.start ?? 0} disabled={!canPlay} big={presenter} onToggle={togglePlay} />
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-48">
            <StatusLine presenter={presenter} tv={tv} missing={!song} error={error} ready={ready} />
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
          held={held}
          onHold={() => setHeldSeq(q.seq)}
          onUndo={undo}
          onNext={next}
        />
      ) : (
        <AwardButtons view={view} big={presenter} teams={teams} onAward={award} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PixelButton size={presenter ? 'md' : 'sm'} onClick={reroll} disabled={!!q.result}>
          다른 곡 뽑기
          <span className="font-sans text-xs font-medium text-mist-300">
            {remaining > 0 ? `남은 ${remaining}곡` : '남은 곡 없음'}
          </span>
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
            : `${view.winnerName} ${q.result.points}점 획득!`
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
}

function StatusLine({ presenter, tv, missing, error, ready }: StatusLineProps) {
  if (missing) {
    return (
      <p role="alert" className="bg-berry-700 px-3 py-2 text-sm font-semibold text-cream">
        곡 정보를 찾을 수 없어요. ‘다른 곡 뽑기’로 바꿔 주세요.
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
        {youTubeErrorMessage(error)} ‘다른 곡 뽑기’로 다른 곡을 뽑아 보세요.
      </p>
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
  teams: { id: Id; name: string }[]
  onAward(teamId: Id | 'none'): void
}

function AwardButtons({ view, big, teams, onAward }: AwardButtonsProps) {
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
            aria-label={`${team.name} 정답, ${view.points}점`}
            className="w-full min-w-0 justify-between"
          >
            <span className="min-w-0 truncate">{team.name}</span>
            <span className="shrink-0 text-gold-300">+{view.points}</span>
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
  held: boolean
  onHold(): void
  onUndo(): void
  onNext(): void
}

function ResultPanel({ view, big, held, onHold, onUndo, onNext }: ResultPanelProps) {
  const reduce = useReducedMotion()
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
              <span className="text-gold-400">+{result.points}점</span>
            </>
          )}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        {!held && !reduce && (
          <div className="h-1 w-full bg-night-500" aria-hidden="true">
            <motion.div
              key={view.q.seq}
              className="h-full origin-left bg-gold-400"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: AUTO_NEXT_MS / 1000, ease: 'linear' }}
            />
          </div>
        )}
        <p className="text-xs text-mist-300">
          {held ? '자동으로 넘어가지 않아요. 준비되면 ‘다음 문제’를 눌러 주세요.' : '잠시 후 다음 문제로 넘어가요.'}
        </p>
      </div>

      <PixelButton variant="gold" size={big ? 'xl' : 'lg'} onClick={onNext} data-next-question="" className="w-full">
        다음 문제
      </PixelButton>

      <div className="flex flex-wrap items-center gap-3">
        <PixelButton size="sm" onClick={onUndo}>
          되돌리기
        </PixelButton>
        {!held && (
          <PixelButton size="sm" variant="ghost" onClick={onHold}>
            그대로 두기
          </PixelButton>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 진행자 화면 전용                                                       */
/* ------------------------------------------------------------------ */

/** live: 게임 화면 창이 준비됨 (아니면 플레이어 상태가 오래된 것일 수 있어 "재생 중"을 띄우지 않는다) */
function PresenterStrip({ view, live }: { view: QuestionView; live: boolean }) {
  const state = usePlayerStatus((s) => s.state)
  const playing = live && (state === 'playing' || state === 'buffering')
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
      <Chip on={playing}>{!live ? '게임 화면 대기' : playing ? '재생 중' : '멈춤'}</Chip>
    </div>
  )
}

function Chip({ on, children }: { on: boolean; children: string }) {
  return (
    <span
      className={`px-2.5 py-1.5 font-pixel pixel-crisp text-sm leading-none ${
        on ? 'bg-pine-500 text-cream' : 'bg-night-700 text-mist-300'
      }`}
    >
      {children}
    </span>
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
