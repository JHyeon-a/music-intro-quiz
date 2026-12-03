import { useEffect, useRef } from 'react'
import type { Id } from '../../../types'
import { PixelButton } from '../../../components/ui'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { youTubeErrorMessage, type PrepState } from '../../../lib/youtube'
import { useLibrary } from '../../../store/library'
import { usePlayerStatus } from '../../../store/playerStatus'
import { CloseQuestionDialog } from './CloseQuestionDialog'
import { skipDraw } from './draw'
import { PlayerBar } from './PlayerBar'
import { CheckIcon, CloseIcon, DiceIcon, NoteIcon, SkipIcon, ToStartIcon } from './pixelIcons'
import { useQuestionActions, type TvLink } from './useQuestionActions'
import type { QuestionView } from './useQuestionView'

/** 문제 진행 버튼들 */
export interface QuestionControlsProps {
  /** single: 한 화면 모드 클래식 문제 창 안, presenter: 진행자 화면 */
  variant: 'single' | 'presenter'
}

/**
 * 조작부: 공 뽑기 건너뛰기, 재생 버튼, 재생바, 정답 공개, 맞힌 팀, 랜덤 뽑기, 닫기, 단축키.
 * 진행하는 창에서만 그리므로 효과음·타이머를 여기서 써도 된다 (동작은 useQuestionActions).
 * 한 화면 모드의 마켓 모양은 이 대신 진행 매대(SingleCounter)를 쓴다.
 */
export function QuestionControls({ variant }: QuestionControlsProps) {
  const presenter = variant === 'presenter'
  const a = useQuestionActions(presenter)
  const { open, view, tv, canPlay, drawing } = a
  const teams = useLibrary((s) => s.teams)
  const song = view?.song ?? null
  const rootRef = useRef<HTMLDivElement>(null)

  /* ---------------- 누른 버튼이 사라지면 포커스를 알맞은 곳으로 ---------------- */

  const hasResult = view?.q.result != null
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

  return (
    <div ref={rootRef} className={`@container flex min-w-0 flex-col ${presenter ? 'gap-6' : 'gap-5'}`}>
      {/* 공 뽑기 건너뛰기: 한 화면 모드는 추첨기 그림 위, 진행자 화면은 이 줄 (그림이 TV에만 있으므로) */}
      {presenter && <PresenterStrip view={view} live={tv === 'ok'} drawing={drawing} onSkip={skipDraw} />}
      {presenter && tv === 'ok' && a.tvHidden && <HiddenTvNote />}

      <ClipButtons view={view} big={presenter} canPlay={canPlay} onPlay={a.playClip} />

      <div className="flex flex-col gap-3">
        <PlayerBar songStart={song?.start ?? 0} disabled={!canPlay} big={presenter} onToggle={a.togglePlay} />
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-48">
            <StatusLine
              presenter={presenter}
              tv={tv}
              missing={!song}
              error={a.error}
              ready={a.ready}
              prep={a.prep}
              onSkipPrep={a.skipPrep}
            />
          </div>
          <PixelButton size="sm" onClick={a.toStart} disabled={!canPlay} className="ml-auto">
            <ToStartIcon />
            시작 지점으로
          </PixelButton>
        </div>
      </div>

      <PixelButton variant="gold" size={presenter ? 'xl' : 'lg'} onClick={a.reveal} disabled={q.revealed} className="w-full">
        {q.revealed ? '정답 공개됨' : '정답 공개'}
      </PixelButton>

      {q.result ? (
        <ResultPanel
          view={view}
          big={presenter}
          showPoints={a.showPoints}
          onUndo={a.undo}
          onNext={a.next}
          onHighlight={a.hasHighlight ? a.replayHighlight : null}
        />
      ) : (
        <AwardButtons view={view} big={presenter} showPoints={a.showPoints} teams={teams} onAward={a.award} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PixelButton size={presenter ? 'md' : 'sm'} onClick={a.reroll} disabled={!!q.result || drawing}>
          <DiceIcon />
          랜덤 뽑기
          <span className="font-sans text-xs font-medium text-mist-300">{a.rerollNote}</span>
        </PixelButton>
        <PixelButton size={presenter ? 'md' : 'sm'} onClick={a.requestClose}>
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
            : a.showPoints
              ? `${view.winnerName} ${q.result.points}점 획득!`
              : `${view.winnerName} 정답!`
          : ''}
      </p>

      <CloseQuestionDialog dialog={a.closeDialog} />
    </div>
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
