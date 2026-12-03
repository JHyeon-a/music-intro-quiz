import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { formatTime } from '../../../lib/time'
import { youTubeErrorMessage } from '../../../lib/youtube'
import { useGame } from '../../../store/game'
import { turnTeam } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { usePlayerStatus } from '../../../store/playerStatus'
import { boardCellKey, focusBoard } from '../board/boardFocus'
import { ART } from '../market/assets'
import '../market/market.css'
import { CloseQuestionDialog } from '../question/CloseQuestionDialog'
import { skipDraw } from '../question/draw'
import {
  CheckIcon,
  CloseIcon,
  DiceIcon,
  FlagIcon,
  LogIcon,
  MenuIcon,
  NoteIcon,
  PauseIcon,
  PlayIcon,
  SkipIcon,
  StarIcon,
  ToStartIcon,
  UndoIcon,
} from '../question/pixelIcons'
import { useQuestionActions, type QuestionActions } from '../question/useQuestionActions'
import type { QuestionView } from '../question/useQuestionView'
import { useSeekBar } from '../question/useSeekBar'
import { goToMenu, useEndGame, useGameLog, useNewGame } from '../screen/gameActionHooks'
import { undoLast } from '../screen/gameCommands'
import { useSongStock } from '../screen/useSongStock'

/** 무대(640) 한 픽셀이 화면에서 최소 몇 px인지 (좁은 창에서도 글자가 읽히게) */
const MIN_SCALE = 1.5

type Phase = 'board' | 'question' | 'revealed' | 'result'

/**
 * 한 화면 모드 진행 매대: 무대 아래 나무 판에 진행 버튼을 모은다.
 * 무대와 같은 픽셀 크기로 키우고(가로 640 기준), 버튼이 많으면 두 줄로 늘어난다 (그만큼 무대가 낮아진다).
 * 게임판일 때는 메뉴·되돌리기·기록·끝내기, 문제일 때는 듣기·재생·정답 공개, 공개 뒤에는 맞힌 팀, 결과 뒤에는 다음 문제.
 */
