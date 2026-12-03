import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PixelSnow } from '../../../components/fx'
import { youTubeErrorMessage } from '../../../lib/youtube'
import { usePlayerStatus } from '../../../store/playerStatus'
import { useScoreVisibility } from '../useScoreVisibility'
import { LotteryDraw } from '../question/LotteryDraw'
import { PlayerSlot } from '../question/PlayerSlot'
import { pixelSteps } from '../question/pixelEase'
import { useRevealConfetti } from '../question/useRevealConfetti'
import { useQuestionView, type QuestionView } from '../question/useQuestionView'
import { ART, FLIGHT } from './assets'
import { TurnRibbon } from './MarketHeader'
import { useStageScale } from './stageScale'
import { pixelMask, type PixelMask } from './pixelMask'
import { MaskCanvas } from './PixelText'
import { Ribbon } from './Ribbon'
import { FONT_B12, FONT_R10, inkRowsB12, useFontVersion } from './textWidth'

/*
 * 게임 화면(TV) 문제 장면 — 시안 Question-A "큰 달 앞을 지나가는 산타 썰매".
 * 640×360 무대의 논리 픽셀로 그리고, 글자는 시안 렌더러처럼 비트맵(PixelText)으로 정수 픽셀에 찍는다.
 * 노래가 나오는 동안 썰매가 날고, 공 뽑기·정답 공개 때는 가운데 나무 액자가 열린다.
 * 영상(PlayerSlot)은 액자 자리에 늘 마운트해 두고, 공개 전에는 같은 배경 조각(커튼)으로 덮는다.
 */

const FONT_R12 = '400 12px Galmuri11'
/** 영상 자리 (16:9) */
const VIDEO = { x: 144, y: 78, w: 352, h: 198 } as const
const COLOR = {
  cream0: '#fff9ee',
  cream1: '#fbefda',
  cream3: '#dec4a0',
  cream5: '#8b6b55',
  ink: '#3a2431',
  berry3: '#a33a51',
  berry5: '#561e36',
  gold1: '#f9da7f',
  shade: '#1e1016',
  night: '#1a1030',
}

const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h })

/** 12px 굵은 글자 한 줄을 높이 h 칸 가운데에 놓을 때 잉크 윗줄 (한글 기준으로 가운데, 영문·숫자는 그 줄에 맞춰) */
function inkTop(text: string, top: number, h: number, scale: 1 | 2): number {
  return top + Math.floor((h - 11 * scale) / 2) - scale + (inkRowsB12(text).top) * scale
}

/** 너비 안에 들어가게: 2배 → 1배 → 뒤를 잘라 "..." */
function fitText(text: string, maxW: number): { mask: PixelMask; scale: 1 | 2 } | null {
  const big = pixelMask(text, FONT_B12, true)
  if (!big) return null
  if (big.w <= maxW) return { mask: big, scale: 2 }
  const chars = [...text]
  for (let n = chars.length; n > 0; n--) {
    const t = n === chars.length ? text : `${chars.slice(0, n).join('').trimEnd()}...`
    const m = pixelMask(t, FONT_B12)
    if (m && m.w <= maxW) return { mask: m, scale: 1 }
  }
  return null
}

