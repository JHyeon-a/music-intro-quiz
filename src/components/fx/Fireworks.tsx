import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from 'motion/react'
import { FX_COLORS, fitCanvasToViewport } from './shared'

export interface FireworksProps {
  /** true인 동안 계속 터진다. false가 되면 새로 쏘지 않고 남은 불꽃이 사라지면 멈춘다. */
  active: boolean
  /**
   * true(기본): body로 옮긴 화면 전체 고정 캔버스(z-60).
   * false: 그 자리에 `absolute inset-0`으로 그려 위치가 있는 부모 크기에 맞춘다
   * → 덮개(오버레이)의 어두운 배경과 내용 사이에 끼워 넣을 수 있다.
   */
  portal?: boolean
  className?: string
}

/** 불꽃 한 칸 = CSS 4px (뭉툭한 픽셀 느낌) */
const CELL = 4
const MAX_SPARKS = 1400
const SHELL_COLORS = [FX_COLORS.gold400, FX_COLORS.berry300, FX_COLORS.pine300, FX_COLORS.gold300, FX_COLORS.cream]

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  twinkle: boolean
  /** 직전 위치들 [x0, y0, x1, y1] (꼬리) */
  tx: number[]
  ty: number[]
}

interface Rocket {
  x: number
  y: number
  vx: number
  vy: number
  targetY: number
  gravity: number
  color: string
  tx: number[]
  ty: number[]
}

interface Flash {
  x: number
  y: number
  life: number
}

interface Sim {
  rockets: Rocket[]
  sparks: Spark[]
  flashes: Flash[]
  nextLaunch: number
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]

function launch(sim: Sim, gw: number, gh: number) {
  const targetY = gh * rand(0.13, 0.4)
  const gravity = gh * 0.9
  const dist = gh + 2 - targetY
  sim.rockets.push({
    x: gw * rand(0.12, 0.88),
    y: gh + 2,
    vx: gw * rand(-0.025, 0.025),
    vy: -Math.sqrt(2 * gravity * dist),
    targetY,
    gravity,
    color: pick(SHELL_COLORS),
    tx: [],
    ty: [],
  })
}

function explode(sim: Sim, r: Rocket, gw: number, gh: number) {
  const radius = Math.min(gw, gh) * rand(0.16, 0.23)
  const drag = 2.2
  const v0 = radius * drag
  const kind = Math.random()
  const n = Math.round(rand(54, 78))
  const accent = r.color === FX_COLORS.cream ? FX_COLORS.gold300 : FX_COLORS.cream
  sim.flashes.push({ x: r.x, y: r.y, life: 0.14 })
  for (let i = 0; i < n && sim.sparks.length < MAX_SPARKS; i++) {
    const angle = (i / n) * Math.PI * 2 + rand(-0.06, 0.06)
    let speed: number
    let color = r.color
    if (kind < 0.45) {
      // 둥근 꽃 (가장자리에 모임)
      speed = v0 * rand(0.86, 1)
      if (Math.random() < 0.18) color = accent
    } else if (kind < 0.75) {
      // 국화 (속이 꽉 참, 반짝임)
      speed = v0 * Math.sqrt(Math.random())
      if (Math.random() < 0.25) color = accent
    } else {
      // 이중 고리: 바깥은 본색, 안쪽은 크림
      const inner = i % 2 === 1
      speed = v0 * (inner ? rand(0.5, 0.56) : rand(0.95, 1))
      if (inner) color = accent
    }
    const max = rand(1.0, 1.6)
    sim.sparks.push({
      x: r.x,
      y: r.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: max,
      max,
      color,
      twinkle: kind >= 0.45 && kind < 0.75 ? true : Math.random() < 0.3,
      tx: [],
      ty: [],
    })
  }
}

