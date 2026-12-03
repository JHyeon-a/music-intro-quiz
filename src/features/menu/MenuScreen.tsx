/**
 * 메인 메뉴 — 게임 타이틀 화면처럼.
 * ↑/↓(또는 Tab)로 고르고 Enter로 실행. 고른 항목 옆에 루돌프 얼굴 커서.
 * 넓은 화면에서는 양옆에 트리·산타, 아래 구석에 눈사람.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { motion, useReducedMotion, type Easing } from 'motion/react'
import { NightSky } from '../../components/fx'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../components/pixel'
import { ConfirmDialog, Dialog, PixelButton } from '../../components/ui'
import { playSfx, type SfxName } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { useLibrary } from '../../store/library'
import { toast, useUi, type View } from '../../store/ui'
import type { GameMode } from '../../types'
import { SnowGround, TITLE_SHADOW } from '../intro/scenery'

type ItemId = 'resume' | 'start' | 'songs' | 'settings' | 'answers' | 'cloud' | 'sound'

interface MenuItem {
  id: ItemId
  label: string
  /** 아래 도움말 줄 + 화면 낭독기 설명 */
  desc: string
  badge?: { text: string; tone: 'gold' | 'pine' | 'mute' }
  /** 켜고 끄는 항목이면 지금 상태 */
  pressed?: boolean
  /** 눈에 띄게 (게임 시작) */
  primary?: boolean
  run: () => void
}

/** 다른 화면에 갔다 돌아오면 커서를 마지막으로 고른 항목에 둔다 */
let lastItem: ItemId | null = null

const MODE_NAME: Record<GameMode, string> = { single: '한 화면', presenter: '진행자 화면' }

const BADGE_TONE = {
  gold: 'bg-night-900 text-gold-300',
  pine: 'bg-pine-500 text-cream',
  mute: 'bg-night-900 text-mist-300',
} as const

/** 효과음 끔 설정을 한 번 더 확인하고 재생 (사용자 동작 처리 안에서만 부른다) */
function sfx(name: SfxName) {
  if (useUi.getState().soundOn) playSfx(name)
}

/** 초점 있는 버튼을 누르는 키 */
const isActivationKey = (key: string) => key === 'Enter' || key === ' '