export function MarketQuestion() {
  useFontVersion()
  const { open, view } = useQuestionView()
  const showPoints = useScoreVisibility() === 'all'
  const boxRef = useRef<HTMLDivElement>(null)
  useRevealConfetti(open, view, boxRef, true)

  const error = usePlayerStatus((s) => s.error)
  const statusVideoId = usePlayerStatus((s) => s.videoId)
  const playState = usePlayerStatus((s) => s.state)
  const clipEnd = usePlayerStatus((s) => s.clipEnd)
  const song = view?.song ?? null
  const revealed = !!view?.q.revealed
  const drawing = open && !!view?.draw
  const playing =
    open && !!song && statusVideoId === song.videoId && (playState === 'playing' || playState === 'buffering')
  const errorMsg =
    error != null && song && (statusVideoId == null || statusVideoId === song.videoId) ? youTubeErrorMessage(error) : ''
  const message = view && !song ? '곡 정보를 찾을 수 없어요. 다른 곡을 뽑아 주세요.' : errorMsg
  const seq = view?.q.seq ?? 0
  const start = song?.start ?? 0
  const playingIndex =
    playing && view && clipEnd != null ? view.clipSeconds.findIndex((sec) => Math.abs(start + sec - clipEnd) < 0.05) : -1

  return (
    <>
      <img src={ART.questionBg} alt="" aria-hidden="true" style={box(0, 0, 640, 360)} />
      <StageSnow hidden={revealed} />
      <VideoWindow boxRef={boxRef} />
      <Curtain key={seq} revealed={revealed} />
      {/* 공 뽑기: 액자 안 (LotteryDraw는 16:9 @container 안을 cqw로 채운다) */}
      <div className="@container mk-abs" style={box(VIDEO.x, VIDEO.y, VIDEO.w, VIDEO.h)}>
        <AnimatePresence>
          {open && view?.draw && <LotteryDraw key={seq} draw={view.draw} seed={seq} audience />}
        </AnimatePresence>
      </div>
      <Frame show={open && (drawing || revealed)} delay={revealed ? 0.15 : 0} />
      <Flight show={open && !!view && !drawing && !revealed} playing={playing} seq={seq} />
      {revealed && errorMsg && (
        <p className="mk-abs mk-r12 bg-[#7b2b44] px-[6px] py-[4px] text-center" style={{ left: VIDEO.x, top: VIDEO.y, width: VIDEO.w }}>
          {errorMsg}
        </p>
      )}

      {view && (
        <>
          <Header view={view} showPoints={showPoints} activeIndex={playingIndex >= 0 ? playingIndex : view.q.tier} />
          <TurnRibbon />
          {!revealed && message && <CenterNote key={message} text={message} />}
          <BottomRibbon view={view} revealed={revealed} drawing={drawing} />
          {revealed ? (
            song?.artist && <Artist key={`artist-${seq}`} text={song.artist} />
          ) : (
            playing && clipEnd != null && <CandyBar start={start} clipEnd={clipEnd} />
          )}
          <ResultRibbon view={view} open={open} showPoints={showPoints} />
          <ScreenReaderText view={view} revealed={revealed} showPoints={showPoints} />
        </>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* 배경 위 층들                                                          */
/* ------------------------------------------------------------------ */

/** 내리는 눈: 무대 안(배경 바로 위)에 두되 화면 해상도로 그린다 */
function StageSnow({ hidden }: { hidden: boolean }) {
  const scale = useStageScale()
  return (
    <div
      aria-hidden="true"
      className="mk-abs pointer-events-none overflow-hidden transition-opacity duration-300"
      style={{
        left: 0,
        top: 0,
        width: 640 * scale,
        height: 360 * scale,
        transform: `scale(${1 / scale})`,
        transformOrigin: '0 0',
        opacity: hidden ? 0 : 1,
      }}
    >
      <PixelSnow count={36} />
    </div>
  )
}

/**
 * 영상 자리. 무대 배율을 되돌려(scale 1/배율) 영상이 화면 해상도 그대로 그려지게 한다.
 * 플레이어는 늘 그 자리에 마운트해 두고, 클릭·포커스·화면 낭독기가 영상에 닿지 않게 inert로 막는다.
 */
function VideoWindow({ boxRef }: { boxRef: RefObject<HTMLDivElement | null> }) {
  const scale = useStageScale()
  return (
    <div ref={boxRef} className="mk-abs overflow-hidden bg-[#0b0710]" style={box(VIDEO.x, VIDEO.y, VIDEO.w, VIDEO.h)}>
      <div
        inert
        aria-hidden="true"
        className="absolute left-0 top-0"
        style={{
          width: VIDEO.w * scale,
          height: VIDEO.h * scale,
          transform: `scale(${1 / scale})`,
          transformOrigin: '0 0',
        }}
      >
        <PlayerSlot />
      </div>
    </div>
  )
}

/** 공개 전 영상을 덮는 배경 조각 (배경과 이어져 보인다). 공개되면 위로 말려 올라간다 */
function Curtain({ revealed }: { revealed: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      aria-hidden="true"
      className="mk-abs"
      style={{
        ...box(VIDEO.x, VIDEO.y, VIDEO.w, VIDEO.h),
        backgroundImage: `url(${ART.questionBg})`,
        backgroundPosition: `${-VIDEO.x}px ${-VIDEO.y}px`,
      }}
      initial={false}
      animate={{ clipPath: revealed ? 'inset(0px 0px 100% 0px)' : 'inset(0px 0px 0% 0px)' }}
      transition={revealed && !reduce ? { delay: 0.55, duration: 0.5, ease: pixelSteps(9) } : { duration: 0 }}
    />
  )
}

/** 나무 액자 (위·왼쪽 4px, 아래·오른쪽 3px) + 눈 덮개 + 리본 */
function Frame({ show, delay }: { show: boolean; delay: number }) {
  const reduce = useReducedMotion()
  const x = VIDEO.x - 4
  const y = VIDEO.y - 4
  const w = VIDEO.w + 7
  const h = VIDEO.h + 7
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="frame"
          aria-hidden="true"
          className="mk-abs"
          style={{ left: 0, top: 0 }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.2 } }}
          transition={{ duration: reduce ? 0 : 0.24, ease: pixelSteps(3), delay: reduce ? 0 : delay }}
        >
          <div className="mk-abs mk-frame" style={box(x, y, w, h)}>
            {[
              [1, 1],
              [w - 2, 1],
              [1, h - 2],
              [w - 2, h - 2],
            ].map(([nx, ny]) => (
              <span key={`${nx}-${ny}`} className="mk-nail" style={{ left: nx, top: ny }} />
            ))}
          </div>
          <div
            className="mk-abs mk-tile-x"
            style={{ ...box(x - 1, y - 5, w + 2, 6), backgroundImage: `url(${ART.snowSign})` }}
          />
          <img src={ART.bow} alt="" style={box(320 - 6, y - 7, 13, 11)} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** 산타 썰매: 왼쪽에서 날아 들어오고, 정답이 공개되면 오른쪽 위로 날아간다. 노래가 나오는 동안 날갯짓 */
function Flight({ show, playing, seq }: { show: boolean; playing: boolean; seq: number }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key={seq}
          aria-hidden="true"
          className="mk-abs mk-flight"
          data-on={playing && !reduce ? '' : undefined}
          style={
            {
              ...box(FLIGHT.x, FLIGHT.y, FLIGHT.w, FLIGHT.h),
              backgroundImage: `url(${ART.flight})`,
              '--fw': `${FLIGHT.w}px`,
            } as CSSProperties
          }
          // 한 걸음에 정수 픽셀만큼 (440/11 = 40, 44/11 = 4)
          initial={reduce ? { opacity: 0 } : { x: -440, y: 44 }}
          animate={{ x: 0, y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { x: 360, y: -150, transition: { duration: 0.6, ease: pixelSteps(10) } }}
          transition={{ duration: reduce ? 0.2 : 0.9, ease: pixelSteps(11) }}
        />
      )}
    </AnimatePresence>
  )
}

/* ------------------------------------------------------------------ */
/* 위: 장르·연도 간판, 번호, 재생 길이, 점수                              */
/* ------------------------------------------------------------------ */

function Header({ view, showPoints, activeIndex }: { view: QuestionView; showPoints: boolean; activeIndex: number }) {
  const text = `${view.genre} · ${view.era}`
  const fit = fitText(text, 210)
  if (!fit) return null
  const big = fit.scale === 2
  const sw = fit.mask.w + 22
  const sh = big ? 36 : 25
  return (
    <>
      <div className="mk-abs mk-wood" style={box(16, 14, sw, sh)}>
        <div className="mk-wood-in" />
        {[
          [1, 1],
          [sw - 2, 1],
          [1, sh - 2],
          [sw - 2, sh - 2],
        ].map(([nx, ny]) => (
          <span key={`${nx}-${ny}`} className="mk-nail" style={{ left: nx, top: ny }} />
        ))}
      </div>
      <MaskCanvas
        mask={fit.mask}
        fill={COLOR.cream0}
        shadow={COLOR.shade}
        x={27}
        y={big ? 21 - 2 + inkRowsB12(text).top * 2 : 14 + 7 - 1 + inkRowsB12(text).top}
      />
      {view.number > 0 && <NumberTag label={`${view.draw ? '?' : view.number}번`} right={16 + sw} bottom={14 + sh} />}
      <ClipChips seconds={view.clipSeconds} active={activeIndex} y={14 + sh + 6} />
      {showPoints && <PointsTag view={view} />}
    </>
  )
}

/** 간판 오른쪽 아래에 걸린 금색 번호표 */
function NumberTag({ label, right, bottom }: { label: string; right: number; bottom: number }) {
  const m = pixelMask(label, FONT_B12)
  if (!m) return null
  return (
    <>
      <span className="mk-abs mk-tag" data-gold="" style={box(right - m.w - 5, bottom - 5, m.w + 10, 14)} />
      <MaskCanvas mask={m} fill={COLOR.ink} x={right - m.w - 1} y={bottom - 3} />
    </>
  )
}

/** 재생 길이 칩: 지금 단계(재생 중이면 그 길이)만 베리색 */
function ClipChips({ seconds, active, y }: { seconds: number[]; active: number; y: number }) {
  // 칩마다 왼쪽 끝 (앞 칩 너비 + 4px 간격)
  const masks = seconds.map((sec) => pixelMask(`${sec}초`, FONT_R12))
  const xs = masks.reduce<number[]>((acc, _m, i) => [...acc, i === 0 ? 18 : acc[i - 1] + (masks[i - 1]?.w ?? 0) + 16], [])
  return (
    <>
      {masks.map((m, i) => {
        if (!m) return null
        const x = xs[i]
        const on = i === active
        return (
          <span key={`${seconds[i]}-${i}`}>
            <span
              className="mk-abs mk-tag"
              data-berry={on ? '' : undefined}
              data-chip={on ? undefined : ''}
              style={box(x + 1, y + 1, m.w + 12, 14)}
            />
            <MaskCanvas mask={m} fill={on ? COLOR.cream0 : COLOR.ink} x={x + 7} y={y + 3 + Math.floor((14 - m.h) / 2)} />
          </span>
        )
      })}
    </>
  )
}

/** 오른쪽 위 점수표: "맞히면 100점" → 결과가 나면 "○○ 획득 +100점" / "이번 문제 0점" */
function PointsTag({ view }: { view: QuestionView }) {
  const reduce = useReducedMotion()
  const result = view.q.result
  const none = result?.teamId === 'none'
  const label = result ? (none ? '이번 문제' : `${view.winnerName ?? '맞힌 팀'} 획득`) : '맞히면'
  const value = result ? (none ? '0' : `+${result.points}`) : `${view.points}`
  const lab = pixelMask(label, FONT_R10)
  const pts = pixelMask(value, FONT_B12, true)
  const unit = pixelMask('점', FONT_B12)
  if (!lab || !pts || !unit) return null
  const pw = Math.max(pts.w + unit.w + 24, lab.w + 9 + 17)
  const ph = pts.h + 18
  const px = 640 - 18 - pw
  const py = 14
  return (
    <>
      <span className="mk-abs mk-tag" style={box(px + 1, py + 1, pw, ph)} />
      <img src={ART.starSmall} alt="" style={box(px + pw - 13, py + 4, 9, 9)} />
      <MaskCanvas mask={lab} fill={COLOR.cream5} x={px + 9} y={py + 5} />
      <motion.div
        key={value}
        className="mk-abs"
        style={{ left: 0, top: 0 }}
        initial={reduce ? false : { y: -4, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: pixelSteps(4) }}
      >
        <MaskCanvas mask={pts} fill={COLOR.berry3} shadow={COLOR.cream3} x={px + 9} y={py + 15} />
        <MaskCanvas mask={unit} fill={COLOR.berry3} x={px + 12 + pts.w} y={py + 15 + pts.h - unit.h} />
      </motion.div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* 아래: 질문/정답 리본, 사탕 막대, 가수, 결과                             */
/* ------------------------------------------------------------------ */

const RIBBON_Y = 302

function BottomRibbon({ view, revealed, drawing }: { view: QuestionView; revealed: boolean; drawing: boolean }) {
  const reduce = useReducedMotion()
  const text = revealed ? (view.song?.title ?? '알 수 없는 곡') : drawing ? '몇 번 곡이 나올까요?' : '어떤 노래일까요?'
  const fit = fitText(text, 540)
  if (!fit) return null
  const { mask, scale } = fit
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={text}
        className="mk-abs"
        style={{ left: 0, top: 0 }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.12 } }}
        transition={{ duration: reduce ? 0.15 : 0.3, ease: pixelSteps(3), delay: revealed && !reduce ? 0.5 : 0 }}
      >
        <Ribbon kind="cream" cx={320} y={RIBBON_Y} w={mask.w + 40} />
        <MaskCanvas mask={mask} fill={COLOR.ink} x={Math.round(320 - mask.w / 2)} y={inkTop(text, RIBBON_Y, 34, scale)} />
      </motion.div>
    </AnimatePresence>
  )
}

