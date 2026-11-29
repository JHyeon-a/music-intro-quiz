import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from 'motion/react'
import { FX_COLORS, clamp, fitCanvasToViewport, seeded } from './shared'

export interface PixelWipeProps {
  /** true가 되면 블록이 화면을 덮고 → onCovered → 다시 걷힌다 → onDone */
  playing: boolean
  onCovered?: () => void
  onDone?: () => void
}

/* 블록 전환 시간(ms): 덮기 → 잠깐 유지(뒤에서 화면 바꾸기) → 걷기. 앞머리 블록은 EDGE 동안 계단식으로 커지거나 작아진다. */
const COVER = 450
const HOLD = 120
const UNCOVER = 450
const EDGE = 80
/* 움직임 줄이기: 짧은 페이드 */
const FADE_IN = 160
const FADE_HOLD = 80
const FADE_OUT = 160

interface Layout {
  w: number
  h: number
  dpr: number
  cols: number
  rows: number
  /** 블록 경계 (기기 px) */
  xs: Int32Array
  ys: Int32Array
  /** 블록마다 0~1 차례 (대각선 + 약간의 흩어짐) */
  order: Float32Array
  /** 앞머리에서 골드로 빛나는 블록 */
  gold: Uint8Array
}

interface Run {
  start: number
  covered: boolean
  done: boolean
  reduce: boolean
  seed: number
  layout: Layout | null
}

function makeLayout(w: number, h: number, dpr: number, seed: number): Layout {
  const cols = clamp(Math.round(w / 64), 8, 30)
  const cell = Math.ceil(w / cols)
  const rows = Math.max(1, Math.ceil(h / cell))
  const xs = new Int32Array(cols + 1)
  const ys = new Int32Array(rows + 1)
  for (let c = 0; c <= cols; c++) xs[c] = Math.round(c * cell * dpr)
  for (let r = 0; r <= rows; r++) ys[r] = Math.round(r * cell * dpr)
  const rnd = seeded(seed)
  const order = new Float32Array(cols * rows)
  const gold = new Uint8Array(cols * rows)
  const span = Math.max(1, cols + rows - 2)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      order[i] = ((c + r) / span) * 0.82 + rnd() * 0.18
      gold[i] = rnd() < 0.08 ? 1 : 0
    }
  }
  return { w, h, dpr, cols, rows, xs, ys, order, gold }
}

/** 한 블록 그리기. inset(0~0.5)만큼 가장자리를 비워 작은 네모로 그린다 → 계단식으로 커지는 픽셀 느낌 */
function block(ctx: CanvasRenderingContext2D, L: Layout, c: number, r: number, color: string, inset: number) {
  const x0 = L.xs[c]
  const y0 = L.ys[r]
  const bw = L.xs[c + 1] - x0
  const bh = L.ys[r + 1] - y0
  const m = Math.round(Math.min(bw, bh) * inset)
  ctx.fillStyle = color
  ctx.fillRect(x0 + m, y0 + m, bw - m * 2, bh - m * 2)
}

/** 나타나는 중인 블록의 여백: 3단계(작게 → 중간 → 가득) */
const GROW = [0.32, 0.16, 0] as const

function drawBlocks(ctx: CanvasRenderingContext2D, L: Layout, t: number) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  if (t >= COVER && t < COVER + HOLD) {
    ctx.fillStyle = FX_COLORS.night950
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    return
  }
  const covering = t < COVER
  const u = covering ? t : t - COVER - HOLD
  const span = (covering ? COVER : UNCOVER) - EDGE
  for (let r = 0; r < L.rows; r++) {
    for (let c = 0; c < L.cols; c++) {
      const i = r * L.cols + c
      const age = u - L.order[i] * span
      if (age >= EDGE) {
        // 덮을 때는 다 덮인 블록, 걷을 때는 이미 사라진 블록
        if (covering) block(ctx, L, c, r, FX_COLORS.night950, 0)
        continue
      }
      if (age < 0) {
        if (!covering) block(ctx, L, c, r, FX_COLORS.night950, 0)
        continue
      }
      // 앞머리: 계단식으로 커지거나(덮기) 작아진다(걷기). 몇 개는 골드로 반짝.
      const stage = Math.min(GROW.length - 1, Math.floor((age / EDGE) * GROW.length))
      const inset = covering ? GROW[stage] : GROW[GROW.length - 1 - stage]
      block(ctx, L, c, r, L.gold[i] ? FX_COLORS.gold400 : FX_COLORS.night950, inset)
    }
  }
}

