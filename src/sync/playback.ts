import { post } from './channel'

/**
 * 재생 명령. 게임 로직(store/game.ts)이 보내고, 유튜브 플레이어를 가진 창이 실행한다.
 * - 한 화면 모드: 같은 창의 플레이어가 클릭 핸들러 안에서 바로 실행
 * - 진행자 화면 모드: 진행자 창 → BroadcastChannel → 게임 화면 창의 플레이어가 실행
 * 재생/일시정지는 보내는 쪽이 정해서 play 또는 pause로 보낸다 (받는 창이 다시 판단하지 않게).
 */
export type PlaybackCommand =
  | { type: 'clip'; seconds: number }
  /** 맞혔을 때: 곡의 하이라이트 지점(at)부터 seconds초 */
  | { type: 'highlight'; at: number; seconds: number }
  /** 멈춘 자리에서 이어서 끝까지 재생 (끝났으면 시작 지점부터) */
  | { type: 'play' }
  | { type: 'seek'; to: number }
  | { type: 'toStart' }
  | { type: 'pause' }
  /** 광고 미리 넘기기를 기다리지 않고 바로 재생할 수 있게 한다 (광고가 나오면 소리가 날 수 있다) */
  | { type: 'skipPrep' }
  /** 게임 화면 창을 클릭했을 때 (그 창 안에서만): 창이 보이는 동안 플레이어를 한 번 소리 없이 재생해 둔다 */
  | { type: 'prime' }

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
