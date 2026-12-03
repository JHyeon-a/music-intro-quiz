import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { PixelSnow } from '../../../components/fx'
import { seeded } from '../../../components/fx/shared'
import { PixelSprite, PX, type Sprite } from '../../../components/pixel'
import { DRAW_MIX_MS, DRAW_PICK_MS } from './draw'
import { pixelSteps } from './pixelEase'
import { SkipIcon } from './pixelIcons'
import type { DrawView } from './useQuestionView'

/*
 * 공 뽑기 연출: 유리 추첨기 안에서 번호 공이 바람에 섞이다가, 뽑힌 공이 관을 타고 올라와
 * 오른쪽으로 날아가 크게 보인다. 영상 상자(16:9, @container) 안을 덮으므로 크기는 모두 cqw(상자 너비의 %).
 * 공은 간단한 물리(중력·바람·벽과 공끼리 튕기기)로 움직이고, 위치는 픽셀 칸에 맞춰 끊어서 그린다.
 * 시간은 이 컴포넌트가 처음 그려진 때부터 잰다 (연출을 끝내는 건 진행하는 창의 QuestionControls).
 */

/* ---------------- 배치 (cqw, 상자 높이는 56.25cqw) ---------------- */

/** 추첨기 유리공 지름과 중심 */
const GLOBE_D = 30
const GLOBE_X = 33
const GLOBE_Y = 29
/** 뽑힌 공이 날아가 멈추는 자리(중심)와 그때 지름 */
const TARGET_X = 74
const TARGET_Y = 23
const BIG_D = 17

/* ---------------- 물리 (유리공 지름 = 1, 중심이 원점, 아래가 +y) ---------------- */

/** 유리 두께 (공이 이 안쪽에서만 움직인다) */
const WALL = 0.05
/** 관: 유리공 꼭대기에서 위로 이만큼 */
const TUBE_LEN = 0.2
const GRAVITY = 3.2
/** 섞는 동안 한 스텝에 공 하나가 바람을 맞을 확률, 바람 세기 */
const GUST_P = 0.06
const GUST_UP = 2.4
const GUST_SIDE = 2.6
const WALL_BOUNCE = 0.8
const BALL_BOUNCE = 0.9
const MAX_SPEED = 4
const STEP = 1 / 120
/** 그릴 때 위치를 맞추는 픽셀 칸 (유리공 그림 한 칸) */
const SNAP = 1 / 48

const MIX = DRAW_MIX_MS / 1000
const PICK = DRAW_PICK_MS / 1000

/** 공 지름 (유리공 지름 대비): 공이 적으면 크게, 많으면 작게 */
function ballSize(n: number): number {
  return Math.min(0.22, Math.max(0.13, 0.42 / Math.sqrt(n)))
}

/* ---------------- 그림 ---------------- */

const GLOBE_PX = 48

/** 유리공 그림을 계산으로 만든다. back: 테두리·유리·그늘, front: 공 위에 겹치는 반사광만 */
function makeGlobe(front: boolean): Sprite {
  const c = GLOBE_PX / 2
  const rows: string[] = []
  for (let y = 0; y < GLOBE_PX; y++) {
    let row = ''
    for (let x = 0; x < GLOBE_PX; x++) {
      const dx = x + 0.5 - c
      const dy = y + 0.5 - c
      const d = Math.hypot(dx, dy)
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI
      let ch = '.'
      if (d <= c) {
        if (front) {
          if (d > c - 6.4 && d <= c - 4.6 && deg > -168 && deg < -112) ch = 'w'
          else if (d > c - 9.4 && d <= c - 7.8 && deg > -150 && deg < -136) ch = 'w'
        } else if (d > c - 1.5) ch = 'K'
        else if (d > c - 3) ch = 'G'
        else if (d > c - 6 && deg > 20 && deg < 85) ch = 's'
        else ch = 'i'
      }
      row += ch
    }
    rows.push(row)
  }
  return {
    w: GLOBE_PX,
    h: GLOBE_PX,
    palette: {
      K: PX.outline,
      G: 'rgba(163, 171, 194, 0.55)',
      i: 'rgba(27, 36, 64, 0.6)',
      s: 'rgba(8, 11, 22, 0.35)',
      w: 'rgba(245, 237, 220, 0.7)',
    },
    frames: [rows],
  }
}

const GLOBE_BACK = makeGlobe(false)
const GLOBE_FRONT = makeGlobe(true)

