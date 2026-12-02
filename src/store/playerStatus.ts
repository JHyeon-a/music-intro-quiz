import { create } from 'zustand'
import { EMPTY_STATUS, type PlayerStatus } from '../lib/youtube'

/**
 * 게임 플레이어의 현재 상태 (재생 위치, 길이, 재생 중 여부, 오류).
 * 플레이어가 있는 창에서 250ms마다 갱신하고, 진행자 창은 게임 화면 창에서 받아서 채운다.
 * 화면은 어느 창이든 이 store만 보면 된다.
 */
export const usePlayerStatus = create<PlayerStatus>(() => ({ ...EMPTY_STATUS }))

export function setPlayerStatus(next: PlayerStatus): void {
  const cur = usePlayerStatus.getState()
  if (
    cur.videoId === next.videoId &&
    cur.state === next.state &&
    cur.error === next.error &&
    cur.ready === next.ready &&
    cur.clipEnd === next.clipEnd &&
    cur.prep === next.prep &&
    cur.title === next.title &&
    Math.abs(cur.duration - next.duration) < 0.5 &&
    Math.abs(cur.time - next.time) < 0.05
  ) {
    return
  }
  usePlayerStatus.setState(next, true)
}

export function resetPlayerStatus(): void {
  usePlayerStatus.setState({ ...EMPTY_STATUS }, true)
}
