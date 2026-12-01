import { useRef } from 'react'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { PixelButton } from '../../components/ui'
import { formatTime } from '../../lib/time'
import { YT_LOAD_ERROR, youTubeErrorMessage } from '../../lib/youtube'
import { PixelIcon } from './icons'
import type { PreviewPlayerApi } from './usePreviewPlayer'

export interface PreviewPlayerProps {
  preview: PreviewPlayerApi
  videoId: string | null
  /** 시작 지점 (초) */
  start: number
  /** 재생 버튼 길이(초), 짧은 것부터 */
  clipSeconds: number[]
  /** 하이라이트 지점과 길이 (넣었을 때만, 미리듣기 중 표시용) */
  highlight?: { at: number; seconds: number } | null
}

const BTN = 'min-h-11 grow basis-28'

/** 16:9 미리보기 + 재생 버튼 줄 */
export function PreviewPlayer({ preview, videoId, start, clipSeconds, highlight }: PreviewPlayerProps) {
  const { status, loadFailed } = preview
  const clipsRef = useRef<HTMLDivElement>(null)
  const playing = status.state === 'playing' || status.state === 'buffering'
  const clipEnd = status.clipEnd
  const clipIndex = clipEnd != null ? clipSeconds.findIndex((sec) => Math.abs(clipEnd - start - sec) < 0.05) : -1
  const highlightOn = !!highlight && clipEnd != null && Math.abs(clipEnd - highlight.at - highlight.seconds) < 0.05
  const errorText = youTubeErrorMessage(loadFailed ? YT_LOAD_ERROR : status.error)
  const stateLabel = !status.ready
    ? '영상을 불러오는 중이에요'
    : playing
      ? clipIndex >= 0
        ? `${clipSeconds[clipIndex]}초 미리듣기 중`
        : highlightOn
          ? '하이라이트 미리듣기 중'
          : '재생 중'
      : status.state === 'ended'
        ? '끝까지 재생했어요'
        : '멈춤'
  const lateStart = status.duration > 0 && start >= status.duration

  return (
    <div className="flex flex-col gap-3">
      <div className="px-frame px-frame-thin px-frame-mist relative aspect-video w-full overflow-hidden bg-night-950">
        {/* 유튜브 iframe 자리 — YTController가 직접 채우므로 React 자식을 두지 않는다 */}
        <div ref={preview.hostRef} className="absolute inset-0" />
        {!videoId && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-night-950 px-6 text-center">
            <PixelSprite sprite={SPRITES.rudolphHead} scale={4} fps={2} />
            <p className="text-sm text-mist-300">유튜브 링크를 넣으면 여기서 미리 들어 볼 수 있어요.</p>
          </div>
        )}
      </div>

      {videoId && !errorText && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <span className="text-mist-300">{stateLabel}</span>
          {status.ready && (
            <span className="font-pixel pixel-crisp tabular-nums text-cream">
              {formatTime(status.time)} / {formatTime(status.duration)}
            </span>
          )}
        </div>
      )}

      {videoId && errorText && (
        <div
          role="alert"
          className="px-frame px-frame-thin px-frame-berry flex flex-wrap items-center gap-x-3 gap-y-2 bg-berry-700 px-3 py-2 text-sm text-cream"
        >
          <PixelIcon name="alert" className="shrink-0" />
          <span className="min-w-0 flex-1">{errorText}</span>
          {loadFailed && (
            <PixelButton
              size="sm"
              className="min-h-9"
              onClick={() => {
                preview.retry()
                // 이 버튼은 곧 사라지므로 포커스를 미리듣기 버튼으로 옮겨 둔다
                clipsRef.current?.querySelector('button')?.focus()
              }}
            >
              다시 시도
            </PixelButton>
          )}
        </div>
      )}

      {lateStart && (
        <p className="flex items-start gap-2 text-sm text-gold-300">
          <PixelIcon name="alert" className="mt-0.5 shrink-0" />
          시작 지점이 영상 길이({formatTime(status.duration)})보다 뒤예요.
        </p>
      )}

      <div ref={clipsRef} className="flex flex-wrap gap-3" role="group" aria-label="미리듣기">
        {clipSeconds.map((seconds, i) => (
          <PixelButton
            key={`${seconds}-${i}`}
            size="sm"
            pixel
            className={BTN}
            disabled={!videoId}
            active={playing && clipIndex === i}
            aria-pressed={undefined}
            onClick={() => preview.playClip(seconds)}
          >
            <PixelIcon name="play" />
            {seconds}초 미리듣기
          </PixelButton>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <PixelButton
          size="sm"
          pixel
          className={BTN}
          disabled={!videoId}
          active={playing && clipEnd == null}
          aria-pressed={undefined}
          onClick={preview.playFull}
        >
          <PixelIcon name="play" />
          전곡 재생
        </PixelButton>
        <PixelButton size="sm" pixel className={BTN} disabled={!videoId} onClick={preview.stop}>
          <PixelIcon name="stop" />
          정지
        </PixelButton>
      </div>
    </div>
  )
}
