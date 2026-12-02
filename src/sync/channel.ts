import type { Library, SyncedGameState } from '../types'
import type { PlayerStatus } from '../lib/youtube'
import type { PlaybackCommand } from './playback'

/** 진행자 창 ↔ 게임 화면 창 사이의 메시지 */
export type SyncMessage =
  /** 게임 화면 창이 열리면 보냄 → 진행자 창이 state로 답한다 */
  | { type: 'hello' }
  /** 진행자 창 → 게임 화면: 전체 상태 (바뀔 때마다) */
  | { type: 'state'; library: Library; game: SyncedGameState }
  /** 진행자 창 → 게임 화면: 재생 명령 */
  | { type: 'playback'; cmd: PlaybackCommand }
  /** 진행자 창 → 게임 화면: 살아 있다는 신호 (1초마다, 상태가 안 바뀌어도 연결 끊김으로 보지 않게) */
  | { type: 'ping' }
  /** 게임 화면 → 진행자 창: 플레이어 상태 (재생바 표시용) */
  | { type: 'status'; status: PlayerStatus }
  /**
   * 게임 화면 → 진행자 창: 관객 화면 준비 여부 (첫 클릭을 받았는지),
   * 그 창이 다른 창에 가려졌거나 최소화됐는지 (가려진 창은 브라우저가 재생을 미루거나 느리게 할 수 있다)
   */
  | { type: 'audience'; armed: boolean; hidden?: boolean }
  /** 창이 닫힐 때 */
  | { type: 'bye'; from: 'main' | 'audience' }

const CHANNEL_NAME = 'introquiz-sync-v1'

let channel: BroadcastChannel | null = null

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  channel ??= new BroadcastChannel(CHANNEL_NAME)
  return channel
}

export function isSyncSupported(): boolean {
  return typeof BroadcastChannel !== 'undefined'
}

export function post(msg: SyncMessage): void {
  try {
    getChannel()?.postMessage(msg)
  } catch {
    /* 창이 닫히는 중 */
  }
}

export function onSyncMessage(fn: (msg: SyncMessage) => void): () => void {
  const ch = getChannel()
  if (!ch) return () => {}
  const handler = (e: MessageEvent<SyncMessage>) => fn(e.data)
  ch.addEventListener('message', handler)
  return () => ch.removeEventListener('message', handler)
}
