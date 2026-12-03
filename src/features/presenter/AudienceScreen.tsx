import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PixelSnow } from '../../components/fx'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { useGame } from '../../store/game'
import { executeLocalPlayback } from '../../sync/playback'
import { useAudienceSync } from '../../sync/useSync'
import { WinnerOverlay } from '../game/WinnerOverlay'
import { MarketBoard } from '../game/market/MarketBoard'
import { MarketQuestion } from '../game/market/MarketQuestion'
import { MarketStage } from '../game/market/MarketStage'
import { ART } from '../game/market/assets'
import { useIdleCursor } from './useIdleCursor'

/*
 * 이 창(TV)은 보여 주기만 한다. 효과음(playSfx)은 진행자 창에서만 낸다
 * (두 창이 같은 스피커를 쓰므로 여기서도 내면 두 번 들린다).
 */

function requestFullscreen(): void {
  try {
    const el = document.documentElement
    if (typeof el.requestFullscreen === 'function') void el.requestFullscreen().catch(() => {})
  } catch {
    /* 전체 화면을 막는 브라우저·설정 */
  }
}

function toggleFullscreen(): void {
  try {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else requestFullscreen()
  } catch {
    /* 무시 */
  }
}

/**
 * 게임 화면 창 (?screen=audience, 모니터/TV).
 * 진행자 창의 상태를 받아 게임판·점수·문제를 크게 보여 주고, 이 창의 플레이어로 음악을 튼다.
 * 게임판은 시안 A-2 "별밤 크리스마스 마켓": 640×360 무대를 화면에 맞춰 통째로 키운다 (TV는 스크롤할 수 없으므로 h-dvh에 딱 맞춤).
 */
export function AudienceScreen() {
  const [armed, setArmed] = useState(false)
  const { connected } = useAudienceSync(armed)
  const open = useGame((s) => s.current != null)
  const hideCursor = useIdleCursor(armed, 3000)

  useEffect(() => {
    const prev = document.title
    document.title = '게임 화면 · 인트로 퀴즈'
    return () => {
      document.title = prev
    }
  }, [])

  const arm = () => {
    // 이 클릭이 브라우저의 소리 재생 허용 조건이기도 하다
    requestFullscreen()
    setArmed(true)
    // 창이 보이는 지금 플레이어를 한 번 소리 없이 재생해 둔다 (나중에 이 창이 가려져도 소리가 나게)
    executeLocalPlayback({ type: 'prime' })
  }

  return (
    <div
      className={`relative flex h-dvh select-none flex-col overflow-hidden bg-night-900 ${
        hideCursor ? 'cursor-none [&_*]:cursor-none!' : ''
      }`}
      onDoubleClick={armed ? toggleFullscreen : undefined}
    >
      <MarketStage className="min-h-0 flex-1">
        <MarketBoard interactive={false} />
      </MarketStage>
      {/* 내리는 눈은 무대 위에 (무대 그림은 불투명하다) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <PixelSnow />
      </div>

      <QuestionLayer open={open} />
      <WinnerOverlay controls={false} />

      <AnimatePresence>{armed && !connected && <WaitingBadge key="waiting" />}</AnimatePresence>
      <AnimatePresence>{!armed && <ArmOverlay key="arm" connected={connected} onArm={arm} />}</AnimatePresence>
    </div>
  )
}

/**
 * 문제 화면 층 (시안 Question-A 무대). 플레이어(PlayerSlot)가 이 안에 있으므로 절대 언마운트하지 않고
 * 문제가 없을 때는 투명하게 + visibility hidden으로 숨긴다.
 */
function QuestionLayer({ open }: { open: boolean }) {
  const reduce = useReducedMotion()
  const duration = reduce ? 0 : 0.35
  return (
    <motion.div
      className={`fixed inset-0 z-30 flex flex-col ${open ? '' : 'pointer-events-none'}`}
      initial={false}
      animate={
        open
          ? { opacity: 1, visibility: 'visible' }
          : { opacity: 0, transitionEnd: { visibility: 'hidden' } }
      }
      transition={{ duration, ease: 'easeOut' }}
      aria-hidden={!open}
      inert={!open}
    >
      <motion.div
        className="relative flex min-h-0 w-full flex-1 flex-col"
        initial={false}
        animate={{ scale: open || reduce ? 1 : 0.96 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26 }}
      >
        <MarketStage className="min-h-0 flex-1" backdrop={ART.questionBg}>
          <MarketQuestion />
        </MarketStage>
      </motion.div>
    </motion.div>
  )
}

/** 진행자 창과 연결이 끊겼을 때 구석에 뜨는 작은 표시 */
function WaitingBadge() {
  const reduce = useReducedMotion()
  return (
    <motion.p
      role="status"
      className="px-frame px-frame-soft fixed bottom-8 right-8 z-[70] inline-flex items-center gap-3 bg-night-800/95 px-5 py-3 font-pixel pixel-crisp text-lg text-mist-300"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      // 처음 연결되는 짧은 순간에 깜빡이지 않도록 조금 늦게 띄운다
      transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : 1.2 }}
    >
      <span aria-hidden className="size-3 shrink-0 animate-blink bg-gold-400" />
      진행자 화면을 기다리는 중…
    </motion.p>
  )
}

/** 첫 클릭 받기: 전체 화면 + 이 창에서 소리 재생 허용 */
function ArmOverlay({ connected, onArm }: { connected: boolean; onArm: () => void }) {
  const reduce = useReducedMotion()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const helpId = useId()
  const titleId = useId()

  useEffect(() => {
    buttonRef.current?.focus()
  }, [])

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-10 overflow-y-auto bg-night-950/95 px-6 py-10 text-center"
      initial={false}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.4 }}
    >
      <div className="flex items-end gap-6 sm:gap-8">
        <PixelSprite sprite={SPRITES.santa} scale={6} fps={2} />
        <PixelSprite sprite={SPRITES.tree} scale={5} fps={2} />
        <PixelSprite sprite={SPRITES.rudolph} scale={5} fps={3} flip />
      </div>

      <div>
        <p className="text-lg font-medium tracking-[0.35em] text-gold-400">CHRISTMAS EDITION</p>
        <h2 id={titleId} className="mt-3 font-pixel pixel-crisp text-6xl leading-tight text-logo">
          인트로 퀴즈
        </h2>
      </div>

      <button
        ref={buttonRef}
        type="button"
        onClick={onArm}
        aria-describedby={helpId}
        className="px-frame px-frame-thick min-h-24 bg-gold-400 px-14 py-6 font-pixel pixel-crisp text-4xl leading-none text-night-900 transition-colors [--px-c:var(--color-gold-400)] hover:bg-gold-300 hover:[--px-c:var(--color-gold-300)] focus-visible:outline-cream focus-visible:outline-offset-8 active:translate-y-px"
      >
        클릭해서 시작
      </button>

      <div className="flex flex-col items-center gap-4">
        <p id={helpId} className="text-2xl text-mist-300">
          모니터로 옮긴 뒤 눌러 주세요
        </p>
        <p role="status" className="inline-flex items-center gap-3 font-pixel pixel-crisp text-lg text-mist-300">
          <span
            aria-hidden
            className={`size-3 shrink-0 ${connected ? 'bg-pine-300' : 'animate-blink bg-gold-400'}`}
          />
          {connected ? '진행자 화면과 연결됐어요' : '진행자 화면을 기다리는 중…'}
        </p>
      </div>
    </motion.div>
  )
}