/** 글자를 입력하는 칸인지 (여기서 누른 키는 메뉴가 건드리지 않는다) */
const isTypingTarget = (target: EventTarget | null) =>
  !!(target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')

/** 커서가 좌우로 한 칸씩 들썩이는 끊기는 이징 */
const nudgeEase: Easing = (t: number) => (t < 0.5 ? 0 : 1)

function Cursor() {
  const reduce = useReducedMotion()
  return (
    <motion.span
      className="block"
      animate={reduce ? undefined : { x: [0, 3] }}
      transition={{ duration: 0.45, repeat: Infinity, repeatType: 'reverse', ease: nudgeEase }}
    >
      <PixelSprite sprite={SPRITES.rudolphHead} scale={2} fps={2} />
    </motion.span>
  )
}

/* ------------------------------------------------------------------ */
/* 모드 고르기 창의 그림                                               */
/* ------------------------------------------------------------------ */

const BOARD_DOTS = ['bg-berry-500', 'bg-pine-500', 'bg-gold-600', 'bg-pine-500', 'bg-gold-600', 'bg-berry-500']

/** 게임판이 떠 있는 모니터 */
function MonitorIcon({ big = false }: { big?: boolean }) {
  return (
    <span className="flex flex-col items-center">
      <span className={`px-frame px-frame-thin grid grid-cols-3 gap-[3px] bg-night-800 p-[4px] ${big ? 'w-16' : 'w-12'}`}>
        {BOARD_DOTS.map((c, i) => (
          <span key={i} className={`${big ? 'h-2.5' : 'h-2'} ${c}`} />
        ))}
      </span>
      <span className="mt-[2px] h-2 w-2 bg-gold-600" />
      <span className="h-1 w-8 bg-gold-600" />
    </span>
  )
}

/** 정답과 조작 버튼이 보이는 노트북 */
function LaptopIcon() {
  return (
    <span className="flex flex-col items-center">
      <span className="px-frame px-frame-thin flex h-8 w-11 flex-col gap-[3px] bg-night-800 p-[4px]">
        <span className="h-[3px] w-full bg-cream" />
        <span className="h-[3px] w-2/3 bg-mist-400" />
        <span className="mt-auto flex gap-[2px]">
          <span className="h-1 w-[6px] bg-gold-400" />
          <span className="h-1 w-[6px] bg-berry-300" />
          <span className="h-1 w-[6px] bg-pine-300" />
        </span>
      </span>
      <span className="mt-[2px] h-1 w-14 bg-gold-600" />
    </span>
  )
}

function PresenterIcon() {
  return (
    <span className="flex items-end gap-2">
      <LaptopIcon />
      <span className="mb-6 flex gap-[3px]">
        <span className="h-[3px] w-[3px] bg-mist-400" />
        <span className="h-[3px] w-[3px] bg-mist-400" />
        <span className="h-[3px] w-[3px] bg-mist-400" />
      </span>
      <MonitorIcon big />
    </span>
  )
}

interface ModeOptionProps {
  title: string
  desc: string
  icon: ReactNode
  onPick: () => void
}

function ModeOption({ title, desc, icon, onPick }: ModeOptionProps) {
  const titleId = useId()
  const descId = useId()
  return (
    <button
      type="button"
      onClick={onPick}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="px-frame px-frame-soft flex w-full flex-col items-stretch gap-4 bg-night-700 p-4 text-left transition-colors duration-100 hover:bg-night-600 hover:[--px-c:var(--color-gold-400)] sm:flex-row sm:items-center sm:p-5"
    >
      <span aria-hidden="true" className="flex h-24 shrink-0 items-center justify-center bg-night-900 sm:w-44">
        {icon}
      </span>
      <span className="flex flex-col gap-1.5">
        <span id={titleId} className="font-pixel pixel-crisp text-xl text-cream">
          {title}
        </span>
        <span id={descId} className="text-sm leading-relaxed text-mist-300">
          {desc}
        </span>
      </span>
    </button>
  )
}

/** 창 안에서 ↑/↓/←/→로 두 선택지 사이를 오간다 */
function onOptionsKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
  const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
  if (!delta) return
  const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button'))
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
  const next = buttons[(i + delta + buttons.length) % buttons.length]
  if (!next) return
  e.preventDefault()
  next.focus()
  sfx('select')
}

/* ------------------------------------------------------------------ */
/* 장식                                                                */
/* ------------------------------------------------------------------ */

function TreeDeco() {
  return (
    <div aria-hidden="true" className="hidden shrink-0 flex-col items-center lg:flex">
      <PixelSprite sprite={SPRITES.tree} scale={5} fps={2} />
      <div className="-mt-6 flex items-end gap-1">
        <PixelSprite sprite={SPRITES.gift} scale={3} colors={WRAP_COLORS.berry} />
        <PixelSprite sprite={SPRITES.gift} scale={2} colors={WRAP_COLORS.cream} />
        <PixelSprite sprite={SPRITES.gift} scale={3} colors={WRAP_COLORS.pine} />
      </div>
    </div>
  )
}