export function SingleCounter() {
  const a = useQuestionActions(false)
  const { open, view } = a
  const outerRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ k: 2, width: 640, height: 48 })

  /* 창 너비에 맞춰 키우기: 너비는 무대와 같은 배율, 높이는 내용만큼 */
  useLayoutEffect(() => {
    const outer = outerRef.current
    const bar = barRef.current
    if (!outer || !bar) return
    const update = () => {
      const w = outer.clientWidth
      const k = Math.max(MIN_SCALE, w / 640)
      setFit({ k, width: w / k, height: bar.offsetHeight })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(outer)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [])

  const phase: Phase = !open || !view ? 'board' : view.q.result ? 'result' : view.q.revealed ? 'revealed' : 'question'
  useCounterFocus(phase, a.drawing, view, barRef)

  return (
    <div
      ref={outerRef}
      role="region"
      aria-label="진행 매대"
      className="relative z-40 shrink-0 overflow-hidden"
      style={{ height: Math.ceil(fit.height * fit.k) }}
    >
      <div ref={barRef} className="mk-bar" style={{ width: fit.width, transform: `scale(${fit.k})` }}>
        <div className="mk-bar-beam" data-seek={open && view ? '' : undefined}>
          {open && view ? <SeekBeam view={view} a={a} /> : <div className="mk-bar-bulbs" />}
        </div>
        <Body phase={phase} a={a} />
      </div>

      <CloseQuestionDialog dialog={a.closeDialog} />
      {/* 결과를 화면 낭독기에 알린다 (영역이 미리 있어야 바뀐 내용을 읽어 준다) */}
      <p className="sr-only-text" aria-live="polite">
        {view?.q.result
          ? view.q.result.teamId === 'none'
            ? '아무도 못 맞혔어요.'
            : a.showPoints
              ? `${view.winnerName} ${view.q.result.points}점 획득!`
              : `${view.winnerName} 정답!`
          : ''}
      </p>
    </div>
  )
}

/**
 * 매대 안쪽. 문제를 진행하는 동안 매대 높이가 바뀌지 않도록 버튼이 가장 많은 줄(문제 줄, 맞힌 팀 줄)을
 * 몰래 그려 재고 그중 높은 쪽을 최소 높이로 둔다 (팀·듣기 버튼이 많아 두 줄이 되면 처음부터 두 줄 높이).
 */
function Body({ phase, a }: { phase: Phase; a: QuestionActions }) {
  const questionGhost = useRef<HTMLDivElement>(null)
  const revealedGhost = useRef<HTMLDivElement>(null)
  const [minH, setMinH] = useState(0)
  const clipSeconds = useLibrary((s) => s.settings.clipSeconds)
  useLayoutEffect(() => {
    const els = [questionGhost.current, revealedGhost.current].filter((el): el is HTMLDivElement => el != null)
    const update = () => setMinH(Math.max(0, ...els.map((el) => el.offsetHeight)))
    update()
    const ro = new ResizeObserver(update)
    for (const el of els) ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div className="mk-bar-body" style={{ minHeight: minH }}>
      <div ref={questionGhost} className="mk-bar-ghost" aria-hidden="true" inert>
        <QuestionButtons
          clipSeconds={a.view?.clipSeconds ?? clipSeconds}
          heardUpTo={-1}
          playingIndex={-1}
          playing
          canPlay
          prepAd={false}
          drawing={false}
          broken={false}
          rerollNote=""
          rerollShort="99곡"
        />
      </div>
      <div ref={revealedGhost} className="mk-bar-ghost" aria-hidden="true" inert>
        <RevealedRow a={a} ghost />
      </div>
      {phase === 'board' && <BoardRow />}
      {phase === 'question' && <QuestionRow a={a} />}
      {phase === 'revealed' && <RevealedRow a={a} />}
      {phase === 'result' && <ResultRow a={a} />}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 게임판                                                                */
/* ------------------------------------------------------------------ */

function BoardRow() {
  const { total, remaining } = useSongStock()
  const log = useGameLog(true)
  const end = useEndGame()
  const fresh = useNewGame('single')

  return (
    <div className="mk-bar-row">
      <div className="mk-bar-group">
        <Btn icon={<MenuIcon scale={1} />} onClick={goToMenu}>
          메뉴
        </Btn>
        <Btn icon={<UndoIcon scale={1} />} onClick={undoLast}>
          되돌리기
        </Btn>
        <Btn icon={<LogIcon scale={1} />} aria-haspopup="dialog" onClick={log.show}>
          진행 기록
          {log.count > 0 && <span className="mk-key">{log.count}</span>}
        </Btn>
      </div>
      <div className="mk-bar-mid" role="status">
        {total === 0 ? (
          <span className="mk-bar-note">곡 관리에서 곡을 넣으면 게임판이 채워져요</span>
        ) : remaining === 0 ? (
          <span className="mk-bar-note" data-gold="">
            모든 곡이 나왔어요. 새 게임으로 다시 시작할 수 있어요
          </span>
        ) : (
          <>
            <span className="mk-bar-note">선물 칸을 누르면 문제가 열려요</span>
            <span className="mk-bar-note">점수판·리본을 누르면 점수·차례를 고쳐요</span>
          </>
        )}
      </div>
      <div className="mk-bar-group" data-end="">
        <Btn
          icon={<FlagIcon scale={1} />}
          kind={end.hostRule ? 'gold' : undefined}
          aria-haspopup="dialog"
          onClick={end.ask}
        >
          게임 끝내기
        </Btn>
        <Btn aria-haspopup="dialog" onClick={fresh.ask}>
          새 게임
        </Btn>
      </div>
      {log.dialog}
      {end.dialog}
      {fresh.dialog}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 문제                                                                  */
/* ------------------------------------------------------------------ */

function QuestionRow({ a }: { a: QuestionActions }) {
  const state = usePlayerStatus((s) => s.state)
  const clipEnd = usePlayerStatus((s) => s.clipEnd)
  const view = a.view
  if (!view) return null
  const start = view.song?.start ?? 0
  // 재생할 수 없을 때는 남아 있는 지난 상태로 재생 표시를 하지 않는다
  const playing = a.canPlay && (state === 'playing' || state === 'buffering')
  const playingIndex =
    playing && clipEnd != null ? view.clipSeconds.findIndex((sec) => Math.abs(start + sec - clipEnd) < 0.05) : -1
  return (
    <QuestionButtons
      clipSeconds={view.clipSeconds}
      heardUpTo={view.q.tier}
      playingIndex={playingIndex}
      playing={playing}
      canPlay={a.canPlay}
      prepAd={a.ready && a.prep === 'ad'}
      drawing={a.drawing}
      broken={!view.song || a.error != null}
      rerollNote={a.rerollNote}
      rerollShort={a.rerollShort}
      on={a}
    />
  )
}

interface QuestionButtonsProps {
  clipSeconds: number[]
  /** 이 번호까지의 듣기 버튼은 들었음 */
  heardUpTo: number
  playingIndex: number
  playing: boolean
  canPlay: boolean
  /** 광고를 소리 없이 넘기는 중 (재생 버튼 대신 "바로 재생") */
  prepAd: boolean
  drawing: boolean
  /** 곡을 재생할 수 없음 (다른 곡 버튼을 눈에 띄게) */
  broken: boolean
  rerollNote: string
  rerollShort: string
  /** 없으면 높이를 재려는 가짜 줄 */
  on?: QuestionActions
}

/** 문제 줄: 듣기 버튼 · 재생 · 처음으로 | 다른 곡 · 닫기 · 정답 공개 (공 뽑기 중이면 왼쪽은 건너뛰기) */
function QuestionButtons(p: QuestionButtonsProps) {
  const on = p.on
  return (
    <div className="mk-bar-row">
      <div className="mk-bar-group">
        {/* key: 건너뛰기 버튼 자리를 재생 버튼이 이어받지 않게 (포커스가 엉뚱한 버튼에 남는다) */}
        {p.drawing ? (
          <Fragment key="draw">
            <span className="mk-bar-label" role="status">
              <span className="mk-blink" aria-hidden="true" />공 뽑는 중
            </span>
            <Btn
              kind="gold"
              icon={<SkipIcon scale={1} />}
              keyHint="Space"
              aria-keyshortcuts="Space"
              data-draw-skip=""
              onClick={skipDraw}
            >
              건너뛰기
            </Btn>
          </Fragment>
        ) : (
          <Fragment key="play">
            <div role="group" aria-label="인트로 듣기" className="mk-bar-group">
              {p.clipSeconds.map((seconds, i) => {
                const heard = i <= p.heardUpTo
                const isPlaying = i === p.playingIndex
                const key = i < 9 ? String(i + 1) : undefined
                return (
                  <Btn
                    key={`${seconds}-${i}`}
                    kind={isPlaying ? 'berry' : heard ? 'heard' : undefined}
                    icon={isPlaying ? <NoteIcon scale={1} /> : heard ? <CheckIcon scale={1} /> : <PlayIcon scale={1} />}
                    keyHint={key}
                    aria-keyshortcuts={key}
                    aria-label={`${seconds}초 듣기${isPlaying ? ', 재생 중' : heard ? ', 들었음' : ''}`}
                    off={!p.canPlay}
                    data-clip-index={i}
                    onClick={() => on?.playClip(i)}
                  >
                    {seconds}초
                  </Btn>
                )
              })}
            </div>
            {p.prepAd ? (
              <Btn
                kind="gold"
                title="광고를 기다리지 않고 재생해요. 광고 소리가 먼저 나올 수 있어요."
                onClick={() => on?.skipPrep()}
              >
                바로 재생
              </Btn>
            ) : (
              <Btn
                icon={p.playing ? <PauseIcon scale={1} /> : <PlayIcon scale={1} />}
                keyHint="Space"
                aria-keyshortcuts="Space"
                off={!p.canPlay}
                onClick={() => on?.togglePlay()}
              >
                {p.playing ? '멈춤' : '재생'}
              </Btn>
            )}
            <Btn
              icon={<ToStartIcon scale={1} />}
              aria-label="시작 지점으로"
              title="시작 지점으로"
              off={!p.canPlay}
              onClick={() => p.canPlay && on?.toStart()}
            />
          </Fragment>
        )}
      </div>
      <div className="mk-bar-group" data-end="">
        <Btn
          icon={<DiceIcon scale={1} />}
          kind={p.broken ? 'berry' : undefined}
          title={p.rerollNote}
          aria-label={`다른 곡 뽑기 (${p.rerollNote})`}
          off={p.drawing}
          onClick={() => on?.reroll()}
        >
          다른 곡<span className="mk-key">{p.rerollShort}</span>
        </Btn>
        <Btn icon={<CloseIcon scale={1} />} keyHint="Esc" aria-keyshortcuts="Escape" onClick={() => on?.requestClose()}>
          닫기
        </Btn>
        <Btn
          icon={<StarIcon scale={1} />}
          kind="gold"
          bold
          keyHint="R"
          aria-keyshortcuts="R"
          onClick={() => on?.reveal()}
        >
          정답 공개
        </Btn>
      </div>
    </div>
  )
}

/** ▶ 재생 / ❚❚ 멈춤 (Space) */
function ToggleButton({ a }: { a: QuestionActions }) {
  const state = usePlayerStatus((s) => s.state)
  const playing = a.canPlay && (state === 'playing' || state === 'buffering')
  return (
    <Btn
      icon={playing ? <PauseIcon scale={1} /> : <PlayIcon scale={1} />}
      keyHint="Space"
      aria-keyshortcuts="Space"
      off={!a.canPlay}
      onClick={a.togglePlay}
    >
      {playing ? '멈춤' : '재생'}
    </Btn>
  )
}

/* ------------------------------------------------------------------ */
/* 정답 공개 뒤: 맞힌 팀                                                   */
/* ------------------------------------------------------------------ */

function RevealedRow({ a, ghost = false }: { a: QuestionActions; ghost?: boolean }) {
  const teams = useLibrary((s) => s.teams)
  const turnIndex = useGame((s) => s.turnIndex)
  const turnId = turnTeam(teams, turnIndex)?.id
  const points = a.view?.points ?? 0
  const noop = () => {}

  return (
    <div className="mk-bar-row">
      <div className="mk-bar-group" role="group" aria-label="맞힌 팀 고르기">
        <span className="mk-bar-label">맞힌 팀</span>
        {teams.map((team, i) => (
          <Btn
            key={team.id}
            wide
            data-award-first={i === 0 && !ghost ? '' : undefined}
            aria-label={a.showPoints ? `${team.name} 정답, ${points}점` : `${team.name} 정답`}
            onClick={ghost ? noop : () => a.award(team.id)}
          >
            <span className="mk-clip" style={{ maxWidth: 96 }}>
              {team.name}
            </span>
            {team.id === turnId && (
              <span className="mk-tag mk-r10 mk-btn-flag" data-berry="" aria-hidden="true">
                차례
              </span>
            )}
          </Btn>
        ))}
        <Btn kind="snow" onClick={ghost ? noop : () => a.award('none')}>
          아무도 못 맞힘
        </Btn>
      </div>
      <div className="mk-bar-group" data-end="">
        {ghost ? <Btn icon={<PlayIcon scale={1} />} keyHint="Space">재생</Btn> : <ToggleButton a={a} />}
        <Btn icon={<CloseIcon scale={1} />} keyHint="Esc" aria-keyshortcuts="Escape" onClick={ghost ? noop : a.requestClose}>
          닫기
        </Btn>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 결과                                                                  */
/* ------------------------------------------------------------------ */

function ResultRow({ a }: { a: QuestionActions }) {
  const view = a.view
  const result = view?.q.result
  if (!view || !result) return null
  const none = result.teamId === 'none'

  return (
    <div className="mk-bar-row">
      <div className="mk-bar-result">
        {none ? (
          <PixelSprite sprite={SPRITES.snowman} scale={1} />
        ) : (
          <PixelSprite sprite={SPRITES.gift} colors={WRAP_COLORS.pine} scale={1} />
        )}
        {none ? (
          <span className="mk-bar-big">아무도 못 맞혔어요</span>
        ) : (
          <span className="mk-bar-big">
            <span className="mk-clip">{view.winnerName}</span>
            <span data-gold="">{a.showPoints ? `정답! +${result.points}점` : '정답!'}</span>
          </span>
        )}
      </div>
      <div className="mk-bar-group" data-end="">
        <ToggleButton a={a} />
        <Btn icon={<UndoIcon scale={1} />} onClick={a.undo}>
          되돌리기
        </Btn>
        {a.hasHighlight && (
          <Btn icon={<NoteIcon scale={1} />} onClick={a.replayHighlight}>
            {none ? '하이라이트 듣기' : '하이라이트 다시 듣기'}
          </Btn>
        )}
        <Btn kind="gold" bold icon={<SkipIcon scale={1} />} data-next-question="" onClick={a.next}>
          다음 문제
        </Btn>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 윗판: 곡 위치 막대                                                      */
/* ------------------------------------------------------------------ */

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))

/**
 * 사탕 줄무늬가 차오르는 곡 위치 막대 (끌어서 옮긴다). 금색 선은 인트로 시작 지점.
 * 오른쪽 끝에 지금 위치 / 곡 길이, 준비 중이거나 재생할 수 없으면 그 이유.
 */
function SeekBeam({ view, a }: { view: QuestionView; a: QuestionActions }) {
  const songStart = view.song?.start ?? 0
  const { value, max, duration, onPointerDown, onChange } = useSeekBar(songStart, !a.canPlay)
  const p = clamp01(value / max)
  const sp = clamp01(songStart / max)
  return (
    <>
      <div className="mk-seek" data-off={a.canPlay ? undefined : ''}>
        <div
          className="mk-seek-fill"
          style={{ width: `${p * 100}%`, backgroundImage: `url(${ART.candy})` }}
          aria-hidden="true"
        />
        {songStart > 0 && <div className="mk-seek-start" style={{ left: `${sp * 100}%` }} aria-hidden="true" />}
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={value}
          disabled={!a.canPlay}
          aria-label="곡 위치"
          aria-valuetext={duration > 0 ? `${formatTime(value)} / ${formatTime(duration)}` : formatTime(value)}
          onPointerDown={onPointerDown}
          onChange={onChange}
        />
      </div>
      <BeamStatus a={a} value={value} duration={duration} />
    </>
  )
}

/** 막대 오른쪽: 지금 위치 / 곡 길이, 또는 기다리는 이유 · 재생할 수 없는 이유 */
function BeamStatus({ a, value, duration }: { a: QuestionActions; value: number; duration: number }) {
  if (a.drawing) return null
  if (!a.view?.song || a.error != null) {
    const msg = !a.view?.song ? '곡 정보를 찾을 수 없어요. 다른 곡으로 바꿔 주세요.' : youTubeErrorMessage(a.error)
    return (
      <span className="mk-beam-status" data-tone="alert" role="alert" title={msg}>
        {msg}
      </span>
    )
  }
  const wait = !a.ready
    ? '플레이어 준비 중'
    : a.prep === 'loading'
      ? '곡 준비 중'
      : a.prep === 'ad'
        ? '광고를 소리 없이 넘기는 중'
        : null
  if (wait) {
    return (
      <span className="mk-beam-status" data-tone="wait" role="status">
        <span className="mk-blink" aria-hidden="true" />
        {wait}
      </span>
    )
  }
  return (
    <span className="mk-beam-status">
      {formatTime(value)}
      {duration > 0 && ` / ${formatTime(duration)}`}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* 버튼                                                                  */
/* ------------------------------------------------------------------ */

interface BtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  kind?: 'gold' | 'berry' | 'snow' | 'heard'
  icon?: ReactNode
  /** 오른쪽에 작게 쓰는 단축키 */
  keyHint?: string
  bold?: boolean
  /** 팀 버튼처럼 너비를 넉넉히 */
  wide?: boolean
  /** 누를 수 없는 상태로 보이게 (누르면 이유를 알려 주는 버튼이라 disabled 대신) */
  off?: boolean
  [data: `data-${string}`]: string | number | undefined
}

function Btn({ kind, icon, keyHint, bold, wide, off, children, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      className="mk-tag mk-btn"
      data-kind={kind}
      data-bold={bold ? '' : undefined}
      data-wide={wide ? '' : undefined}
      aria-disabled={off ? true : undefined}
      {...rest}
    >
      {icon && <span className="mk-btn-icon">{icon}</span>}
      {children}
      {keyHint && (
        <kbd className="mk-key" aria-hidden="true">
          {keyHint}
        </kbd>
      )}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* 포커스                                                                */
/* ------------------------------------------------------------------ */

/**
 * 누른 버튼이 사라지면(단계가 바뀌면) 포커스를 알맞은 곳으로:
 * 문제 → 첫 듣기 버튼 (공 뽑기 중이면 건너뛰기), 정답 공개 → 첫 팀, 결과 → 다음 문제, 닫힘 → 문제를 연 칸 근처.
 * 포커스가 아직 살아 있는 곳에 있으면 그대로 둔다.
 */
function useCounterFocus(
  phase: Phase,
  drawing: boolean,
  view: QuestionView | null,
  barRef: RefObject<HTMLDivElement | null>,
) {
  const key = `${phase}-${drawing}`
  const last = useRef(key)
  /** 문제를 연 칸 (닫히면 그 칸 근처로 돌아간다) */
  const lastCell = useRef<string | null>(null)
  const cell = view ? boardCellKey(view.q.genreId, view.q.eraId) : null
  useEffect(() => {
    if (cell) lastCell.current = cell
  }, [cell])

  useEffect(() => {
    if (last.current === key) return
    last.current = key
    const place = () => {
      const active = document.activeElement
      const lost = !active || active === document.body || !active.isConnected || !!active.closest('[inert]')
      if (!lost) return
      if (phase === 'board') {
        focusBoard(lastCell.current)
        return
      }
      const selector =
        phase === 'result'
          ? '[data-next-question]'
          : phase === 'revealed'
            ? '[data-award-first]'
            : drawing
              ? '[data-draw-skip]'
              : '[data-clip-index="0"]'
      const targets = barRef.current?.querySelectorAll<HTMLElement>(selector) ?? []
      // 높이를 재려고 몰래 그린 줄(inert)은 빼고
      Array.from(targets)
        .find((el) => !el.closest('[inert]'))
        ?.focus({ preventScroll: true })
    }
    place()
    // 확인 창에서 고른 일로 단계가 바뀌면 포커스가 닫히는 창 안에 남았다가 창이 사라질 때 <body>로 빠진다: 창이 닫힌 뒤 한 번 더
    const t = window.setTimeout(place, 350)
    return () => window.clearTimeout(t)
  }, [key, phase, drawing, barRef])
}