/** 받침대 24×12 — 금색 테, 버건디 몸통 */
const STAND: Sprite = {
  w: 24,
  h: 12,
  palette: { K: PX.outline, Y: PX.goldLight, G: PX.gold, g: PX.goldDark, B: PX.berry, H: PX.berryLight, b: PX.berryDark },
  frames: [
    [
      '....KKKKKKKKKKKKKKKK....',
      '....KYYYYYYYYYYYYYYK....',
      '....KGGGGGGGGGGGGGgK....',
      '.....KKKKKKKKKKKKKK.....',
      '.....KBHBBBBBBBBBbK.....',
      '....KBHBBBBBBBBBBbbK....',
      '....KBBBBBBBBBBBBbbK....',
      '...KBBBBBBBBBBBBBbbbK...',
      '...KYYYYYYYYYYYYYYYYK...',
      '..KGGGGGGGGGGGGGGGGGgK..',
      '..KggggggggggggggggggK..',
      '..KKKKKKKKKKKKKKKKKKKK..',
    ],
  ],
}

/** 번호 공 14×14 — B 몸통, b 그늘, H 반짝임, W 번호 자리 */
const BALL: Sprite = {
  w: 14,
  h: 14,
  palette: { K: PX.outline, W: PX.cream },
  frames: [
    [
      '....KKKKKK....',
      '..KKBBBBBBKK..',
      '.KBHHBBBBBBbK.',
      '.KHHBWWWWBBbK.',
      'KBHBWWWWWWBbbK',
      'KBBWWWWWWWWBbK',
      'KBBWWWWWWWWBbK',
      'KBBWWWWWWWWbbK',
      'KBBWWWWWWWWbbK',
      'KBBBWWWWWWbbbK',
      '.KBBBWWWWbbbK.',
      '.KbBBBBBbbbbK.',
      '..KKbbbbbbKK..',
      '....KKKKKK....',
    ],
  ],
}

/** 공 색: 빨강 · 초록 · 금 · 은 (트리 장식볼처럼). 번호마다 돌려 쓴다. */
const BALL_COLORS: Record<string, string>[] = [
  { B: PX.santaRed, b: PX.berry, H: PX.pink },
  { B: PX.pineLight, b: PX.pine, H: PX.cream },
  { B: PX.gold, b: PX.goldDark, H: PX.goldLight },
  { B: PX.night300, b: PX.night400, H: PX.mist },
]

const SPARKLE: Sprite = {
  w: 5,
  h: 5,
  palette: { X: PX.goldLight },
  frames: [['..X..', '..X..', 'XXXXX', '..X..', '..X..']],
}

/** 뽑힌 공 둘레의 반짝이 (TARGET 기준 cqw) */
const SPARKLES = [
  { x: -12, y: -7, d: 0 },
  { x: 11.5, y: -9, d: 0.25 },
  { x: -13, y: 5, d: 0.5 },
  { x: 12.5, y: 4, d: 0.15 },
  { x: -6, y: -12, d: 0.4 },
  { x: 7, y: 11, d: 0.6 },
]

/* ---------------- 움직임 계산 ---------------- */

interface Body {
  x: number
  y: number
  vx: number
  vy: number
}

