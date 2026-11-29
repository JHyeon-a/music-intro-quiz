import { useId } from 'react'
import { PixelSprite, SPRITES, WRAP_COLORS } from '../../../components/pixel'
import { usePlayerStatus } from '../../../store/playerStatus'
import { useQuestionView } from './useQuestionView'

/** 진행자만 보는 정답 카드 (진행자 화면). 게임 화면(TV)에는 정답 공개 전까지 안 보인다. */
export function AnswerCard() {
  const { open, view } = useQuestionView()
  const ready = usePlayerStatus((s) => s.ready)
  const ytTitle = usePlayerStatus((s) => s.title)
  const ytVideoId = usePlayerStatus((s) => s.videoId)
  const titleId = useId()

  if (!open || !view) {
    return (
      <section
        aria-labelledby={titleId}
        className="px-frame px-frame-soft flex flex-col items-center gap-3 bg-night-800 px-6 py-8 text-center"
      >
        <PixelSprite sprite={SPRITES.gift} colors={WRAP_COLORS.night} scale={4} className="animate-float" />
        <h2 id={titleId} className="font-pixel pixel-crisp text-lg text-gold-400">
          정답
        </h2>
        <p className="text-sm text-mist-300">게임판에서 칸을 고르면 여기에 정답이 나와요.</p>
      </section>
    )
  }

  const { song, q } = view
  const hint = !song
    ? '곡 정보를 찾을 수 없어요.'
    : !ready
      ? '플레이어 연결을 기다리고 있어요…'
      : ytVideoId !== song.videoId || !ytTitle
        ? '영상 정보를 불러오고 있어요…'
        : ytTitle

  return (
    <section aria-labelledby={titleId} className="px-frame flex min-w-0 flex-col bg-night-800 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="font-pixel pixel-crisp text-lg text-gold-400">
          정답
        </h2>
        <span
          className={`px-2.5 py-1.5 font-pixel pixel-crisp text-xs leading-none ${
            q.revealed ? 'bg-pine-500 text-cream' : 'bg-night-700 text-mist-300'
          }`}
        >
          {q.revealed ? '게임 화면에 공개됨' : '게임 화면에선 가려짐'}
        </span>
      </div>

      <p className="mt-4 font-pixel pixel-crisp text-[clamp(1.75rem,3vw,2.75rem)] font-bold leading-tight text-cream text-balance break-keep">
        {song?.title ?? '알 수 없는 곡'}
      </p>
      {song?.artist && (
        <p className="mt-2 font-pixel pixel-crisp text-xl leading-tight text-gold-400 break-keep">{song.artist}</p>
      )}
      <p className="mt-3 font-pixel pixel-crisp text-sm text-mist-300">{view.category}</p>

      <div className="mt-5 bg-night-900 px-3.5 py-3">
        <p className="text-xs font-semibold text-mist-400">유튜브 영상 제목</p>
        <p className="mt-1 break-words text-sm leading-relaxed text-mist-300">{hint}</p>
      </div>

      <p className="mt-4 text-sm text-mist-400">
        {q.revealed ? '게임 화면에도 정답이 공개됐어요.' : '게임 화면에는 정답 공개 전까지 안 보여요.'}
      </p>
    </section>
  )
}
