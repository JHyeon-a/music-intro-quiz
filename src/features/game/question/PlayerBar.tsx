import { useId } from 'react'
import { formatTime } from '../../../lib/time'
import { PauseIcon, PlayIcon } from './pixelIcons'
import { useSeekBar } from './useSeekBar'

export interface PlayerBarProps {
  /** 곡의 인트로 시작 지점 (초) — 재생바에 골드 표시 */
  songStart: number
  /** 플레이어가 준비되지 않았거나 재생할 수 없을 때 */
  disabled: boolean
  /** 진행자 화면용 큰 크기 */
  big?: boolean
  /** 재생/일시정지 버튼 (점수 처리는 부모가 store 액션으로) */
  onToggle(): void
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))

/** 네모 재생 버튼 + 탐색 막대 (아래에 현재 시간 · 시작 지점 · 전체 길이) */
export function PlayerBar({ songStart, disabled, big = false, onToggle }: PlayerBarProps) {
  const { value, max, duration, playing, onPointerDown, onChange } = useSeekBar(songStart, disabled)
  const startId = useId()
  const thumb = big ? 20 : 16
  /** 막대 위 비율 p 지점의 가로 위치 (네이티브 손잡이 중심과 맞춘다) */
  const at = (p: number) => `calc(${p * 100}% + ${(0.5 - p) * thumb}px)`
  const p = clamp01(value / max)
  const sp = clamp01(songStart / max)
  const timeText = `font-pixel pixel-crisp tabular-nums leading-none ${big ? 'text-base' : 'text-sm'}`

  return (
    <div className={`flex items-center ${big ? 'gap-4' : 'gap-3'} ${disabled ? 'opacity-50' : ''}`}>
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={playing ? '일시정지' : '재생'}
        className={`px-frame grid shrink-0 place-items-center bg-gold-400 text-night-900 transition-transform duration-100 [--px-c:var(--color-gold-400)] hover:bg-gold-300 hover:[--px-c:var(--color-gold-300)] active:translate-y-px disabled:pointer-events-none ${
          big ? 'size-14' : 'size-12'
        }`}
      >
        {playing ? <PauseIcon scale={big ? 3 : 2} /> : <PlayIcon scale={big ? 3 : 2} />}
      </button>

      <div className="min-w-0 flex-1">
        <div className={`relative flex items-center ${big ? 'h-9' : 'h-8'}`}>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 bg-night-500 ${big ? 'h-3' : 'h-2'}`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 bg-berry-300 ${big ? 'h-3' : 'h-2'}`}
            style={{ width: at(p) }}
          />
          {duration > 0 && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 w-1 -translate-x-1/2 -translate-y-1/2 bg-gold-400 ${
                big ? 'h-7' : 'h-5'
              }`}
              style={{ left: at(sp) }}
            />
          )}
          <input
            type="range"
            min={0}
            max={max}
            step={1}
            value={value}
            disabled={disabled}
            onPointerDown={onPointerDown}
            onChange={onChange}
            aria-label="재생 위치"
            aria-valuetext={`${formatTime(value)} / ${formatTime(duration)}`}
            aria-describedby={startId}
            className={[
              'relative h-full w-full cursor-pointer appearance-none bg-transparent disabled:cursor-default',
              '[&::-webkit-slider-runnable-track]:bg-transparent',
              '[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-none [&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:bg-cream [&::-webkit-slider-thumb]:shadow-[0_0_0_2px_var(--color-night-950)]',
              '[&::-moz-range-track]:bg-transparent',
              '[&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-cream [&::-moz-range-thumb]:shadow-[0_0_0_2px_var(--color-night-950)]',
              big
                ? '[&::-webkit-slider-thumb]:size-5 [&::-moz-range-thumb]:size-5'
                : '[&::-webkit-slider-thumb]:size-4 [&::-moz-range-thumb]:size-4',
            ].join(' ')}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-3">
          <span className={`${timeText} text-cream`}>{formatTime(value)}</span>
          <span id={startId} className="flex min-w-0 items-center gap-1.5 truncate text-xs text-mist-300">
            <span aria-hidden="true" className="inline-block h-2.5 w-1 shrink-0 bg-gold-400" />
            시작 {formatTime(songStart)}
          </span>
          <span className={`${timeText} text-mist-300`}>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  )
}
