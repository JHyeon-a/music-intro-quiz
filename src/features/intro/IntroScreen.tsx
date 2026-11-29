/**
 * 시작 화면 — 크리스마스 이브에 레트로 게임을 켜는 느낌 (약 5초).
 *  1) 별이 반짝이며 나타나고 달이 떠오르고, 아래에 눈 덮인 픽셀 마을이 올라온다.
 *  2) 루돌프가 산타 썰매를 끌고 왼쪽 → 오른쪽으로 날아가며 금빛 반짝이를 남긴다.
 *  3) "인트로 퀴즈"가 한 글자씩 떨어져 통통 튀며 착지, CHRISTMAS EDITION 타자 효과.
 *  4) PRESS START 깜빡임.
 * 연출 중 아무 키·클릭 → 바로 마지막 장면. 마지막 장면에서 Enter·Space·클릭 → 효과음 + onDone 한 번.
 * (메뉴로 넘어가는 픽셀 전환은 화면이 바뀌어도 남아 있는 App이 맡는다)
 * 움직임 줄이기 설정이면 처음부터 마지막 장면을 보여준다.
 */
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { motion, useReducedMotion, type Easing } from 'motion/react'
import { PixelSnow, TwinkleStars } from '../../components/fx'
import { PixelSprite, SPRITES, type Sprite } from '../../components/pixel'
import { playSfx } from '../../lib/sfx'
import { TITLE_SHADOW, TownSkyline } from './scenery'

export interface IntroScreenProps {
  /** START를 누르면 딱 한 번 호출 → App이 픽셀 전환과 함께 메뉴로 넘긴다 */
  onDone: () => void
}

/* ------------------------------------------------------------------ */
/* 타임라인                                                            */
/* ------------------------------------------------------------------ */

/** 0 꺼진 화면 · 1 밤하늘 · 2 썰매 · 3 제목 · 4 에디션 문구 · 5 PRESS START(마지막 장면) */
type Phase = 0 | 1 | 2 | 3 | 4 | 5
const FINAL: Phase = 5
const TIMELINE: ReadonlyArray<readonly [Phase, number]> = [
  [1, 60],
  [2, 1000],
  [3, 2500],
  [4, 3800],
  [5, 5000],
]

/** 아직 안 나옴 / 등장 애니메이션 / 이미 다 나온 상태(건너뛰기·움직임 줄이기) */
type Reveal = 'hidden' | 'animate' | 'static'
const revealAt = (phase: Phase, at: Phase, instant: boolean): Reveal =>
  phase < at ? 'hidden' : instant ? 'static' : 'animate'

/** 건너뛰면 CSS 전환을 빼서 바로 마지막 값으로 */
const tr = (instant: boolean, classes: string) => (instant ? '' : classes)

/** 픽셀 게임처럼 뚝뚝 끊기는 이징 */
const steps =
  (n: number): Easing =>
  (t: number) =>
    t >= 1 ? 1 : Math.floor(t * n) / n

/** 썰매 배율·높이는 화면 크기에 맞춰 정한다 */
const viewport = () => ({ w: window.innerWidth, h: window.innerHeight })

/**
 * 썰매 픽셀 배율: 화면 너비 256px마다 1배 (1280px 이상이면 5배, 좁은 화면은 2배).
 * 낮고 넓은 창에서는 높이에 맞춰 줄여 하늘을 가리지 않게 한다. 픽셀이 또렷하게 정수로만.
 */
const sleighScale = ({ w, h }: { w: number; h: number }) =>
  Math.min(5, Math.max(2, Math.floor(Math.min(w / 256, h / 140))))

/* ------------------------------------------------------------------ */
/* 제목                                                                */
/* ------------------------------------------------------------------ */

const TITLE = '인트로 퀴즈'
const TITLE_LETTERS = Array.from(TITLE).map((ch, i, all) => ({
  ch,
  key: i,
  /** 공백을 뺀 순서 (떨어지는 차례) */
  order: all.slice(0, i).filter((c) => c !== ' ').length,
}))

/** 떨어지기 → 착지(찌그러짐) → 두 번 통통 */
const DROP_TIMES = [0, 0.4, 0.47, 0.62, 0.76, 0.88, 1]
const DROP_EASE: Easing[] = ['easeIn', 'linear', steps(3), steps(3), steps(3), steps(2)]

