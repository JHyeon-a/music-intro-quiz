import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { burstConfetti, PixelSnow } from '../../../components/fx'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { youTubeErrorMessage } from '../../../lib/youtube'
import { usePlayerStatus } from '../../../store/playerStatus'
import { useScoreVisibility } from '../useScoreVisibility'
import { skipDraw } from './draw'
import { LotteryDraw } from './LotteryDraw'
import { PlayerSlot } from './PlayerSlot'
import { pixelSteps } from './pixelEase'
import { PlayingScene } from './scenes/PlayingScene'
import { usePlayingScene } from './scenes/usePlayingScene'
import { useQuestionView, type QuestionView } from './useQuestionView'

export interface QuestionStageProps {
  /** single: 한 화면 모드 문제 창 안, audience: 게임 화면 창(TV) 전체 */
  variant: 'single' | 'audience'
}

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

/**
 * 문제 창의 보이는 부분: 칸 이름, 점수, 영상(정답 공개 전에는 선물 상자로 가림), 정답, 결과.
 * PlayerSlot은 문제가 없어도 항상 마운트해 둔다 (닫혀 있으면 화면만 숨긴다).
 */
export function QuestionStage({ variant }: QuestionStageProps) {
  const { open, view } = useQuestionView()
  const audience = variant === 'audience'
  const boxRef = useRef<HTMLDivElement>(null)
  // 점수를 숨기는 설정이면 "맞히면 100점"·"+100점" 대신 맞힌 팀만 알린다
  const showPoints = useScoreVisibility() === 'all'
  useRevealConfetti(open, view, boxRef, audience)

  return (
    <div
      className={[
        'relative flex min-w-0 flex-col',
        audience ? 'h-dvh max-h-full w-full gap-[2.2vh] px-[4vw] py-[3.5vh]' : 'gap-4',
        open
          ? 'visible opacity-100 transition-opacity duration-200'
          : 'invisible opacity-0 transition-[opacity,visibility] duration-200',
      ].join(' ')}
      aria-hidden={open ? undefined : true}
    >
      <StageHeader view={view} audience={audience} showPoints={showPoints} />
      {audience ? (
        <div className="relative grid min-h-0 flex-1 place-items-center [container-type:size]">
          <VideoBox
            view={view}
            open={open}
            audience
            showPoints={showPoints}
            boxRef={boxRef}
            style={{ width: 'min(calc(100cqw - 8px), calc((100cqh - 8px) * 16 / 9))' }}
          />
        </div>
      ) : (
        <VideoBox view={view} open={open} audience={false} showPoints={showPoints} boxRef={boxRef} />
      )}
      <AnswerArea view={view} audience={audience} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 정답 공개 꽃가루                                                      */
/* ------------------------------------------------------------------ */

/** 문제마다(seq) 정답이 공개되는 순간 한 번만 꽃가루를 터뜨린다 (화면 효과라 관객 창에서도 괜찮다) */
function useRevealConfetti(
  open: boolean,
  view: QuestionView | null,
  boxRef: RefObject<HTMLDivElement | null>,
  audience: boolean,
) {
  const reduce = useReducedMotion()
  const seq = view?.q.seq ?? -1
  const revealed = !!view?.q.revealed
  // 처음 그릴 때 이미 공개된 문제(새로고침 등)는 다시 터뜨리지 않는다
  const firedFor = useRef(revealed ? seq : -1)

  useEffect(() => {
    if (!open || !revealed || firedFor.current === seq) return
    if (reduce) {
      firedFor.current = seq
      return
    }
    const t = window.setTimeout(() => {
      firedFor.current = seq
      const r = boxRef.current?.getBoundingClientRect()
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      burstConfetti({
        x: r ? (r.left + r.width / 2) / w : 0.5,
        y: r ? (r.top + r.height * 0.42) / h : 0.4,
        power: audience ? 1.5 : 1,
      })
    }, 380)
    return () => window.clearTimeout(t)
  }, [open, revealed, seq, reduce, audience, boxRef])
}

/* ------------------------------------------------------------------ */
/* 머리줄: 칸 이름 + 점수                                                 */
/* ------------------------------------------------------------------ */

function StageHeader({ view, audience, showPoints }: { view: QuestionView | null; audience: boolean; showPoints: boolean }) {
  return (
    <div className={`flex items-end justify-between ${audience ? 'gap-[3vw]' : 'gap-4'}`}>
      <div className="min-w-0">
        <p
          className={`font-pixel pixel-crisp leading-tight text-cream break-keep ${
            audience ? 'text-[min(5vh,3.4vw)]' : 'text-lg sm:text-xl'
          }`}
        >
          {view ? (
            <>
              {view.genre} <span className="text-mist-400">·</span> {view.era}
              {view.number > 0 && (
                <>
                  {' '}
                  <span className="text-mist-400">·</span>{' '}
                  {/* 공 뽑기 중에는 번호를 가린다 (공이 나오면 공개) */}
                  <span className="text-gold-400">{view.draw ? '?' : view.number}번</span>
                </>
              )}
            </>
          ) : (
            ' '
          )}
        </p>
        {audience && view && <ClipLadder view={view} />}
      </div>
      {showPoints && <PointsBlock view={view} audience={audience} />}
    </div>
  )
}

/** 게임 화면(TV): 몇 초까지 들었는지 표시 */
function ClipLadder({ view }: { view: QuestionView }) {
  return (
    <ol className="mt-[1.4vh] flex flex-wrap gap-[0.8vw]" aria-label="듣기 단계">
      {view.clipSeconds.map((seconds, i) => {
        const heard = i <= view.q.tier
        return (
          <li
            key={`${seconds}-${i}`}
            className={`px-[1vw] py-[0.7vh] font-pixel pixel-crisp text-[min(2.4vh,1.6vw)] leading-none ${
              heard ? 'bg-berry-500 text-cream' : 'bg-night-700 text-mist-300'
            }`}
          >
            {seconds}초{heard ? ' ✓' : ''}
          </li>
        )
      })}
    </ol>
  )
}

function PointsBlock({ view, audience }: { view: QuestionView | null; audience: boolean }) {
  const reduce = useReducedMotion()
  const result = view?.q.result ?? null
  const none = result?.teamId === 'none'
  const label = !view ? ' ' : result ? (none ? '이번 문제' : `${view.winnerName} 획득`) : '맞히면'
  const value = !view ? ' ' : result ? (none ? '0점' : `+${result.points}점`) : `${view.points}점`

  return (
    <div className="flex min-w-0 shrink-0 flex-col items-end">
      <p
        className={`max-w-[14em] truncate font-pixel pixel-crisp ${
          audience ? 'text-[min(2.6vh,1.8vw)] text-mist-300' : 'text-xs text-mist-300'
        }`}
      >
        {label}
      </p>
      <motion.p
        key={value}
        initial={reduce ? false : { y: '-40%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: pixelSteps(4) }}
        className={`font-pixel pixel-crisp leading-none tabular-nums ${none ? 'text-mist-300' : 'text-gold-400'} ${
          audience ? 'mt-[0.6vh] text-[min(11vh,7vw)]' : 'mt-1 text-4xl sm:text-5xl'
        }`}
      >
        {value}
      </motion.p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 영상 상자: 플레이어 + 선물 상자 덮개 + 결과                             */
/* ------------------------------------------------------------------ */

interface VideoBoxProps {
  view: QuestionView | null
  open: boolean
  audience: boolean
  /** 결과에 받은 점수를 쓸지 (점수를 숨기는 설정이면 "정답!"만) */
  showPoints: boolean
  boxRef: RefObject<HTMLDivElement | null>
  style?: CSSProperties
}

function VideoBox({ view, open, audience, showPoints, boxRef, style }: VideoBoxProps) {
  const error = usePlayerStatus((s) => s.error)
  const statusVideoId = usePlayerStatus((s) => s.videoId)
  const playState = usePlayerStatus((s) => s.state)
  const song = view?.song ?? null
  const errorMsg =
    error != null && song && (statusVideoId == null || statusVideoId === song.videoId) ? youTubeErrorMessage(error) : ''
  const revealed = !!view?.q.revealed
  /** 이 문제의 노래가 지금 나오는 중 (선물 상자 자리에 크리스마스 장면을 띄운다) */
  const playing =
    open && !!song && statusVideoId === song.videoId && (playState === 'playing' || playState === 'buffering')

  return (
    <div
      ref={boxRef}
      className={`@container px-frame px-frame-soft relative aspect-video overflow-hidden bg-night-950 ${
        audience ? '' : 'w-full'
      }`}
      style={style}
    >
      {/* 플레이어는 늘 그 자리에. 클릭·포커스·화면 낭독기가 영상(제목 링크 등)에 닿지 않게 inert로 막는다. */}
      <div inert aria-hidden="true" className="absolute inset-0">
        <PlayerSlot />
      </div>

      <GiftCover
        key={view?.q.seq ?? 0}
        revealed={revealed}
        playing={playing}
        seed={view?.q.seq ?? 0}
        audience={audience}
        errorMsg={errorMsg}
        missing={!!view && !song}
      />

      {/* 칸에 곡이 여러 개면 먼저 공 뽑기 (한 화면 모드는 눌러서 건너뛸 수 있다) */}
      <AnimatePresence>
        {open && view?.draw && (
          <LotteryDraw
            key={view.q.seq}
            draw={view.draw}
            seed={view.q.seq}
            audience={audience}
            onSkip={audience ? undefined : skipDraw}
          />
        )}
      </AnimatePresence>

      {revealed && errorMsg && (
        <p className="absolute inset-x-0 top-0 bg-berry-700 px-[3%] py-[1.6%] text-center text-[max(0.8125rem,1.8cqw)] font-semibold text-cream">
          {errorMsg}
        </p>
      )}

      <ResultBanner view={view} open={open} showPoints={showPoints} />
    </div>
  )
}

interface GiftCoverProps {
  revealed: boolean
  /** 노래가 나오는 중이면 선물 상자 대신 크리스마스 장면 (재생할 때마다 랜덤) */
  playing: boolean
  /** 문제 번호: 문제마다 처음 나오는 장면을 바꾼다 */
  seed: number
  audience: boolean
  errorMsg: string
  missing: boolean
}

/**
 * 정답 공개 전 영상을 가리는 선물 상자. 노래가 나오는 동안은 크리스마스 장면이 대신 나오고,
 * 공개되면 뚜껑이 튀어 날아가고 덮개가 내려간다.
 */
function GiftCover({ revealed, playing, seed, audience, errorMsg, missing }: GiftCoverProps) {
  const reduce = useReducedMotion()
  const message = missing ? '곡 정보를 찾을 수 없어요. 다른 곡을 뽑아 주세요.' : errorMsg
  const scene = usePlayingScene(playing && !revealed && !message, seed)

  return (
    <motion.div
      aria-hidden="true"
      className="absolute inset-0 flex flex-col items-center justify-center gap-[2.5cqw] overflow-hidden bg-night-800"
      initial={false}
      animate={revealed ? (reduce ? { opacity: 0 } : { y: '100%' }) : { y: '0%', opacity: 1 }}
      transition={
        revealed && !reduce ? { delay: COVER_DELAY, duration: 0.45, ease: pixelSteps(8) } : { duration: reduce ? 0.2 : 0 }
      }
      style={{ pointerEvents: revealed ? 'none' : undefined }}
    >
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

/** "1팀 +100점!" (점수를 숨기면 "1팀 정답!") / "아무도 못 맞혔어요" */
function ResultBanner({ view, open, showPoints }: { view: QuestionView | null; open: boolean; showPoints: boolean }) {
  const reduce = useReducedMotion()
  const result = open ? (view?.q.result ?? null) : null

  return (
    <AnimatePresence>
      {view && result && (
        <motion.div
          key={view.q.seq}
          className="pointer-events-none absolute inset-x-0 bottom-[7%] flex justify-center px-[4%]"
          initial={reduce ? { opacity: 0 } : { y: '40%', scale: 0.6, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 520, damping: 22, delay: 0.35 }}
        >
          {result.teamId !== 'none' ? (
            <p className="px-frame px-frame-thick max-w-full truncate bg-berry-500 px-[3cqw] py-[1.6cqw] font-pixel pixel-crisp text-[max(1.25rem,4.4cqw)] leading-none text-cream [--px-c:var(--color-gold-400)]">
              {view.winnerName}{' '}
              <span className="text-gold-300">{showPoints ? `+${result.points}점!` : '정답!'}</span>
            </p>
          ) : (
            <p className="px-frame px-frame-mist flex max-w-full items-center gap-[1.6cqw] bg-night-700 px-[3cqw] py-[1.2cqw] font-pixel pixel-crisp text-[max(1.125rem,3.6cqw)] leading-none text-cream">
              <PixelSprite sprite={SPRITES.snowman} style={{ width: '1.2em', height: '1.5em' }} />
              아무도 못 맞혔어요
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ------------------------------------------------------------------ */
/* 정답 / 듣는 중                                                        */
/* ------------------------------------------------------------------ */

/**
 * 게임 화면(TV)의 곡 제목 크기: 길수록 작게. 두 줄까지만 보이고 넘치면 말줄임
 * (정답 칸이 커지면 위 영상 상자가 그만큼 줄어든다).
 */
function audienceTitleSize(title: string): string {
  const n = [...title].length
  if (n <= 14) return 'text-[min(7.5vh,5vw)]'
  if (n <= 28) return 'text-[min(6vh,4vw)]'
  return 'text-[min(4.8vh,3.2vw)]'
}

function AnswerArea({ view, audience }: { view: QuestionView | null; audience: boolean }) {
  const reduce = useReducedMotion()
  const revealed = !!view?.q.revealed
  const song = view?.song ?? null

  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        audience ? 'min-h-[19vh] shrink-0' : 'min-h-[6.5rem]'
      }`}
      aria-live={audience ? undefined : 'polite'}
    >
      {view && revealed ? (
        <motion.div
          key={`answer-${view.q.seq}`}
          className="flex max-w-full flex-col items-center"
          initial={reduce ? { opacity: 0 } : { scale: 0.5, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={
            reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 520, damping: 18, delay: 0.55 }
          }
        >
          <p
            className={`max-w-full font-pixel pixel-crisp font-bold leading-tight text-cream text-balance break-keep ${
              audience ? `line-clamp-2 ${audienceTitleSize(song?.title ?? '')}` : 'text-[clamp(1.5rem,3.2vw,2.25rem)]'
            }`}
          >
            {song?.title ?? '알 수 없는 곡'}
          </p>
          {song?.artist && (
            <p
              className={`max-w-full font-pixel pixel-crisp leading-tight text-gold-400 break-keep ${
                audience ? 'mt-[1.2vh] line-clamp-1 text-[min(4.2vh,3vw)]' : 'mt-2 text-lg'
              }`}
            >
              {song.artist}
            </p>
          )}
        </motion.div>
      ) : (
        <div className="flex flex-col items-center">
          <p
            className={`font-pixel pixel-crisp leading-tight text-mist-300 ${
              audience ? 'text-[min(5vh,3.5vw)]' : 'text-lg'
            }`}
          >
            {view?.draw ? '몇 번 곡이 나올까요?' : '어떤 노래일까요?'}
          </p>
          <Listening audience={audience} />
        </div>
      )}
    </div>
  )
}

/** 재생 중이면 이퀄라이저와 남은 초를 보여준다 */
function Listening({ audience }: { audience: boolean }) {
  const state = usePlayerStatus((s) => s.state)
  const time = usePlayerStatus((s) => s.time)
  const clipEnd = usePlayerStatus((s) => s.clipEnd)
  const playing = state === 'playing' || state === 'buffering'
  const left = playing && clipEnd != null ? Math.max(0, Math.ceil(clipEnd - time)) : null

  return (
    <div
      className={`flex items-center gap-3 font-pixel pixel-crisp text-gold-300 ${
        audience ? 'mt-[1.6vh] h-[4.5vh] text-[min(3.4vh,2.4vw)]' : 'mt-2 h-7 text-base'
      }`}
    >
      {playing && (
        <>
          <Equalizer />
          <span className="tabular-nums">{left != null ? `${left}초` : '듣는 중'}</span>
        </>
      )}
    </div>
  )
}

function Equalizer() {
  const reduce = useReducedMotion()
  return (
    <span className="inline-flex h-[1em] items-end gap-[0.16em]" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <motion.span
          key={i}
          className="block h-full w-[0.26em] origin-bottom bg-gold-400"
          initial={false}
          animate={reduce ? { scaleY: 0.6 } : { scaleY: [0.3, 1, 0.5, 0.85, 0.3] }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.8 + i * 0.13, repeat: Infinity, ease: pixelSteps(2), delay: i * 0.08 }
          }
        />
      ))}
    </span>
  )
}