function drawFade(ctx: CanvasRenderingContext2D, t: number) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  const a =
    t < FADE_IN ? t / FADE_IN : t < FADE_IN + FADE_HOLD ? 1 : 1 - (t - FADE_IN - FADE_HOLD) / FADE_OUT
  if (a <= 0) return
  ctx.globalAlpha = Math.min(1, a)
  ctx.fillStyle = FX_COLORS.night950
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.globalAlpha = 1
}

/**
 * 픽셀 블록 화면 전환 (화면 전체, z-90). playing이 false→true로 바뀔 때마다 한 번씩:
 * 덮기(~450ms) → onCovered → 걷기(~450ms) → onDone. 콜백은 그 한 번에 정확히 한 번 불린다
 * (StrictMode 이중 실행에도). 도중에 playing이 false가 돼도 끝까지 걷고 onDone을 부른다.
 * 전환 동안 클릭을 막는다. 화면이 바뀌어도 사라지지 않는 곳(상위 컴포넌트)에 둘 것.
 * 움직임 줄이기면 짧은 페이드로 같은 순서의 콜백을 부른다.
 */
export function PixelWipe({ playing, onCovered, onDone }: PixelWipeProps) {
  const reduce = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const latest = useRef({ onCovered, onDone, reduce })
  const seenPlaying = useRef(false)
  const runRef = useRef<Run | null>(null)

  // 최신 콜백을 기억 (아래 효과보다 먼저 선언 → 같은 커밋에서 먼저 실행)
  useEffect(() => {
    latest.current = { onCovered, onDone, reduce }
  })

  useEffect(() => {
    // false→true 가장자리에서만 새로 시작. StrictMode의 두 번째 실행은 같은 run을 이어간다.
    const was = seenPlaying.current
    seenPlaying.current = playing
    if (playing && !was) {
      runRef.current = {
        start: performance.now(),
        covered: false,
        done: false,
        reduce: !!latest.current.reduce,
        seed: Math.floor(Math.random() * 0x7fffffff),
        layout: null,
      }
    }
    const run = runRef.current
    if (!run || run.done) return

    const coverAt = run.reduce ? FADE_IN : COVER
    const total = run.reduce ? FADE_IN + FADE_HOLD + FADE_OUT : COVER + HOLD + UNCOVER
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d') ?? null
    let cancelled = false
    let raf = 0

    const fire = (cb: (() => void) | undefined) => {
      try {
        cb?.()
      } catch (err) {
        // 콜백 오류가 전환을 멈추지 않게 (덮인 채로 남지 않도록)
        window.reportError?.(err)
      }
    }
    const hide = () => {
      if (!canvas) return
      // 버퍼를 1px로 줄여 지우고 메모리도 돌려준다
      canvas.width = 1
      canvas.height = 1
      canvas.style.visibility = ''
      canvas.style.pointerEvents = ''
    }
    const advance = (now: number) => {
      if (cancelled) return
      const t = now - run.start
      if (!run.covered && t >= coverAt) {
        run.covered = true
        fire(latest.current.onCovered)
      }
      if (!run.done && t >= total) {
        run.done = true
        hide()
        fire(latest.current.onDone)
      }
    }

    if (canvas && ctx) {
      canvas.style.visibility = 'visible'
      canvas.style.pointerEvents = 'auto'
      const tick = (now: number) => {
        raf = 0
        if (cancelled || run.done) return
        const t = Math.max(0, now - run.start)
        if (run.reduce) {
          fitCanvasToViewport(canvas)
          drawFade(ctx, t)
        } else {
          const { w, h, dpr } = fitCanvasToViewport(canvas)
          const L = run.layout
          if (!L || L.w !== w || L.h !== h || L.dpr !== dpr) run.layout = makeLayout(w, h, dpr, run.seed)
          if (run.layout) drawBlocks(ctx, run.layout, t)
        }
        advance(now)
        if (!run.done && !cancelled) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }

    // 탭이 가려져 requestAnimationFrame이 멈춰도 콜백은 반드시 오게 하는 안전장치
    const now0 = performance.now()
    const timers = [
      window.setTimeout(() => advance(performance.now()), Math.max(0, run.start + coverAt - now0) + 60),
      window.setTimeout(() => advance(performance.now()), Math.max(0, run.start + total - now0) + 60),
    ]

    return () => {
      cancelled = true
      if (raf) cancelAnimationFrame(raf)
      timers.forEach((id) => window.clearTimeout(id))
    }
  }, [playing])

  if (typeof document === 'undefined') return null
  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none invisible fixed inset-0 z-[90] h-full w-full"
    />,
    document.body,
  )
}