function SantaDeco() {
  return (
    <div aria-hidden="true" className="hidden shrink-0 flex-col items-center lg:flex">
      <div className="px-frame px-frame-thin px-frame-cream relative mb-6 bg-cream px-3 py-2 font-pixel pixel-crisp text-sm text-night-900">
        메리 크리스마스!
        <span className="absolute left-[42%] top-[calc(100%+2px)] h-1 w-3 bg-cream" />
        <span className="absolute left-[42%] top-[calc(100%+6px)] h-1 w-1.5 bg-cream" />
      </div>
      <PixelSprite sprite={SPRITES.santa} scale={5} fps={3} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 메뉴                                                                */
/* ------------------------------------------------------------------ */

export function MenuScreen() {
  const go = useUi((s) => s.go)
  const soundOn = useUi((s) => s.soundOn)
  const songCount = useLibrary((s) => s.songs.length)
  const teamCount = useLibrary((s) => s.teams.length)
  const targetScore = useLibrary((s) => s.settings.targetScore)
  const hostRule = useLibrary((s) => s.settings.winRule === 'host')
  const canResume = useGame((s) => s.active && (s.log.length > 0 || s.usedSongIds.length > 0))
  const gameMode = useGame((s) => s.mode)
  const usedCount = useGame((s) => s.usedSongIds.length)

  const [activeId, setActiveId] = useState<ItemId | null>(lastItem)
  const [modeOpen, setModeOpen] = useState(false)
  const [pendingMode, setPendingMode] = useState<GameMode | null>(null)

  const baseId = useId()
  const buttons = useRef(new Map<ItemId, HTMLButtonElement>())

  const navigate = (view: View) => {
    sfx('select')
    go(view)
  }

  /** 진행 중인 게임이 있는지 (최신 상태로 다시 읽는다) */
  const gameInProgress = () => {
    const g = useGame.getState()
    return g.active && (g.log.length > 0 || g.usedSongIds.length > 0)
  }

  /** 새 게임을 시작할 수 있는지 확인. 안 되면 이유를 알려 준다. */
  const readyToStart = () => {
    const lib = useLibrary.getState()
    if (lib.teams.length === 0) {
      sfx('error')
      toast('팀이 없어요. 설정에서 팀을 먼저 만들어 주세요.', 'error')
      return false
    }
    if (lib.songs.length === 0) {
      sfx('error')
      toast('아직 곡이 없어요. 곡 관리에서 곡을 먼저 넣어 주세요.', 'error')
      return false
    }
    return true
  }

  const begin = (mode: GameMode) => {
    if (!readyToStart()) return
    sfx('start')
    useGame.getState().startNewGame(mode)
    go(mode === 'presenter' ? 'presenter' : 'game')
  }

  const chooseMode = (mode: GameMode) => {
    setModeOpen(false)
    if (gameInProgress()) {
      sfx('select')
      setPendingMode(mode)
      return
    }
    begin(mode)
  }

  const resume = () => {
    const g = useGame.getState()
    sfx('start')
    g.resumeGame()
    go(g.mode === 'presenter' ? 'presenter' : 'game')
  }

  const openStart = () => {
    if (!readyToStart()) return
    sfx('select')
    setModeOpen(true)
  }

  const toggleSound = () => {
    const ui = useUi.getState()
    const next = !ui.soundOn
    ui.setSound(next)
    if (next) playSfx('select')
  }

  const items: MenuItem[] = [
    ...(canResume
      ? [
          {
            id: 'resume' as const,
            label: '이어하기',
            desc: `하던 게임으로 돌아가요 · ${MODE_NAME[gameMode]} 모드, ${usedCount}곡 진행했어요`,
            badge: { text: MODE_NAME[gameMode], tone: 'gold' as const },
            run: resume,
          },
        ]
      : []),
    { id: 'start', label: '게임 시작', desc: '모드를 골라 새 게임을 시작해요', primary: true, run: openStart },
    {
      id: 'songs',
      label: '곡 관리',
      desc: '장르·연도 칸마다 유튜브 곡을 넣고 고쳐요',
      badge: { text: `곡 ${songCount}개`, tone: 'gold' },
      run: () => navigate('songs'),
    },
    { id: 'settings', label: '설정', desc: '팀, 장르·연도, 점수 규칙을 바꿔요', run: () => navigate('settings') },
    { id: 'answers', label: '정답표', desc: '칸별 곡 번호와 정답을 보고 미리 캡처해 두세요', run: () => navigate('answers') },
    {
      id: 'cloud',
      label: '코드로 저장 · 불러오기',
      desc: '곡 세트를 코드로 저장하고 다른 기기에서 불러와요',
      run: () => {
        sfx('select')
        useUi.getState().openCloud()
      },
    },
    {
      id: 'sound',
      label: '효과음',
      desc: soundOn ? '8비트 효과음이 나와요. 누르면 꺼져요' : '효과음이 꺼져 있어요. 누르면 켜져요',
      badge: soundOn ? { text: '켜짐', tone: 'pine' } : { text: '꺼짐', tone: 'mute' },
      pressed: soundOn,
      run: toggleSound,
    },
  ]

  const active = items.find((it) => it.id === activeId) ?? items[0]

  const activate = (item: MenuItem) => {
    lastItem = item.id
    setActiveId(item.id)
    item.run()
  }

  const focusItem = (id: ItemId) => {
    setActiveId(id)
    buttons.current.get(id)?.focus()
  }

  const move = (delta: number) => {
    const i = items.findIndex((it) => it.id === active.id)
    focusItem(items[(i + delta + items.length) % items.length].id)
    sfx('select')
  }

  // 처음 열릴 때 커서 항목에 초점 (바로 Enter로 시작할 수 있게)
  const initialId = useRef(active.id)
  useEffect(() => {
    const t = window.setTimeout(() => buttons.current.get(initialId.current)?.focus({ preventScroll: true }), 0)
    return () => window.clearTimeout(t)
  }, [])

  // ↑/↓/Home/End: 초점이 메뉴 밖(빈 곳)에 있어도 메뉴를 움직인다. 창이 열려 있거나 입력 중이면 무시.
  const onWindowKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
    if (isTypingTarget(e.target)) return
    // 누르고 있는 Enter·Space의 반복 입력으로는 버튼을 누르지 않는다 (메뉴 위의 창 안에서도).
    // 시작 화면에서 키를 누른 채로 넘어와도 초점 받은 메뉴 항목이 저절로 실행되지 않고,
    // 꾹 누른 Enter가 '게임 시작' → 모드 고르기 창까지 이어서 누르지도 않는다.
    // (Space는 keydown을 막아야 버튼이 눌린 상태가 되지 않아 keyup의 클릭도 생기지 않는다)
    if (isActivationKey(e.key) && e.repeat) {
      e.preventDefault()
      return
    }
    if (document.querySelector('[aria-modal="true"]')) return
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        move(1)
        break
      case 'ArrowUp':
        e.preventDefault()
        move(-1)
        break
      case 'Home':
        e.preventDefault()
        focusItem(items[0].id)
        sfx('select')
        break
      case 'End':
        e.preventDefault()
        focusItem(items[items.length - 1].id)
        sfx('select')
        break
      case 'Enter': {
        const focused = document.activeElement
        if (!focused || focused === document.body) {
          e.preventDefault()
          activate(active)
        }
        break
      }
    }
  }
  const keyHandler = useRef(onWindowKey)
  useEffect(() => {
    keyHandler.current = onWindowKey
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 메뉴가 열린 뒤 새로 누른 Enter·Space만 실행으로 친다. 메뉴가 뜨기 전부터 누르고 있던 키
  // (시작 화면의 START 키)는 떼어도 초점 받은 항목을 누르지 않게 keyup을 막는다 (Firefox는 keyup에서 클릭).
  useEffect(() => {
    const pressedHere = new Set<string>()
    const onDown = (e: KeyboardEvent) => {
      if (isActivationKey(e.key) && !e.repeat) pressedHere.add(e.key)
    }
    const onUp = (e: KeyboardEvent) => {
      if (!isActivationKey(e.key)) return
      const fresh = pressedHere.delete(e.key)
      if (!fresh && !isTypingTarget(e.target)) e.preventDefault()
    }
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    return () => {
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp, true)
    }
  }, [])

  /** 마우스가 메뉴를 떠나면 커서를 초점 있는 항목으로 되돌린다 */
  const onListLeave = () => {
    for (const [id, el] of buttons.current) {
      if (el === document.activeElement) {
        setActiveId(id)
        return
      }
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-night-900">
      <NightSky garland />
      <SnowGround className="absolute inset-x-0 bottom-0" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-5 left-4 hidden sm:bottom-7 sm:left-10 md:block">
        <PixelSprite sprite={SPRITES.snowman} scale={4} />
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh max-w-5xl flex-col items-center px-4 pb-14 pt-12 sm:px-8 sm:pb-16 sm:pt-14">
        <header className="text-center">
          <p className="pl-[0.4em] font-pixel pixel-crisp text-xs tracking-[0.4em] text-gold-400 sm:text-sm">
            CHRISTMAS EDITION
          </p>
          <h1
            className="mt-3 font-pixel pixel-crisp text-4xl leading-none text-cream [--sh:2px] sm:text-5xl sm:[--sh:3px]"
            style={{ textShadow: TITLE_SHADOW }}
          >
            인트로 퀴즈
          </h1>
        </header>

        <div className="my-auto flex w-full items-end justify-center gap-12 py-6 xl:gap-16">
          <TreeDeco />

          <nav aria-label="메인 메뉴" className="px-frame relative w-full max-w-md bg-night-800 p-3 sm:p-4">
            <span
              aria-hidden="true"
              className="absolute -top-2.5 left-5 bg-night-800 px-2 font-pixel pixel-crisp text-xs leading-5 text-gold-400"
            >
              MENU
            </span>
            <ul className="mt-2 flex flex-col gap-1" onMouseLeave={onListLeave}>
              {items.map((item) => {
                const isActive = item.id === active.id
                const descId = `${baseId}-${item.id}`
                return (
                  <li key={item.id}>
                    <button
                      ref={(el) => {
                        if (el) buttons.current.set(item.id, el)
                        else buttons.current.delete(item.id)
                      }}
                      type="button"
                      aria-describedby={descId}
                      aria-pressed={item.pressed}
                      onClick={() => activate(item)}
                      onFocus={() => setActiveId(item.id)}
                      onMouseEnter={() => setActiveId(item.id)}
                      className={[
                        'px-frame px-frame-thin flex min-h-12 w-full items-center gap-2 py-2 pl-1.5 pr-3 text-left transition-colors duration-100',
                        'focus-visible:outline-none focus-visible:[--px-c:var(--color-gold-400)]',
                        isActive ? 'bg-night-700 [--px-c:rgb(231_188_99/0.35)]' : '[--px-c:transparent]',
                      ].join(' ')}
                    >
                      <span aria-hidden="true" className="flex w-8 shrink-0 justify-center">
                        {isActive && <Cursor />}
                      </span>
                      <span
                        className={`flex-1 font-pixel pixel-crisp text-lg leading-tight sm:text-xl ${
                          isActive ? 'text-cream' : item.primary ? 'text-gold-300' : 'text-mist-300'
                        }`}
                      >
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={`shrink-0 px-2 py-1 font-pixel pixel-crisp text-xs leading-none ${BADGE_TONE[item.badge.tone]}`}
                        >
                          {item.badge.text}
                        </span>
                      )}
                    </button>
                    <span id={descId} className="sr-only-text">
                      {item.desc}
                    </span>
                  </li>
                )
              })}
            </ul>
            <div aria-hidden="true" className="mt-3 h-[2px] bg-night-500" />
            <p aria-hidden="true" className="mt-2.5 min-h-9 px-1.5 text-sm leading-snug text-mist-300">
              {active.desc}
            </p>
          </nav>

          <SantaDeco />
        </div>

        <footer className="flex flex-col items-center gap-1.5 text-center">
          <p className="font-pixel pixel-crisp text-sm text-mist-300">
            곡 <span className="text-gold-300">{songCount}</span>개 · 팀 <span className="text-gold-300">{teamCount}</span>개 ·{' '}
            {hostRule ? (
              <>
                우승 <span className="text-gold-300">진행자가 끝낼 때</span>
              </>
            ) : (
              <>
                목표 <span className="text-gold-300">{targetScore.toLocaleString('ko-KR')}</span>점
              </>
            )}
          </p>
          <p className="hidden font-pixel pixel-crisp text-xs text-mist-400 sm:block">↑↓ 이동 · Enter 선택</p>
        </footer>
      </div>

      <Dialog
        open={modeOpen}
        onClose={() => setModeOpen(false)}
        title="어떤 모드로 할까요?"
        description="진행 방식을 골라 주세요."
        width={620}
        footer={<PixelButton onClick={() => setModeOpen(false)}>취소</PixelButton>}
      >
        <div className="flex flex-col gap-4" onKeyDown={onOptionsKeyDown}>
          <ModeOption
            title="한 화면 모드"
            desc="이 화면 하나로 진행. 곡이 뽑히면 '장르 · 연도 · 번호'가 떠요. 정답표를 미리 캡처해 두세요."
            icon={<MonitorIcon big />}
            onPick={() => chooseMode('single')}
          />
          <ModeOption
            title="진행자 화면 모드"
            desc="노트북엔 정답과 조작 버튼, 모니터엔 게임 화면. 윈도우 디스플레이 '확장' 모드(Win+P)가 필요해요."
            icon={<PresenterIcon />}
            onPick={() => chooseMode('presenter')}
          />
        </div>
      </Dialog>

      <ConfirmDialog
        open={pendingMode !== null}
        onClose={() => setPendingMode(null)}
        onConfirm={() => {
          if (pendingMode) begin(pendingMode)
        }}
        title="새 게임을 시작할까요?"
        description="진행 중인 게임의 점수와 기록이 모두 지워져요. 이어서 하려면 취소하고 '이어하기'를 골라 주세요."
        confirmLabel="새로 시작"
        cancelLabel="취소"
        danger
      />
    </div>
  )
}