/** 처음엔 유리공 아래쪽에 겹치지 않게 쌓아 둔다 */
function initialPile(n: number, r: number, inner: number, rnd: () => number): Body[] {
  const out: Body[] = []
  for (let i = 0; i < n; i++) {
    let best = { x: 0, y: inner * 0.6 }
    for (let tries = 0; tries < 60; tries++) {
      const x = (rnd() * 2 - 1) * inner
      const y = inner * (0.05 + rnd() * 0.9)
      if (Math.hypot(x, y) > inner) continue
      best = { x, y }
      if (out.every((b) => Math.hypot(b.x - x, b.y - y) >= 2 * r)) break
    }
    out.push({ ...best, vx: 0, vy: 0 })
  }
  return out
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 2
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

/**
 * 뽑힌 공의 길: 섞이던 자리 → 관 입구 → 관을 타고 위로 → 곡선을 그리며 오른쪽 자리로 (커지면서).
 * u: 0~1 (PICK 동안), 돌려주는 x·y는 유리공 좌표, s는 크기 배율.
 */
function flight(from: { x: number; y: number }, u: number, r: number, bigScale: number) {
  const entry = { x: 0, y: -0.5 + WALL + r }
  const exit = { x: 0, y: -0.5 - TUBE_LEN - r * 0.6 }
  const target = { x: (TARGET_X - GLOBE_X) / GLOBE_D, y: (TARGET_Y - GLOBE_Y) / GLOBE_D }
  if (u < 0.3) {
    const t = easeInOut(u / 0.3)
    return { x: lerp(from.x, entry.x, t), y: lerp(from.y, entry.y, t), s: 1 }
  }
  if (u < 0.5) {
    const t = (u - 0.3) / 0.2
    return { x: 0, y: lerp(entry.y, exit.y, t), s: 1 }
  }
  const t = easeOut((u - 0.5) / 0.5)
  // 2차 베지어 (위로 살짝 솟았다가 내려앉는 곡선)
  const cx = 0.55
  const cy = exit.y - 0.08
  const x = (1 - t) ** 2 * exit.x + 2 * (1 - t) * t * cx + t * t * target.x
  const y = (1 - t) ** 2 * exit.y + 2 * (1 - t) * t * cy + t * t * target.y
  return { x, y, s: lerp(1, bigScale, t) }
}

/* ---------------- 컴포넌트 ---------------- */

export interface LotteryDrawProps {
  draw: DrawView
  /** 문제 번호: 공이 처음 놓이는 자리·바람을 정한다 */
  seed: number
  /** 게임 화면(TV): 눈을 조금 더 */
  audience: boolean
  /** 한 화면 모드: 누르면 건너뛴다 (TV 창은 보여 주기만 해서 없음) */
  onSkip?: () => void
  /** 뒷배경 클래스 (기본 밤하늘 남색, 마켓 무대는 매대 뒷벽 판자) */
  backdropClass?: string
}

type Phase = 'mix' | 'pick' | 'hold'

export function LotteryDraw({ draw, seed, audience, onSkip, backdropClass = 'bg-night-800' }: LotteryDrawProps) {
  const reduce = useReducedMotion() ?? false
  const n = draw.balls.length
  const picked = draw.picked
  const size = ballSize(n)
  const bigScale = BIG_D / (size * GLOBE_D)
  const ballRefs = useRef<(HTMLDivElement | null)[]>([])
  const [phase, setPhase] = useState<Phase>(reduce ? 'hold' : 'mix')
  const number = draw.balls[picked]

  // 첫 그림 전에 공을 제자리에 놓는다 (그 뒤로는 매 프레임 직접 옮긴다)
  useLayoutEffect(() => {
    const r = size / 2
    const inner = 0.5 - WALL - r
    const rnd = seeded((seed * 7919 + n * 104729) >>> 0)
    const bodies = initialPile(n, r, inner, rnd)
    let pickFrom: { x: number; y: number } | null = null

    const place = (i: number, x: number, y: number, s: number, front: boolean) => {
      const el = ballRefs.current[i]
      if (!el) return
      const sx = Math.round(x / SNAP) * SNAP
      const sy = Math.round(y / SNAP) * SNAP
      // translate의 %는 공 자신의 크기 기준이라 유리공 좌표 / 공 지름으로 바로 옮길 수 있다
      el.style.transform = `translate(${(((0.5 + sx - r) / size) * 100).toFixed(2)}%, ${(((0.5 + sy - r) / size) * 100).toFixed(2)}%) scale(${s.toFixed(3)})`
      el.style.zIndex = front ? '30' : '10'
    }

    const drawAll = (t: number) => {
      for (let i = 0; i < n; i++) {
        if (i === picked && t >= MIX) {
          const from = pickFrom ?? bodies[i]
          const u = clamp01((t - MIX) / PICK)
          const p = flight(from, u, r, bigScale)
          // 다 나온 뒤에는 한 칸씩 통통
          const bob = u >= 1 && !reduce && Math.floor((t - MIX - PICK) * 3.2) % 2 === 1 ? -0.02 : 0
          place(i, p.x, p.y + bob, p.s, u >= 0.3)
        } else {
          place(i, bodies[i].x, bodies[i].y, 1, false)
        }
      }
    }

    if (reduce) {
      // 움직임 줄이기: 공은 쌓인 채로, 뽑힌 공만 바로 오른쪽에 크게
      pickFrom = { x: bodies[picked].x, y: bodies[picked].y }
      drawAll(MIX + PICK)
      return
    }

    const simulate = (t: number) => {
      const mixing = t < MIX
      const damp = mixing ? 0.999 : 0.985
      for (let i = 0; i < n; i++) {
        if (i === picked && !mixing) continue
        const b = bodies[i]
        b.vy += GRAVITY * STEP
        if (mixing && rnd() < GUST_P) {
          // 아래에서 부는 바람: 아래쪽 공일수록 세게 올려 친다
          const lift = 0.6 + Math.max(0, b.y + 0.5) * 1.2
          b.vx += (rnd() - 0.5) * GUST_SIDE
          b.vy -= GUST_UP * lift * (0.5 + rnd() * 0.7)
        }
        b.vx *= damp
        b.vy *= damp
        const speed = Math.hypot(b.vx, b.vy)
        if (speed > MAX_SPEED) {
          b.vx *= MAX_SPEED / speed
          b.vy *= MAX_SPEED / speed
        }
        b.x += b.vx * STEP
        b.y += b.vy * STEP
        const d = Math.hypot(b.x, b.y)
        if (d > inner) {
          const nx = b.x / d
          const ny = b.y / d
          b.x = nx * inner
          b.y = ny * inner
          const vn = b.vx * nx + b.vy * ny
          if (vn > 0) {
            b.vx -= (1 + WALL_BOUNCE) * vn * nx
            b.vy -= (1 + WALL_BOUNCE) * vn * ny
          }
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (!mixing && (i === picked || j === picked)) continue
          const a = bodies[i]
          const b = bodies[j]
          let dx = b.x - a.x
          let dy = b.y - a.y
          let d = Math.hypot(dx, dy)
          if (d >= 2 * r) continue
          if (d < 1e-6) {
            dx = rnd() - 0.5
            dy = rnd() - 0.5
            d = Math.hypot(dx, dy) || 1
          }
          const nx = dx / d
          const ny = dy / d
          const push = (2 * r - d) / 2
          a.x -= nx * push
          a.y -= ny * push
          b.x += nx * push
          b.y += ny * push
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
          if (rel < 0) {
            const k = (-(1 + BALL_BOUNCE) * rel) / 2
            a.vx -= k * nx
            a.vy -= k * ny
            b.vx += k * nx
            b.vy += k * ny
          }
        }
      }
    }

    let raf = 0
    const start = performance.now()
    let simT = 0
    let shown: Phase = 'mix'
    const frame = (now: number) => {
      const t = (now - start) / 1000
      // 탭이 잠깐 멈췄다 돌아와도 한꺼번에 몰아서 계산하지 않게 (최대 0.1초치)
      if (t - simT > 0.1) simT = t - 0.1
      while (simT + STEP <= t) {
        if (pickFrom == null && simT + STEP >= MIX) pickFrom = { x: bodies[picked].x, y: bodies[picked].y }
        simulate(simT)
        simT += STEP
      }
      if (pickFrom == null && t >= MIX) pickFrom = { x: bodies[picked].x, y: bodies[picked].y }
      drawAll(t)
      const next: Phase = t < MIX ? 'mix' : t < MIX + PICK ? 'pick' : 'hold'
      if (next !== shown) {
        shown = next
        setPhase(next)
      }
      raf = requestAnimationFrame(frame)
    }
    drawAll(0)
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [seed, n, picked, size, bigScale, reduce])

  const tubeW = size * GLOBE_D + 1.4
  const tubeH = TUBE_LEN * GLOBE_D + 1.2
  const globeBox: CSSProperties = {
    left: `${GLOBE_X - GLOBE_D / 2}cqw`,
    top: `${GLOBE_Y - GLOBE_D / 2}cqw`,
    width: `${GLOBE_D}cqw`,
    height: `${GLOBE_D}cqw`,
  }

  return (
    <motion.div
      className={`absolute inset-0 overflow-hidden ${backdropClass} ${onSkip ? 'cursor-pointer' : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }}
      onClick={onSkip}
      title={onSkip ? '누르면 건너뛰어요' : undefined}
    >
      {/* 그림은 모두 장식 (화면 낭독기에는 아래 상태 문구만) */}
      <div aria-hidden="true" className="absolute inset-0">
        <PixelSnow count={audience ? 30 : 20} />

        {/* 관: 유리공 꼭대기에서 위로 */}
        <div
          className="px-frame px-frame-thin px-frame-mist absolute bg-mist-300/15"
          style={{
            left: `${GLOBE_X - tubeW / 2}cqw`,
            top: `${GLOBE_Y - GLOBE_D / 2 - tubeH + 0.6}cqw`,
            width: `${tubeW}cqw`,
            height: `${tubeH}cqw`,
          }}
        />
        {/* 관 꼭지 */}
        <div
          className="absolute bg-gold-400"
          style={{
            left: `${GLOBE_X - tubeW / 2 - 0.6}cqw`,
            top: `${GLOBE_Y - GLOBE_D / 2 - tubeH}cqw`,
            width: `${tubeW + 1.2}cqw`,
            height: '0.9cqw',
          }}
        />

        {/* 받침대 */}
        <PixelSprite
          sprite={STAND}
          className="absolute"
          style={{ left: `${GLOBE_X - 10}cqw`, top: `${GLOBE_Y + GLOBE_D / 2 - 1.6}cqw`, width: '20cqw', height: '10cqw' }}
        />

        {/* 유리공 + 공들 */}
        <div className="absolute" style={globeBox}>
          <PixelSprite sprite={GLOBE_BACK} className="absolute inset-0" style={{ width: '100%', height: '100%' }} />
          {draw.balls.map((no, i) => (
            <div
              key={i}
              ref={(el) => {
                ballRefs.current[i] = el
              }}
              className="absolute left-0 top-0 [container-type:size]"
              style={{ width: `${size * 100}%`, height: `${size * 100}%` }}
            >
              <PixelSprite
                sprite={BALL}
                colors={BALL_COLORS[(no - 1 + BALL_COLORS.length) % BALL_COLORS.length]}
                className="absolute inset-0"
                style={{ width: '100%', height: '100%' }}
              />
              <span
                className="absolute inset-0 grid place-items-center pb-[3cqw] font-pixel pixel-crisp font-bold leading-none text-night-900 tabular-nums"
                style={{ fontSize: `${String(no).length <= 1 ? 46 : String(no).length === 2 ? 38 : 28}cqw` }}
              >
                {no}
              </span>
            </div>
          ))}
          <PixelSprite
            sprite={GLOBE_FRONT}
            className="pointer-events-none absolute inset-0 z-20"
            style={{ width: '100%', height: '100%' }}
          />
        </div>

        {/* 오른쪽: 섞는 동안은 "추첨 중", 공이 나오면 번호 */}
        <div className="pointer-events-none absolute inset-y-0 left-[54cqw] right-0">
          {/* 공이 날아오는 동안(pick)은 비워 둔다 (공이 글자 위로 지나가지 않게) */}
          {phase === 'pick' ? null : phase === 'mix' ? (
            <div className="absolute inset-x-0 flex flex-col items-center gap-[1.4cqw]" style={{ top: `${TARGET_Y - 4}cqw` }}>
              <p className="flex items-end gap-[0.8cqw] font-pixel pixel-crisp text-[4.6cqw] leading-none text-cream">
                추첨 중
                <Dots />
              </p>
              <p className="font-pixel pixel-crisp text-[2.2cqw] leading-none text-mist-300">공 {n}개</p>
            </div>
          ) : (
            <>
              {!reduce &&
                SPARKLES.map((s, i) => (
                  <PixelSprite
                    key={i}
                    sprite={SPARKLE}
                    className="absolute animate-blink"
                    style={{
                      left: `${TARGET_X - 54 + s.x - 0.8}cqw`,
                      top: `${TARGET_Y + s.y - 0.8}cqw`,
                      width: '1.6cqw',
                      height: '1.6cqw',
                      animationDelay: `${s.d}s`,
                    }}
                  />
                ))}
              <motion.p
                className="absolute inset-x-0 text-center font-pixel pixel-crisp text-[5cqw] font-bold leading-none text-gold-400"
                style={{ top: `${TARGET_Y + BIG_D / 2 + 3}cqw` }}
                initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25, ease: pixelSteps(4) }}
              >
                {number}번 곡!
              </motion.p>
            </>
          )}
        </div>
      </div>

      {onSkip && (
        <>
          <p role="status" className="sr-only-text">
            {phase === 'hold' ? `${number}번 곡이 뽑혔어요` : '공을 뽑고 있어요. Space로 건너뛸 수 있어요.'}
          </p>
          <button
            type="button"
            // 이 버튼은 곧 사라지므로 조작부가 포커스를 첫 듣기 버튼으로 옮긴다 (QuestionControls)
            data-draw-skip=""
            onClick={(e) => {
              e.stopPropagation()
              onSkip()
            }}
            className="px-frame absolute bottom-[2.2cqw] right-[2.2cqw] inline-flex items-center gap-[0.8cqw] bg-gold-400 px-[1.8cqw] py-[1.1cqw] font-pixel pixel-crisp text-[max(0.8125rem,1.9cqw)] leading-none text-night-900 transition-colors [--px-c:var(--color-gold-400)] hover:bg-gold-300 hover:[--px-c:var(--color-gold-300)] active:translate-y-px"
          >
            건너뛰기
            <SkipIcon />
          </button>
        </>
      )}
    </motion.div>
  )
}

const DOT_DELAYS = [0, 0.2, 0.4]

/** "추첨 중" 뒤에 차례로 깜빡이는 점 세 개 */
function Dots() {
  return (
    <span className="mb-[0.5cqw] inline-flex gap-[0.6cqw]">
      {DOT_DELAYS.map((d) => (
        <span key={d} className="block size-[0.9cqw] animate-blink bg-gold-400" style={{ animationDelay: `${d}s` }} />
      ))}
    </span>
  )
}
