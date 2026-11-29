import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Garland, TwinkleStars } from '../../../../components/fx'
import { PixelSprite, PX, SPRITES, WRAP_COLORS, type SpriteName, type WrapColor } from '../../../../components/pixel'
import { pixelSteps } from '../pixelEase'

/*
 * 노래가 나오는 동안 영상 상자(선물 상자 자리)에 띄우는 크리스마스 장면들.
 * 상자는 @container(16:9)라서 크기는 모두 cqw(상자 너비의 %)로 잡는다 → 한 화면 문제 창과 TV 모두 같은 비율.
 * 움직임은 transform·opacity만 쓰고, 움직임 줄이기 설정이면 멈춘 장면을 보여준다.
 */

/* ------------------------------------------------------------------ */
/* 작은 부품                                                            */
/* ------------------------------------------------------------------ */

interface SprProps {
  name: SpriteName
  /** 그림 한 칸(픽셀)의 크기 (cqw) */
  u: number
  fps?: number
  colors?: Record<string, string>
  flip?: boolean
  className?: string
  style?: CSSProperties
}

/** 상자 너비에 맞춰 크기가 바뀌는 픽셀 그림 */
function Spr({ name, u, fps, colors, flip, className, style }: SprProps) {
  const sprite = SPRITES[name]
  return (
    <PixelSprite
      sprite={sprite}
      fps={fps}
      colors={colors}
      flip={flip}
      className={className}
      style={{ width: `${sprite.w * u}cqw`, height: 'auto', ...style }}
    />
  )
}

/** 눈 쌓인 땅 */
function Ground({ height = '12%' }: { height?: string }) {
  return (
    <div className="absolute inset-x-0 bottom-0" style={{ height }}>
      <div className="absolute inset-x-0 top-0 h-[0.6cqw] bg-mist-300" />
      <div className="absolute inset-x-0 bottom-0 top-[0.6cqw] bg-cream" />
    </div>
  )
}

/** 눈 덮인 마을 (집·트리 줄) */
function Town({ bottom = '11%', dim = false }: { bottom?: string; dim?: boolean }) {
  return (
    <div className={`absolute inset-x-[2%] flex items-end justify-between ${dim ? 'opacity-70' : ''}`} style={{ bottom }}>
      <Spr name="tree" u={0.3} fps={2} />
      <Spr name="house" u={0.34} />
      <Spr name="tree" u={0.24} />
      <Spr name="house" u={0.28} />
      <Spr name="tree" u={0.3} fps={2} />
      <Spr name="house" u={0.34} />
      <Spr name="tree" u={0.24} />
    </div>
  )
}

/** 통통 튀기 (픽셀처럼 두 단계로) */
function Bob({ children, delay = 0, dur = 0.6, lift = '-14%', className, style }: {
  children: ReactNode
  delay?: number
  dur?: number
  lift?: string
  className?: string
  style?: CSSProperties
}) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      style={style}
      animate={reduce ? undefined : { y: ['0%', lift, '0%'] }}
      transition={{ duration: dur, delay, repeat: Infinity, ease: pixelSteps(2) }}
    >
      {children}
    </motion.div>
  )
}

/** 좌우로 흔들흔들 (발밑을 축으로) */
function Sway({ children, angle = 8, delay = 0, className }: {
  children: ReactNode
  angle?: number
  delay?: number
  className?: string
}) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      style={{ transformOrigin: '50% 100%' }}
      animate={reduce ? undefined : { rotate: [-angle, angle, -angle] }}
      transition={{ duration: 0.9, delay, repeat: Infinity, ease: pixelSteps(4) }}
    >
      {children}
    </motion.div>
  )
}

const NOTE_COLORS = [
  { G: PX.gold, Y: PX.goldLight },
  { G: PX.cream, Y: PX.white },
  { G: PX.berryLight, Y: PX.pink },
  { G: PX.pineLight, Y: PX.cream },
]