function TitleLetters({ reveal }: { reveal: Reveal }) {
  const [drop] = useState(() => Math.round(viewport().h * 0.75))
  const b1 = Math.round(drop * 0.06)
  const b2 = Math.round(drop * 0.02)
  return (
    <h1
      className="whitespace-nowrap font-pixel pixel-crisp text-[clamp(3rem,14vw,8.5rem)] leading-none text-cream [--sh:3px] sm:[--sh:5px] lg:[--sh:6px]"
      style={{ textShadow: TITLE_SHADOW }}
    >
      <span className="sr-only-text">{TITLE}</span>
      <span aria-hidden="true">
        {TITLE_LETTERS.map(({ ch, key, order }) => {
          if (ch === ' ') return <span key={key} className="inline-block w-[0.3em]" />
          if (reveal === 'hidden')
            return (
              <span key={key} className="inline-block opacity-0">
                {ch}
              </span>
            )
          if (reveal === 'static')
            return (
              <span key={key} className="inline-block">
                {ch}
              </span>
            )
          const delay = order * 0.12
          return (
            <motion.span
              key={key}
              className="inline-block origin-bottom will-change-transform"
              initial={{ opacity: 0, y: -drop, scaleY: 1.18, scaleX: 0.9 }}
              animate={{
                opacity: 1,
                y: [-drop, -Math.round(drop * 0.03), 0, -b1, 0, -b2, 0],
                scaleY: [1.18, 1.18, 0.74, 1.08, 0.92, 1.02, 1],
                scaleX: [0.9, 0.9, 1.2, 0.96, 1.05, 1, 1],
              }}
              transition={{
                duration: 1,
                delay,
                times: DROP_TIMES,
                ease: DROP_EASE,
                opacity: { duration: 0.12, delay },
              }}
            >
              {ch}
            </motion.span>
          )
        })}
      </span>
    </h1>
  )
}

/* ------------------------------------------------------------------ */
/* 타자 효과                                                           */
/* ------------------------------------------------------------------ */

