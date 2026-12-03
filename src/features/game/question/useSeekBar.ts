import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useGame } from '../../../store/game'
import { usePlayerStatus } from '../../../store/playerStatus'

export interface SeekBar {
  /** 막대에 보여 줄 위치 (끄는 중이면 끄는 위치) */
  value: number
  /** 막대 끝 (곡 길이를 모르면 넉넉하게) */
  max: number
  duration: number
  playing: boolean
  /** <input type="range">에 그대로 */
  onPointerDown(): void
  onChange(e: ChangeEvent<HTMLInputElement>): void
}

/**
 * 곡 탐색 막대 (진행자 화면 PlayerBar, 한 화면 모드 진행 매대).
 * 막대를 끄는 동안은 끄는 위치를 보여주고, 손을 떼면 그 위치로 이동한다 (키보드는 바로 이동).
 */
export function useSeekBar(songStart: number, disabled: boolean): SeekBar {
  const time = usePlayerStatus((s) => s.time)
  const duration = usePlayerStatus((s) => s.duration)
  const state = usePlayerStatus((s) => s.state)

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

  return { value, max, duration, playing: state === 'playing' || state === 'buffering', onPointerDown, onChange }
}