/** 둥둥 떠오르는 음표들 */
function FloatingNotes({ count = 5 }: { count?: number }) {
  const reduce = useReducedMotion()
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: 6 + ((i * 41) % 86),
        bottom: 16 + ((i * 23) % 30),
        delay: i * 0.45,
        dur: 2.4 + (i % 3) * 0.45,
        u: 0.36 + (i % 2) * 0.1,
        colors: NOTE_COLORS[i % NOTE_COLORS.length],
      })),
    [count],
  )
  return (
    <div className="pointer-events-none absolute inset-0">
      {items.map((n, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{ left: `${n.x}%`, bottom: `${n.bottom}%` }}
          initial={reduce ? { opacity: 0.85 } : { y: '0%', opacity: 0 }}
          animate={reduce ? undefined : { y: ['0%', '-420%'], opacity: [0, 1, 1, 0], rotate: [-10, 10, -10] }}
          transition={{ duration: n.dur, delay: n.delay, repeat: Infinity, ease: 'easeOut' }}
        >
          <Spr name="note" u={n.u} colors={n.colors} />
        </motion.div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 장면들                                                              */
/* ------------------------------------------------------------------ */

/** 루돌프가 끄는 산타 썰매가 밤하늘을 가로지른다 */
function SleighScene() {
  const reduce = useReducedMotion()
  const trail = [
    [-2.5, 30, 0],
    [-5, 58, 0.25],
    [-7.5, 38, 0.5],
    [-10, 64, 0.1],
    [-12.5, 44, 0.35],
  ]
  return (
    <>
      <TwinkleStars count={14} />
      <Spr name="moon" u={0.5} className="absolute right-[6%] top-[8%]" />
      <Ground />
      <Town />
      <motion.div
        className="absolute inset-x-0 top-[16%]"
        initial={{ x: reduce ? '28%' : '-36%' }}
        animate={reduce ? undefined : { x: ['-36%', '108%'] }}
        transition={{ duration: 4, ease: 'linear', repeat: Infinity, repeatDelay: 0.2 }}
      >
        <motion.div
          className="relative flex w-max items-center"
          animate={reduce ? undefined : { y: ['0%', '-16%', '0%', '12%', '0%'] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          {trail.map(([x, y, d], i) => (
            <span
              key={i}
              className="absolute size-[0.7cqw] animate-blink bg-gold-300"
              style={{ left: `${x}cqw`, top: `${y}%`, animationDelay: `${d}s` }}
            />
          ))}
          <Spr name="sleigh" u={0.62} />
          <span className="h-[0.45cqw] w-[2.6cqw] bg-gold-600" />
          <Spr name="rudolph" u={0.62} fps={reduce ? 0 : 7} />
        </motion.div>
      </motion.div>
    </>
  )
}

/** 횡스크롤 게임처럼 눈길을 달리는 루돌프 */
function RunnerScene() {
  const reduce = useReducedMotion()
  const scroll = (duration: number) =>
    reduce
      ? {}
      : { animate: { x: ['0%', '-50%'] }, transition: { duration, ease: 'linear' as const, repeat: Infinity } }
  return (
    <>
      <TwinkleStars count={10} />
      <Spr name="moon" u={0.42} className="absolute left-[8%] top-[9%]" />
      {/* 멀리: 집·트리 (천천히) */}
      <motion.div className="absolute bottom-[16%] left-0 flex w-[200%] items-end" {...scroll(9)}>
        {[0, 1].map((k) => (
          <div key={k} className="flex w-1/2 items-end justify-around opacity-75">
            <Spr name="house" u={0.32} />
            <Spr name="tree" u={0.3} fps={2} />
            <Spr name="tree" u={0.22} />
            <Spr name="house" u={0.26} />
            <Spr name="tree" u={0.3} fps={2} />
          </div>
        ))}
      </motion.div>
      <Ground height="16%" />
      {/* 가까이: 선물·지팡이 사탕 (빠르게) */}
      <motion.div className="absolute bottom-[9%] left-0 flex w-[200%] items-end" {...scroll(3)}>
        {[0, 1].map((k) => (
          <div key={k} className="flex w-1/2 items-end justify-around">
            <Spr name="gift" u={0.3} colors={WRAP_COLORS.pine} />
            <Spr name="candyCane" u={0.28} />
            <Spr name="gift" u={0.26} colors={WRAP_COLORS.berry} />
            <Spr name="stocking" u={0.26} />
          </div>
        ))}
      </motion.div>
      <motion.div
        className="absolute bottom-[14%] left-[30%]"
        animate={reduce ? undefined : { y: ['0%', '-22%', '0%'] }}
        transition={{ duration: 0.46, repeat: Infinity, ease: 'easeOut' }}
      >
        <Spr name="rudolph" u={0.8} fps={reduce ? 0 : 9} />
      </motion.div>
    </>
  )
}

/** 반짝이는 트리 + 선물 + 눈사람·산타 */
function TreeScene() {
  const reduce = useReducedMotion()
  return (
    <>
      <TwinkleStars count={12} />
      <Ground />
      <div className="absolute bottom-[11%] left-1/2 flex -translate-x-1/2 items-end gap-[1.4cqw]">
        <Bob delay={0}>
          <Spr name="gift" u={0.4} colors={WRAP_COLORS.pine} />
        </Bob>
        <Bob delay={0.15}>
          <Spr name="gift" u={0.32} colors={WRAP_COLORS.cream} />
        </Bob>
        <Spr name="tree" u={0.88} fps={reduce ? 0 : 3} />
        <Bob delay={0.3}>
          <Spr name="gift" u={0.36} colors={WRAP_COLORS.berry} />
        </Bob>
        <Bob delay={0.45}>
          <Spr name="gift" u={0.28} colors={WRAP_COLORS.pine} />
        </Bob>
      </div>
      <Bob className="absolute bottom-[11%] left-[7%]" dur={0.9} lift="-6%">
        <Spr name="snowman" u={0.5} />
      </Bob>
      <div className="absolute bottom-[11%] right-[7%]">
        <Spr name="santa" u={0.52} fps={reduce ? 0 : 3} />
      </div>
      <FloatingNotes count={6} />
    </>
  )
}

/** 산타와 눈사람이 북소리에 맞춰 춤춘다 */
function DanceScene() {
  return (
    <>
      <TwinkleStars count={8} />
      <Garland count={18} />
      <Ground />
      <Sway className="absolute bottom-[11%] left-[15%]" angle={9}>
        <Spr name="santa" u={0.72} fps={4} />
      </Sway>
      <Bob className="absolute bottom-[11%] left-1/2 -translate-x-1/2" dur={0.45} lift="-18%">
        <Spr name="drum" u={0.48} />
      </Bob>
      <Sway className="absolute bottom-[11%] right-[15%]" angle={9} delay={0.45}>
        <Spr name="snowman" u={0.74} />
      </Sway>
      <FloatingNotes count={7} />
    </>
  )
}

interface Drop {
  name: SpriteName
  x: number
  delay: number
  u: number
  wrap?: WrapColor
}

const DROPS: Drop[] = [
  { name: 'gift', x: 7, delay: 0, u: 0.34, wrap: 'berry' },
  { name: 'ornament', x: 20, delay: 0.7, u: 0.3 },
  { name: 'gift', x: 33, delay: 1.2, u: 0.3, wrap: 'pine' },
  { name: 'bell', x: 46, delay: 0.3, u: 0.3 },
  { name: 'star', x: 59, delay: 0.95, u: 0.3 },
  { name: 'gift', x: 72, delay: 0.45, u: 0.34, wrap: 'cream' },
  { name: 'candyCane', x: 85, delay: 1.4, u: 0.28 },
  { name: 'ornament', x: 52, delay: 1.75, u: 0.26 },
]

/** 하늘에서 선물이 쏟아진다 */
function GiftRainScene() {
  const reduce = useReducedMotion()
  return (
    <>
      <TwinkleStars count={10} />
      <Ground />
      {DROPS.map((d, i) => {
        const h = SPRITES[d.name].h * d.u
        // 상자 높이(너비의 56%)를 다 지나가도록 자기 키의 몇 배를 내려갈지
        const travel = Math.ceil((60 / h) * 100)
        return (
          <motion.div
            key={i}
            className="absolute top-0"
            style={{ left: `${d.x}%` }}
            initial={{ y: reduce ? `${travel * 0.35}%` : '-120%' }}
            animate={reduce ? undefined : { y: ['-120%', `${travel}%`], rotate: [0, 180] }}
            transition={{ duration: 2.2 + (i % 3) * 0.35, delay: d.delay, repeat: Infinity, ease: 'linear' }}
          >
            <Spr name={d.name} u={d.u} colors={d.wrap ? WRAP_COLORS[d.wrap] : undefined} />
          </motion.div>
        )
      })}
      {/* 바닥에 쌓인 선물 더미 */}
      <div className="absolute bottom-[11%] left-1/2 flex -translate-x-1/2 items-end gap-[0.6cqw]">
        <Spr name="gift" u={0.36} colors={WRAP_COLORS.pine} />
        <div className="flex flex-col items-center gap-[0.3cqw]">
          <Spr name="gift" u={0.28} colors={WRAP_COLORS.cream} />
          <Spr name="gift" u={0.42} colors={WRAP_COLORS.berry} />
        </div>
        <Spr name="gift" u={0.32} colors={WRAP_COLORS.pine} />
      </div>
    </>
  )
}

/** 북을 앞세운 진저브레드 쿠키 행진 */
function MarchScene() {
  const reduce = useReducedMotion()
  // 오른쪽으로 걸어가므로 맨 오른쪽(배열 끝)이 행렬의 맨 앞: 북이 앞장선다
  const parade: SpriteName[] = ['stocking', 'gingerbread', 'candyCane', 'gingerbread', 'gingerbread', 'drum']
  return (
    <>
      <TwinkleStars count={10} />
      <Spr name="moon" u={0.42} className="absolute right-[8%] top-[8%]" />
      <Town dim bottom="12%" />
      <Ground />
      <motion.div
        className="absolute inset-x-0 bottom-[9%]"
        initial={{ x: reduce ? '20%' : '-30%' }}
        animate={reduce ? undefined : { x: ['-30%', '105%'] }}
        transition={{ duration: 5.5, ease: 'linear', repeat: Infinity }}
      >
        <div className="flex w-max items-end gap-[2cqw]">
          {parade.map((name, i) => (
            <Bob key={i} delay={i * 0.1} dur={0.5} lift="-12%">
              <Spr name={name} u={0.44} />
            </Bob>
          ))}
        </div>
      </motion.div>
      <FloatingNotes count={4} />
    </>
  )
}

/** 장면 목록 (순서는 상관없음) */
const SCENES = [SleighScene, RunnerScene, TreeScene, DanceScene, GiftRainScene, MarchScene]

/** 장면 개수 (usePlayingScene이 랜덤으로 고를 때 쓴다) */
export const SCENE_COUNT = SCENES.length

/** index번 장면 (영상 상자를 가득 채운다, 장식이라 화면 낭독기에서는 숨긴다) */
export function PlayingScene({ index }: { index: number }) {
  const Scene = SCENES[((index % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT]
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <Scene />
    </div>
  )
}