function step(sim: Sim, dt: number, gw: number, gh: number) {
  const dragF = Math.exp(-2.2 * dt)
  const g = gh * 0.055
  for (let i = sim.rockets.length - 1; i >= 0; i--) {
    const r = sim.rockets[i]
    r.tx.unshift(r.x)
    r.ty.unshift(r.y)
    if (r.tx.length > 5) {
      r.tx.pop()
      r.ty.pop()
    }
    r.vy += r.gravity * dt
    r.x += r.vx * dt
    r.y += r.vy * dt
    if (r.vy >= 0 || r.y <= r.targetY) {
      explode(sim, r, gw, gh)
      sim.rockets.splice(i, 1)
    }
  }
  for (let i = sim.sparks.length - 1; i >= 0; i--) {
    const s = sim.sparks[i]
    s.tx.unshift(s.x)
    s.ty.unshift(s.y)
    if (s.tx.length > 3) {
      s.tx.pop()
      s.ty.pop()
    }
    s.vx *= dragF
    s.vy = s.vy * dragF + g * dt
    s.x += s.vx * dt
    s.y += s.vy * dt
    s.life -= dt
    if (s.life <= 0 || s.y > gh + 4) sim.sparks.splice(i, 1)
  }
  for (let i = sim.flashes.length - 1; i >= 0; i--) {
    sim.flashes[i].life -= dt
    if (sim.flashes[i].life <= 0) sim.flashes.splice(i, 1)
  }
}

function draw(ctx: CanvasRenderingContext2D, sim: Sim, cell: number) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  const dot = (x: number, y: number, color: string, alpha: number) => {
    if (alpha <= 0) return
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.fillRect(Math.floor(x) * cell, Math.floor(y) * cell, cell, cell)
  }
  for (const r of sim.rockets) {
    // 꼬리: 칸 사이를 메워 끊기지 않게
    let px = r.x
    let py = r.y
    for (let k = 0; k < r.tx.length; k++) {
      const nx = r.tx[k]
      const ny = r.ty[k]
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(nx - px), Math.abs(ny - py))))
      const a = 0.6 * (1 - k / r.tx.length)
      for (let j = 1; j <= steps; j++) dot(px + ((nx - px) * j) / steps, py + ((ny - py) * j) / steps, FX_COLORS.gold600, a)
      px = nx
      py = ny
    }
    dot(r.x, r.y, FX_COLORS.gold300, 1)
  }
  for (const s of sim.sparks) {
    const t = s.life / s.max
    // 투명도는 4단계로만 (레트로 페이드)
    const a = Math.ceil(t * 4) / 4
    if (s.twinkle && t < 0.5 && Math.random() < 0.45) continue
    const young = t > 0.93
    const color = young ? FX_COLORS.cream : s.color
    if (s.tx.length > 1) dot(s.tx[1], s.ty[1], color, a * 0.25)
    if (s.tx.length > 0) dot(s.tx[0], s.ty[0], color, a * 0.5)
    dot(s.x, s.y, color, a)
  }
  for (const f of sim.flashes) {
    const a = f.life > 0.07 ? 0.9 : 0.45
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) dot(f.x + dx, f.y + dy, FX_COLORS.cream, a)
  }
  ctx.globalAlpha = 1
}

/** 움직임 줄이기: 정지된 작은 반짝임 몇 개만 그린다. */
function drawStatic(ctx: CanvasRenderingContext2D, cell: number) {
  const gw = ctx.canvas.width / cell
  const gh = ctx.canvas.height / cell
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  const spots: Array<[number, number, string]> = [
    [0.1, 0.22, FX_COLORS.gold400],
    [0.9, 0.15, FX_COLORS.cream],
    [0.85, 0.6, FX_COLORS.berry300],
  ]
  const R = Math.max(4, Math.round(Math.min(gw, gh) * 0.03))
  for (const [fx, fy, color] of spots) {
    const cx = Math.round(gw * fx)
    const cy = Math.round(gh * fy)
    ctx.fillStyle = color
    ctx.globalAlpha = 0.75
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2
      ctx.fillRect(Math.round(cx + Math.cos(ang) * R) * cell, Math.round(cy + Math.sin(ang) * R) * cell, cell, cell)
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = FX_COLORS.cream
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.fillRect((cx + dx) * cell, (cy + dy) * cell, cell, cell)
    }
  }
  ctx.globalAlpha = 1
}