function Artist({ text }: { text: string }) {
  const reduce = useReducedMotion()
  const fit = fitTextSmall(text, 560)
  if (!fit) return null
  return (
    <motion.div
      className="mk-abs"
      style={{ left: 0, top: 0 }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0.15 : 0.28, ease: pixelSteps(3), delay: reduce ? 0 : 0.7 }}
    >
      <MaskCanvas mask={fit} fill={COLOR.gold1} outline={COLOR.night} x={Math.round(320 - fit.w / 2)} y={343} />
    </motion.div>
  )
}

/** 1배 굵은 글자를 너비 안에 (넘치면 뒤를 잘라 "...") */
function fitTextSmall(text: string, maxW: number): PixelMask | null {
  const chars = [...text]
  for (let n = chars.length; n > 0; n--) {
    const t = n === chars.length ? text : `${chars.slice(0, n).join('').trimEnd()}...`
    const m = pixelMask(t, FONT_B12)
    if (!m) return null
    if (m.w <= maxW) return m
  }
  return null
}

/** 재생 위치를 화면 주사율로 부드럽게 (플레이어 상태는 0.25초마다 오므로 그 사이를 이어 준다) */
function useSmoothTime(): number {
  const time = usePlayerStatus((s) => s.time)
  const state = usePlayerStatus((s) => s.state)
  const [shown, setShown] = useState(time)
  const base = useRef({ time, at: 0 })

  useEffect(() => {
    base.current = { time, at: performance.now() }
  }, [time])

  useEffect(() => {
    let id = 0
    const tick = () => {
      const b = base.current
      // 다음 상태가 늦게 와도 0.3초 넘게 앞서 나가지 않게
      const ahead = state === 'playing' ? Math.min(0.3, (performance.now() - b.at) / 1000) : 0
      const next = b.time + ahead
      // 새 상태가 조금 늦게 와도 뒤로 가지 않게 (막대가 1~2px 떨리지 않게). 크게 되돌아가면(다른 구간) 그대로
      setShown((prev) => (next < prev && prev - next < 0.5 ? prev : next))
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [state])

  return shown
}

function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 사탕 막대: 들은 만큼 빨강·흰 줄무늬가 차오르고, 양옆에 지난 시간과 전체 길이 */
function CandyBar({ start, clipEnd }: { start: number; clipEnd: number }) {
  const t = useSmoothTime()
  const total = Math.max(0.1, clipEnd - start)
  const elapsed = Math.min(total, Math.max(0, t - start))
  const bx = 214
  const by = 343
  const bw = 212
  const prog = elapsed / total
  const fill = Math.min(bw, Math.ceil(bw * prog))
  const left = pixelMask(clock(elapsed), FONT_R10)
  const right = pixelMask(clock(Math.round(total)), FONT_R10)
  return (
    <div aria-hidden="true" className="mk-abs" style={{ left: 0, top: 0 }}>
      <div className="mk-abs mk-candy" style={box(bx, by, bw, 8)}>
        <div className="mk-abs mk-tile-x" style={{ ...box(0, 0, fill, 8), backgroundImage: `url(${ART.candy})` }} />
      </div>
      {fill > 0 && <span className="mk-abs mk-twinkle" style={{ left: Math.round(bx + bw * prog), top: by + 3 }} />}
      {left && <MaskCanvas mask={left} fill={COLOR.cream1} shadow={COLOR.night} x={bx - left.w - 8} y={by - 1} />}
      {right && <MaskCanvas mask={right} fill={COLOR.cream1} shadow={COLOR.night} x={bx + bw + 8} y={by - 1} />}
    </div>
  )
}

/** 결과 리본: "1팀 +100점!" (점수를 숨기면 "1팀 정답!") / "아무도 못 맞혔어요" — 액자 아래쪽에 걸친다 */
function ResultRibbon({ view, open, showPoints }: { view: QuestionView; open: boolean; showPoints: boolean }) {
  const reduce = useReducedMotion()
  const result = open ? view.q.result : null
  const y = 248
  let content: ReactNode = null
  if (result) {
    const none = result.teamId === 'none'
    const name = none ? '아무도 못 맞혔어요' : (view.winnerName ?? '맞힌 팀')
    const tail = none ? '' : showPoints ? `+${result.points}점!` : '정답!'
    let a = pixelMask(name, FONT_B12, true)
    let b = tail ? pixelMask(tail, FONT_B12, true) : null
    let scale: 1 | 2 = 2
    if (a && (a.w + (b ? b.w + 10 : 0) > 520)) {
      a = fitTextSmall(name, 400)
      b = tail ? pixelMask(tail, FONT_B12) : null
      scale = 1
    }
    if (a) {
      const gap = b ? 5 * scale : 0
      const tw = a.w + gap + (b?.w ?? 0)
      const x0 = Math.round(320 - tw / 2)
      content = (
        <motion.div
          key={view.q.seq}
          className="mk-abs"
          style={{ left: 0, top: 0 }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.15 : 0.3, ease: pixelSteps(3), delay: reduce ? 0 : 0.35 }}
        >
          <Ribbon kind={none ? 'cream' : 'berry'} cx={320} y={y} w={tw + 40} />
          <MaskCanvas
            mask={a}
            fill={none ? COLOR.ink : COLOR.cream0}
            shadow={none ? undefined : COLOR.berry5}
            x={x0}
            y={inkTop(name, y, 34, scale)}
          />
          {b && <MaskCanvas mask={b} fill={COLOR.gold1} shadow={COLOR.berry5} x={x0 + a.w + gap} y={inkTop(tail, y, 34, scale)} />}
        </motion.div>
      )
    }
  }
  return <AnimatePresence>{content}</AnimatePresence>
}

/** 문제를 못 내는 사정 (곡이 지워졌거나 영상 오류): 달 아래 크림 꼬리표 */
function CenterNote({ text }: { text: string }) {
  const m = fitTextSmall(text, 420)
  if (!m) return null
  const w = m.w + 16
  const x = Math.round(320 - w / 2)
  const y = 238
  return (
    <>
      <span className="mk-abs mk-tag" style={box(x, y, w, 21)} />
      <MaskCanvas mask={m} fill={COLOR.ink} x={x + 8} y={y + 5} />
    </>
  )
}

/** 비트맵 글자 대신 화면 낭독기가 읽을 글 */
function ScreenReaderText({ view, revealed, showPoints }: { view: QuestionView; revealed: boolean; showPoints: boolean }) {
  return (
    <div className="sr-only-text">
      <p>{view.draw ? `${view.genre} · ${view.era}` : view.category}</p>
      {showPoints && <p>맞히면 {view.points}점</p>}
      <p aria-live="polite">
        {revealed ? `정답: ${view.song?.title ?? '알 수 없는 곡'}${view.song?.artist ? ` - ${view.song.artist}` : ''}` : '어떤 노래일까요?'}
      </p>
    </div>
  )
}
