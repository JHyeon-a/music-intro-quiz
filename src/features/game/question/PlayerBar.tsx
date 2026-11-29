import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { formatTime } from '../../../lib/time'
import { useGame } from '../../../store/game'
import { usePlayerStatus } from '../../../store/playerStatus'
import { PauseIcon, PlayIcon } from './pixelIcons'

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

/**
 * 네모 재생 버튼 + 탐색 막대 (아래에 현재 시간 · 시작 지점 · 전체 길이).
 * 막대를 끄는 동안은 끄는 위치를 보여주고, 손을 떼면 그 위치로 이동한다 (키보드는 바로 이동).
 */
export function PlayerBar({ songStart, disabled, big = false, onToggle }: PlayerBarProps) {
  const time = usePlayerStatus((s) => s.time)
  const duration = usePlayerStatus((s) => s.duration)
  const state = usePlayerStatus((s) => s.state)
  const playing = state === 'playing' || state === 'buffering'
  const startId = useId()

  const [drag, setDrag] = useState<number | null>(null)
  /** 방금 이동한 위치. 플레이어 상태가 따라올 때까지 잠깐 이 값을 보여준다. */
  const [pending, setPending] = useState<number | null>(null)
  const dragging = useRef(false)
  const moved = useRef(false)
  const dragValue = useRef(0)
  const removeListeners = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (pending == null) return
    const t = window.setTimeout(() => setPending(null), 1000)
    return () => window.clearTimeout(t)
  }, [pending])

  useEffect(() => () => removeListeners.current?.(), [])

  const commit = (v: number) => {
    setDrag(null)
    setPending(v)
    useGame.getState().seekTo(v)
  }

  const onPointerDown = () => {
    if (disabled) return
    removeListeners.current?.()
    dragging.current = true
    moved.current = false
    const end = () => {
      cleanup()
      dragging.current = false
      if (moved.current) commit(dragValue.current)
      else setDrag(null)
    }
    const cleanup = () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      removeListeners.current = null
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    removeListeners.current = cleanup
  }

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.currentTarget.value)
    if (!Number.isFinite(v)) return
    dragValue.current = v
    if (dragging.current) {
      moved.current = true
      setDrag(v)
    } else {
      commit(v)
    }
  }

  const caughtUp = pending != null && Math.abs(time - pending) < 1.5
  const shown = drag ?? (pending != null && !caughtUp ? pending : time)
  const max = duration > 0 ? duration : Math.max(60, songStart + 60)
  const value = Math.min(max, Math.max(0, shown))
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
