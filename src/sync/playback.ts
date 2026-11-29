import { post } from './channel'

/**
 * 재생 명령. 게임 로직(store/game.ts)이 보내고, 유튜브 플레이어를 가진 창이 실행한다.
 * - 한 화면 모드: 같은 창의 플레이어가 클릭 핸들러 안에서 바로 실행
 * - 진행자 화면 모드: 진행자 창 → BroadcastChannel → 게임 화면 창의 플레이어가 실행
 */
export type PlaybackCommand =
  | { type: 'clip'; seconds: number }
  | { type: 'toggle' }
  | { type: 'seek'; to: number }
  | { type: 'toStart' }
  | { type: 'pause' }

type Executor = (cmd: PlaybackCommand) => void

let local: Executor | null = null
let remote = false

/** 이 창에 플레이어가 있으면 등록한다. 반환값을 호출하면 해제. */
export function registerLocalPlayer(exec: Executor): () => void {
  local = exec
  return () => {
    if (local === exec) local = null
  }
}

/** 진행자 화면이 켜져 있는 동안 true: 명령을 게임 화면 창으로 보낸다 */
export function setRemotePlayback(on: boolean): void {
  remote = on
}

export function isRemotePlayback(): boolean {
  return remote
}

export function sendPlayback(cmd: PlaybackCommand): void {
  if (remote) post({ type: 'playback', cmd })
  else local?.(cmd)
}

/** 게임 화면 창이 진행자 창에서 받은 명령을 실행할 때 쓴다 */
export function executeLocalPlayback(cmd: PlaybackCommand): void {
  local?.(cmd)
}
