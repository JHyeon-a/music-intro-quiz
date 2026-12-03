import type { CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PixelSnow } from '../../../components/fx'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { pixelSteps } from './pixelEase'
import { PlayingScene } from './scenes/PlayingScene'
import { usePlayingScene } from './scenes/usePlayingScene'

/**
 * 선물 상자 그림을 16×18 칸 안에 겹친다.
 * 닫힌 상자(16×16)는 아래에 붙이고, 열린 상자(16×12) 위 2줄에 뚜껑(16×6)이 걸친다.
 */
const GIFT_CLOSED: CSSProperties = { position: 'absolute', left: 0, top: '11.111%', width: '100%', height: '88.889%' }
const GIFT_BOX: CSSProperties = { position: 'absolute', left: 0, top: '33.333%', width: '100%', height: '66.667%' }
const GIFT_LID: CSSProperties = { position: 'absolute', left: 0, top: '11.111%', width: '100%', height: '33.333%' }
const FILL: CSSProperties = { width: '100%', height: '100%' }

/** 뚜껑이 튀어 오른 뒤(약 0.4초) 덮개가 내려가기 시작하는 시각 */
const COVER_DELAY = 0.85

interface GiftCoverProps {
  revealed: boolean
  /** 노래가 나오는 중이면 선물 상자 대신 크리스마스 장면 (재생할 때마다 랜덤) */
  playing: boolean
  /** 문제 번호: 문제마다 처음 나오는 장면을 바꾼다 */
  seed: number
  audience: boolean
  errorMsg: string
  missing: boolean
  /** 뒷배경 클래스 (기본 밤하늘 남색, 마켓 무대는 팀 표지판 나무) */
  backdropClass?: string
}

/**
 * 정답 공개 전 영상을 가리는 선물 상자. 노래가 나오는 동안은 크리스마스 장면이 대신 나오고,
 * 공개되면 뚜껑이 튀어 날아가고 덮개가 내려간다.
 */
export function GiftCover({
  revealed,
  playing,
  seed,
  audience,
  errorMsg,
  missing,
  backdropClass = 'bg-night-800',
}: GiftCoverProps) {
  const reduce = useReducedMotion()
  const message = missing ? '곡 정보를 찾을 수 없어요. 다른 곡을 뽑아 주세요.' : errorMsg
  const scene = usePlayingScene(playing && !revealed && !message, seed)

  return (
    <motion.div
      aria-hidden="true"
      className={`absolute inset-0 flex flex-col items-center justify-center gap-[2.5cqw] overflow-hidden ${backdropClass}`}
      initial={false}
      animate={revealed ? (reduce ? { opacity: 0 } : { y: '100%' }) : { y: '0%', opacity: 1 }}
      transition={
        revealed && !reduce ? { delay: COVER_DELAY, duration: 0.45, ease: pixelSteps(8) } : { duration: reduce ? 0.2 : 0 }
      }
      style={{ pointerEvents: revealed ? 'none' : undefined }}
    >
      {/* 노래 장면은 밤하늘 그림이라 뒷배경이 나무여도 남색 밤하늘 위에 그린다 (눈은 그 위로 내린다) */}
      <AnimatePresence>
        {scene != null && (
          <motion.div
            key="night"
            className="absolute inset-0 bg-night-800"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
          />
        )}
      </AnimatePresence>

      <PixelSnow count={audience ? 36 : 24} />

      <AnimatePresence>
        {scene != null && (
          <motion.div
            key={`scene-${scene}`}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
          >
            <PlayingScene index={scene} />
          </motion.div>
        )}
      </AnimatePresence>

      {!message && scene == null && (
        <motion.span
          className="relative font-pixel pixel-crisp text-[10cqw] leading-none text-gold-400"
          initial={false}
          animate={revealed ? { opacity: 0, scale: 0.5 } : { opacity: 1, scale: 1 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
        >
          ?
        </motion.span>
      )}

      <div className={`relative aspect-[16/18] ${message ? 'h-[36%]' : 'h-[44%]'} ${scene != null ? 'invisible' : ''}`}>
        {!revealed ? (
          <div className="absolute inset-0 animate-float">
            <PixelSprite sprite={SPRITES.gift} colors={WRAP_COLORS.berry} style={GIFT_CLOSED} />
          </div>
        ) : (
          <>
            <PixelSprite sprite={SPRITES.giftOpen} colors={WRAP_COLORS.berry} style={GIFT_BOX} />
            {!reduce && (
              <motion.div
                style={GIFT_LID}
                initial={{ y: '0%', x: '0%', rotate: 0, opacity: 1 }}
                animate={{
                  y: ['0%', '-90%', '-115%', '-420%'],
                  x: ['0%', '0%', '10%', '80%'],
                  rotate: [0, -6, -10, -32],
                  opacity: [1, 1, 1, 0],
                }}
                transition={{ duration: 1.1, times: [0, 0.22, 0.38, 1], ease: 'easeOut' }}
              >
                <PixelSprite sprite={SPRITES.giftLid} colors={WRAP_COLORS.berry} style={FILL} />
              </motion.div>
            )}
          </>
        )}
      </div>

      {message && (
        <p className="relative max-w-[80%] bg-berry-700 px-[2.5cqw] py-[1.4cqw] text-center text-[max(0.8125rem,2cqw)] font-semibold leading-snug text-cream">
          {message}
        </p>
      )}
    </motion.div>
  )
}