function Typewriter({ text, reveal, className = '' }: { text: string; reveal: Reveal; className?: string }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (reveal !== 'animate' || count >= text.length) return
    const t = window.setTimeout(() => setCount((c) => c + 1), 45)
    return () => window.clearTimeout(t)
  }, [reveal, count, text.length])

  const shown = reveal === 'static' ? text.length : reveal === 'hidden' ? 0 : count
  const typing = reveal === 'animate' && shown < text.length
  return (
    <span className={className}>
      <span className="sr-only-text">{text}</span>
      <span aria-hidden="true">{text.slice(0, shown)}</span>
      {/* 폭이 0인 자리에 커서를 띄워서 글자 위치가 밀리지 않게 */}
      <span aria-hidden="true" className="relative inline-block w-0 align-baseline">
        {typing && <span className="absolute -top-[0.85em] left-[0.1em] h-[1em] w-[0.55em] bg-gold-400" />}
      </span>
      <span aria-hidden="true" className="invisible">
        {text.slice(shown)}
      </span>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* 썰매 비행                                                           */
/* ------------------------------------------------------------------ */

/** 스프라이트에서 특정 색 글자(예: 루돌프 코 'N')의 첫 위치를 찾는다 */
function findPixel(sprite: Sprite, ch: string): { x: number; y: number } | null {
  const rows = sprite.frames[0] ?? []
  for (let y = 0; y < rows.length; y++) {
    const x = rows[y].indexOf(ch)
    if (x >= 0) return { x, y }
  }
  return null
}

const NOSE = findPixel(SPRITES.rudolph, 'N')
/** 루돌프 코 불빛 (스프라이트 코 색 #ff4d4d 반투명) */
const NOSE_GLOW = 'rgb(255 77 77 / 0.45)'

const SPARK_COLORS = ['var(--color-gold-300)', 'var(--color-gold-400)', 'var(--color-cream)']

/** 그 자리에 남아 아래로 흩어지며 사라지는 작은 금빛 네모 하나 */
function spawnSparkle(layer: HTMLElement, x: number, y: number, scale: number) {
  if (typeof layer.animate !== 'function') return
  const el = document.createElement('span')
  const size = Math.max(2, Math.random() < 0.35 ? 2 * scale : scale)
  const ox = Math.round(x + (Math.random() - 0.5) * 6 * scale)
  const oy = Math.round(y + (Math.random() - 0.5) * 8 * scale)
  const fall = Math.round((5 + Math.random() * 6) * scale)
  el.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;background:${
    SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)]
  };`
  layer.appendChild(el)
  const anim = el.animate(
    [
      { transform: `translate(${ox}px, ${oy}px) scale(1)`, opacity: 1 },
      { transform: `translate(${ox - 2 * scale}px, ${oy + fall}px) scale(0.5)`, opacity: 0 },
    ],
    { duration: 700 + Math.random() * 350, easing: 'steps(5, end)', fill: 'forwards' },
  )
  anim.onfinish = () => el.remove()
}

interface SleighFlightProps {
  /** 픽셀 배율 */
  scale: number
  /** 비행 시간 (초) */
  duration: number
  /** 출발·도착 높이 (무대 높이 비율, 썰매 묶음 가운데 기준 → 배율이 달라도 같은 길로 난다) */
  from: number
  to: number
  /** 가운데쯤에서 더 솟는 정도 (무대 높이 비율) */
  arc: number
  /** 금빛 반짝이 꼬리 */
  sparkle: boolean
  onDone: () => void
}

/** 썰매 묶음 크기 (스프라이트 픽셀 단위): 썰매 32 + 간격 6 + 루돌프 24 */
const GROUP_W = 62
const GROUP_H = 24

/** 루돌프가 산타 썰매를 끌고 무대를 가로지른다. 부모(무대)는 position: relative. */
function SleighFlight({ scale, duration, from, to, arc, sparkle, onDone }: SleighFlightProps) {
  const groupRef = useRef<HTMLDivElement>(null)
  const trailRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef(onDone)

  useEffect(() => {
    doneRef.current = onDone
  }, [onDone])

  useEffect(() => {
    const group = groupRef.current
    const trail = trailRef.current
    const stage = trail?.parentElement
    if (!group || !trail || !stage) return
    const W = stage.clientWidth
    const H = stage.clientHeight
    const gw = GROUP_W * scale
    const gh = GROUP_H * scale
    let raf = 0
    let startAt = -1
    let lastSpark = 0

    const frame = (now: number) => {
      if (startAt < 0) startAt = now
      const p = Math.min(1, (now - startAt) / (duration * 1000))
      const x = Math.round(-gw - 16 + (W + gw + 32) * p)
      // 비스듬히 솟아오르는 호 + 한 칸씩 위아래로 출렁 (호는 무대 크기, 출렁임·반짝이는 배율에 비례)
      const bob = Math.round(Math.sin(p * Math.PI * 10)) * scale
      const y = Math.round(H * (from + (to - from) * p) - Math.sin(Math.PI * p) * H * arc - gh / 2) + bob
      group.style.transform = `translate3d(${x}px, ${y}px, 0)`
      if (sparkle && now - lastSpark > 35 && x > -gw / 2 && x < W) {
        lastSpark = now
        spawnSparkle(trail, x + scale * 3, y + gh * 0.62, scale)
        if (Math.random() < 0.4) spawnSparkle(trail, x + scale * 8, y + gh * 0.7, scale)
      }
      if (p < 1) raf = requestAnimationFrame(frame)
      else doneRef.current()
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [scale, duration, from, to, arc, sparkle])

  return (
    <>
      <div ref={trailRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />
      <div
        ref={groupRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 will-change-transform"
        style={{ width: GROUP_W * scale, height: GROUP_H * scale, transform: 'translate3d(-200vw, 0, 0)' }}
      >
        {/* 고삐 */}
        <div className="absolute bg-gold-600" style={{ left: 26 * scale, top: 11 * scale, width: 18 * scale, height: scale }} />
        <PixelSprite sprite={SPRITES.sleigh} scale={scale} className="absolute" style={{ left: 0, top: 4 * scale }} />
        <div className="absolute" style={{ left: 38 * scale, top: 0 }}>
          <PixelSprite sprite={SPRITES.rudolph} scale={scale} fps={6} />
          {NOSE && (
            <span className="absolute animate-blink" style={{ left: (NOSE.x - 1) * scale, top: (NOSE.y - 1) * scale }}>
              <span
                className="absolute"
                style={{ left: 0, top: scale, width: 3 * scale, height: scale, background: NOSE_GLOW }}
              />
              <span
                className="absolute"
                style={{ left: scale, top: 0, width: scale, height: scale, background: NOSE_GLOW }}
              />
              <span
                className="absolute"
                style={{ left: scale, top: 2 * scale, width: scale, height: scale, background: NOSE_GLOW }}
              />
            </span>
          )}
        </div>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* 시작 화면                                                           */
/* ------------------------------------------------------------------ */

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn', 'OS'])

export function IntroScreen({ onDone }: IntroScreenProps) {
  const reduce = useReducedMotion() ?? false
  const [rawPhase, setPhase] = useState<Phase>(reduce ? FINAL : 0)
  const [skipped, setSkipped] = useState(reduce)
  /** 움직임 줄이기면 언제나 마지막 장면 */
  const phase: Phase = reduce ? FINAL : rawPhase
  /** START를 눌러 메뉴로 넘어가는 중 (App의 전환 효과가 덮는 동안 화면은 잠깐 더 남아 있다) */
  const [started, setStarted] = useState(false)
  const [introFlown, setIntroFlown] = useState(false)
  /** 마지막 장면에서 가끔 멀리 지나가는 썰매 */
  const [idleRun, setIdleRun] = useState(0)
  const [idleFlying, setIdleFlying] = useState(false)

  const final = phase >= FINAL
  const instant = reduce || skipped

  const startRef = useRef<HTMLButtonElement>(null)
  const startedRef = useRef(false)
  const onDoneRef = useRef(onDone)

  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  // 타임라인 진행
  useEffect(() => {
    if (instant) return
    const timers = TIMELINE.map(([p, at]) => window.setTimeout(() => setPhase((cur) => (cur < p ? p : cur)), at))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [instant])

  const skip = useCallback(() => {
    setSkipped(true)
    setPhase(FINAL)
  }, [])

  /** 시작: 효과음 + onDone을 딱 한 번 (전환 효과는 App이 맡는다) */
  const start = useCallback(() => {
    if (startedRef.current) return
    startedRef.current = true
    setStarted(true)
    playSfx('start')
    onDoneRef.current()
  }, [])

  // 키보드: 연출 중엔 아무 키나 건너뛰기, 마지막 장면에선 Enter·Space로 시작
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || MODIFIER_KEYS.has(e.key)) return
      const activation = e.key === 'Enter' || e.key === ' '
      if (startedRef.current) {
        // 이미 시작함: 메뉴로 넘어가는 동안 누르거나 누르고 있는 키는 아무것도 하지 않는다
        if (activation) e.preventDefault()
        return
      }
      if (!final) {
        // 건너뛰자마자 START에 초점이 가므로, 같은 Enter가 START까지 눌러 버리지 않게 막는다.
        // (건너뛰기 버튼 위에서 누른 Enter는 그대로 두어 바로 시작)
        if (activation && !(e.target instanceof HTMLButtonElement)) e.preventDefault()
        skip()
        return
      }
      if (activation) {
        e.preventDefault()
        if (!e.repeat) start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [final, skip, start])

  // 마지막 장면이 되면 START 버튼에 초점
  useEffect(() => {
    if (final) startRef.current?.focus({ preventScroll: true })
  }, [final])

  // 마지막 장면에서 가끔 썰매가 달 앞을 지나간다
  useEffect(() => {
    if (!final || reduce || idleFlying || started) return
    const t = window.setTimeout(
      () => {
        setIdleRun((n) => n + 1)
        setIdleFlying(true)
      },
      idleRun === 0 ? 6000 : 13000,
    )
    return () => window.clearTimeout(t)
  }, [final, reduce, idleFlying, started, idleRun])

  const onStageClick = () => {
    if (final) start()
    else skip()
  }

  const onButtonStart = (e: MouseEvent) => {
    e.stopPropagation()
    start()
  }

  const vp = viewport()
  const introScale = sleighScale(vp)
  /** 마지막 장면의 썰매는 멀리 지나가므로 절반쯤 */
  const idleScale = Math.max(1, Math.round(introScale / 2))
  const sky = phase >= 1

  return (
    <div
      className="relative h-dvh min-h-[480px] w-full select-none overflow-hidden bg-night-900"
      onClick={onStageClick}
    >
      {/* 별 */}
      <div
        className={`absolute inset-0 ${tr(instant, 'transition-opacity duration-[1400ms]')} ${sky ? 'opacity-100' : 'opacity-0'}`}
      >
        <TwinkleStars count={70} />
      </div>

      {/* 달 */}
      <div
        aria-hidden="true"
        className={`absolute right-[9%] top-[8%] sm:right-[12%] ${tr(
          instant,
          'transition-[opacity,transform] delay-300 duration-[1100ms] ease-[steps(6,end)]',
        )} ${sky ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}
      >
        <PixelSprite sprite={SPRITES.moon} scale={5} className="h-auto w-16 sm:w-20 lg:w-24" />
      </div>

      {/* 썰매 */}
      {phase >= 2 && !instant && !introFlown && (
        <SleighFlight
          key="intro"
          scale={introScale}
          duration={vp.w < 640 ? 3 : 3.4}
          from={0.34}
          to={0.14}
          arc={0.12}
          sparkle
          onDone={() => setIntroFlown(true)}
        />
      )}
      {idleFlying && !reduce && (
        <SleighFlight
          key={`idle-${idleRun}`}
          scale={idleScale}
          duration={vp.w < 640 ? 5.5 : 7}
          from={0.2}
          to={0.16}
          arc={0.05}
          sparkle
          onDone={() => setIdleFlying(false)}
        />
      )}

      {/* 눈 */}
      <div className={`absolute inset-0 ${tr(instant, 'transition-opacity delay-700 duration-1000')} ${sky ? 'opacity-100' : 'opacity-0'}`}>
        <PixelSnow count={46} />
      </div>

      {/* 마을 */}
      <TownSkyline
        className={`${tr(instant, 'transition-transform delay-200 duration-[900ms] ease-[steps(6,end)]')} ${
          sky ? 'translate-y-0' : 'translate-y-full'
        }`}
      />

      {/* 제목 · PRESS START */}
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-4 pb-[16vh] text-center">
        <p
          className={`pl-[0.45em] font-pixel pixel-crisp text-[11px] tracking-[0.45em] text-mist-300 sm:text-sm ${tr(
            instant,
            'transition-opacity duration-500 ease-[steps(4,end)]',
          )} ${phase >= 3 ? 'opacity-100' : 'opacity-0'}`}
        >
          MUSIC INTRO QUIZ
        </p>
        <div className="mt-3 sm:mt-5">
          <TitleLetters reveal={revealAt(phase, 3, instant)} />
        </div>
        <div className={`mt-6 flex items-center gap-3 sm:mt-8 sm:gap-4 ${phase >= 4 ? '' : 'invisible'}`}>
          <PixelSprite sprite={SPRITES.star} scale={1} />
          <Typewriter
            text="CHRISTMAS EDITION"
            reveal={revealAt(phase, 4, instant)}
            className="pl-[0.35em] font-pixel pixel-crisp text-sm tracking-[0.35em] text-gold-400 sm:text-lg"
          />
          <PixelSprite sprite={SPRITES.star} scale={1} />
        </div>

        <div
          className={`mt-10 flex flex-col items-center gap-2 sm:mt-14 ${tr(
            instant,
            'transition-opacity duration-500 ease-[steps(4,end)]',
          )} ${final ? 'opacity-100' : 'invisible opacity-0'}`}
        >
          <button
            ref={startRef}
            type="button"
            onClick={onButtonStart}
            className="min-h-14 px-6 py-3 font-pixel pixel-crisp text-2xl text-cream hover:text-gold-300 sm:text-3xl"
          >
            <span className="inline-block animate-blink">PRESS START</span>
            <span className="sr-only-text"> (메뉴로 가기)</span>
          </button>
          <p className="font-pixel pixel-crisp text-xs text-mist-300 sm:text-sm">Enter · Space · 클릭</p>
        </div>
      </div>

      {/* 건너뛰기 (마우스 사용자용) */}
      {!final && !started && (
        <button
          type="button"
          onClick={onButtonStart}
          className="absolute right-3 top-3 z-30 min-h-11 px-3 font-pixel pixel-crisp text-sm text-mist-300 hover:text-cream sm:right-5 sm:top-5"
        >
          건너뛰기 <span aria-hidden="true">&gt;&gt;</span>
        </button>
      )}

      {/* 화면이 켜지는 순간 */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 bg-night-950 ${tr(
          instant,
          'transition-opacity duration-500 ease-[steps(4,end)]',
        )} ${sky ? 'opacity-0' : 'opacity-100'}`}
      />
    </div>
  )
}