/**
 * 픽셀 불꽃놀이 (캔버스, 클릭 통과). 우승 화면에서 쓴다. 움직임 줄이기면 정지 반짝임.
 * 기본은 화면 전체 덮개(z-60), portal={false}면 부모(relative·absolute·fixed) 안을 채운다.
 */
export function Fireworks({ active, portal = true, className = '' }: FireworksProps) {
  const reduce = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simRef = useRef<Sim>({ rockets: [], sparks: [], flashes: [], nextLaunch: 0 })

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const sim = simRef.current
    let cell = CELL
    let gw = 1
    let gh = 1
    const measure = () => {
      const { dpr } = fitCanvasToViewport(canvas)
      cell = Math.max(1, Math.round(CELL * dpr))
      gw = canvas.width / cell
      gh = canvas.height / cell
    }
    /** 크기 변화 감시: 창 크기 + (제자리 모드면) 부모를 따라 바뀌는 캔버스 자체의 크기 */
    const watchSize = (onResize: () => void) => {
      window.addEventListener('resize', onResize)
      const ro = !portal && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null
      ro?.observe(canvas)
      return () => {
        window.removeEventListener('resize', onResize)
        ro?.disconnect()
      }
    }

    if (reduce) {
      sim.rockets.length = 0
      sim.sparks.length = 0
      sim.flashes.length = 0
      const paint = () => {
        if (active) {
          measure()
          drawStatic(ctx, cell)
        } else {
          canvas.width = 1
          canvas.height = 1
        }
      }
      paint()
      return watchSize(paint)
    }

    // 쉬는 동안엔 버퍼를 1px로 줄여 메모리를 돌려준다 (크기를 바꾸면 내용도 지워진다)
    const release = () => {
      canvas.width = 1
      canvas.height = 1
    }

    const busy = () => active || sim.rockets.length > 0 || sim.sparks.length > 0 || sim.flashes.length > 0
    if (!busy()) {
      release()
      return
    }

    measure()
    let unwatch: (() => void) | null = watchSize(measure)
    const stopWatching = () => {
      unwatch?.()
      unwatch = null
    }
    if (active) sim.nextLaunch = Math.min(sim.nextLaunch, 0.05)

    let raf = 0
    let last = 0
    let pairPending = false
    const frame = (now: number) => {
      raf = 0
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
      last = now
      if (active) {
        sim.nextLaunch -= dt
        if (sim.nextLaunch <= 0) {
          launch(sim, gw, gh)
          // 가끔 두 발을 연달아
          if (!pairPending && Math.random() < 0.28) {
            pairPending = true
            sim.nextLaunch = rand(0.12, 0.22)
          } else {
            pairPending = false
            sim.nextLaunch = rand(0.55, 1.05)
          }
        }
      }
      step(sim, dt, gw, gh)
      draw(ctx, sim, cell)
      if (busy()) {
        raf = requestAnimationFrame(frame)
      } else {
        stopWatching()
        release()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      stopWatching()
    }
  }, [active, reduce, portal])

  const canvas = (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none ${portal ? 'fixed z-[60]' : 'absolute'} inset-0 h-full w-full ${className}`}
    />
  )
  // 제자리 모드: 부모의 쌓임 순서를 따른다 (부모 배경 위, 뒤에 오는 내용 아래)
  if (!portal) return canvas
  // 화면 전체를 덮어야 하므로 transform이 걸린 조상과 상관없게 body로 옮긴다
  if (typeof document === 'undefined') return null
  return createPortal(canvas, document.body)
}
