import { parseTime } from './time'

/* ------------------------------------------------------------------ */
/* 링크 파싱                                                            */
/* ------------------------------------------------------------------ */

export interface ParsedYouTube {
  videoId: string | null
  /** 링크에 t=, start= 가 있으면 그 시간(초) */
  start: number | null
}

const ID_RE = /^[\w-]{11}$/

/** youtu.be, watch?v=, embed/, shorts/, live/, music.youtube.com, 영상 id만 입력 모두 지원 */
export function parseYouTubeUrl(input: string): ParsedYouTube {
  const raw = String(input ?? '').trim()
  if (!raw) return { videoId: null, start: null }
  if (ID_RE.test(raw)) return { videoId: raw, start: null }
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { videoId: null, start: null }
  }
  const host = url.hostname.replace(/^www\.|^m\./, '')
  let id: string | null = null
  if (host === 'youtu.be') {
    id = url.pathname.slice(1).split('/')[0] ?? null
  } else if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
    id = url.searchParams.get('v')
    if (!id) {
      const m = url.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{11})/)
      if (m) id = m[1]
    }
  }
  const t = url.searchParams.get('t') ?? url.searchParams.get('start')
  return {
    videoId: id && ID_RE.test(id) ? id : null,
    start: t ? parseTime(t) : null,
  }
}

/**
 * 유튜브 플레이어 스크립트(IFrame API)를 못 불러왔을 때 PlayerStatus.error에 들어가는 값.
 * 유튜브 오류 코드는 모두 양수라서 겹치지 않는다. 다음 cue/playClip 때 다시 불러 본다.
 */
export const YT_LOAD_ERROR = -1

/** 유튜브 오류 코드 → 사용자에게 보여줄 문장 */
export function youTubeErrorMessage(code: number | null): string {
  if (code == null) return ''
  if (code === YT_LOAD_ERROR) return '유튜브 플레이어를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'
  if (code === 101 || code === 150 || code === 153) {
    return '이 영상은 다른 사이트에서 재생이 막혀 있어요. 음원 영상 같은 다른 링크로 바꿔 주세요.'
  }
  if (code === 100) return '영상을 찾을 수 없어요. 삭제됐거나 비공개일 수 있어요.'
  if (code === 2) return '유튜브 링크가 올바르지 않아요.'
  if (code === 5) return '이 브라우저에서 재생할 수 없는 영상이에요.'
  return `재생 오류가 났어요 (코드 ${code}).`
}

/* ------------------------------------------------------------------ */
/* IFrame API 로딩                                                      */
/* ------------------------------------------------------------------ */

interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  loadVideoById(opts: { videoId: string; startSeconds?: number }): void
  cueVideoById(opts: { videoId: string; startSeconds?: number }): void
  getCurrentTime(): number
  getDuration(): number
  getPlayerState(): number
  getVideoData?(): { title?: string; author?: string; video_id?: string }
  setVolume?(volume: number): void
  destroy(): void
}

interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<void> | null = null

/** 스크립트는 받았는데 준비 신호(onYouTubeIframeAPIReady)가 끝내 안 오면 실패로 보고 다음에 다시 시도한다 */
const API_TIMEOUT_MS = 20000

export function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (apiPromise) return apiPromise
  const attempt = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    let settled = false
    let timer = 0
    const fail = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      if (apiPromise === attempt) apiPromise = null
      script.remove()
      // 반쯤 불러온 YT 객체가 남아 있으면 다음 시도의 스크립트가 아무것도 안 하므로 지운다
      if (!window.YT?.Player) window.YT = undefined
      reject(new Error('유튜브 플레이어를 불러오지 못했어요.'))
    }
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve()
    }
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = fail
    timer = window.setTimeout(fail, API_TIMEOUT_MS)
    document.head.appendChild(script)
  })
  apiPromise = attempt
  return attempt
}

/* ------------------------------------------------------------------ */
/* 재생 제어                                                            */
/* ------------------------------------------------------------------ */

export const YT_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const

export type PlayState = 'idle' | 'playing' | 'paused' | 'buffering' | 'ended'

export interface PlayerStatus {
  videoId: string | null
  time: number
  duration: number
  state: PlayState
  error: number | null
  /** 유튜브 영상 제목 (곡 등록할 때 참고용) */
  title: string
  ready: boolean
  /** N초 재생 중이면 그 끝 시각, 아니면 null */
  clipEnd: number | null
}

export const EMPTY_STATUS: PlayerStatus = {
  videoId: null,
  time: 0,
  duration: 0,
  state: 'idle',
  error: null,
  title: '',
  ready: false,
  clipEnd: null,
}

export interface YTControllerOptions {
  /** 유튜브 기본 컨트롤 표시 (곡 등록 미리보기용). 게임에서는 숨긴다. */
  controls?: boolean
}

/**
 * 유튜브 플레이어 하나를 감싼다.
 * - host 안에 직접 만든 div를 iframe으로 바꾸므로 React가 관리하는 DOM과 충돌하지 않는다.
 * - 준비된 뒤에는 클릭 핸들러 안에서 바로(동기로) 재생해서 사파리 자동재생 차단을 피한다.
 * - N초 재생은 setTimeout 대신 실제 재생 위치를 보고 멈춘다 (버퍼링이 있어도 정확).
 */
export class YTController {
  private player: YTPlayer | null = null
  private ready: Promise<void> | null = null
  private readonly mountEl: HTMLDivElement
  private videoId: string | null = null
  private error: number | null = null
  private destroyed = false
  private clipStart = 0
  private clipEnd: number | null = null
  private clipArmed = false
  private clipTimer: number | null = null
  private readonly listeners = new Set<() => void>()
  private readonly opts: YTControllerOptions

  constructor(host: HTMLElement, opts: YTControllerOptions = {}) {
    this.opts = opts
    this.mountEl = document.createElement('div')
    this.mountEl.style.width = '100%'
    this.mountEl.style.height = '100%'
    host.appendChild(this.mountEl)
  }

  /** 플레이어 상태가 바뀔 때 알림 (재생/정지/오류) */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  isReady(): boolean {
    return !!this.player && typeof this.player.getPlayerState === 'function'
  }

  /**
   * 영상을 미리 불러만 둔다 (재생 안 함).
   * 플레이어 스크립트를 못 불러오면 false로 끝난다 (status().error === YT_LOAD_ERROR). 다시 부르면 다시 시도한다.
   */
  async cue(videoId: string, start: number): Promise<boolean> {
    this.clearVideoError()
    this.clearClip()
    try {
      await this.ensure(videoId, start)
    } catch {
      return false
    }
    if (this.destroyed || !this.player) return true
    if (this.videoId !== videoId) {
      this.videoId = videoId
      this.player.cueVideoById({ videoId, startSeconds: start })
    }
    this.emit()
    return true
  }

  /** start부터 seconds초 재생하고 멈춘다. seconds가 0이면 계속 재생. */
  playClip(videoId: string, start: number, seconds: number): void {
    this.clearVideoError()
    this.clearClip()
    const go = () => {
      const p = this.player
      if (this.destroyed || !p) return
      if (this.videoId !== videoId) {
        this.videoId = videoId
        p.loadVideoById({ videoId, startSeconds: start })
      } else {
        p.seekTo(start, true)
        p.playVideo()
      }
      if (seconds > 0) this.armClip(start, start + seconds)
      this.emit()
    }
    if (this.isReady()) go()
    else
      this.ensure(videoId, start)
        .then(go)
        .catch(() => {
          /* 플레이어 스크립트를 못 불러옴 — ensure가 오류를 알리고 다음 시도를 허용한다 */
        })
  }

  /**
   * 멈춘 자리에서 이어서 끝까지 재생 (이미 재생 중이면 그대로). 끝까지 갔으면 시작 지점부터.
   * 아직 준비 전이거나 다른 영상이면 시작 지점부터 재생한다.
   * 재생할지 멈출지는 명령을 보내는 쪽(store/game.ts)이 한 번만 정하고, 여기서는 그대로 따른다.
   */
  resume(videoId: string, start: number): void {
    this.clearClip()
    this.clearVideoError()
    const p = this.player
    if (!this.isReady() || !p || this.videoId !== videoId) {
      this.playClip(videoId, start, 0)
      return
    }
    if (p.getPlayerState() === YT_STATE.ENDED) p.seekTo(start, true)
    p.playVideo()
    this.emit()
  }

  /** 해당 위치로 이동 (멈춰 있지 않으면 재생이 시작될 수 있다 — 유튜브 동작) */
  seek(time: number): void {
    const p = this.player
    if (!this.isReady() || !p) return
    this.clearClip()
    p.seekTo(Math.max(0, time), true)
    this.emit()
  }

  /** 시작 지점으로 돌아가서 멈춘다 */
  toStart(start: number): void {
    const p = this.player
    this.clearClip()
    if (!this.isReady() || !p) return
    const st = p.getPlayerState()
    // 아직 재생한 적 없는(CUED) 영상에 seekTo를 하면 재생이 시작되므로 건드리지 않는다
    if (st === YT_STATE.CUED || st === YT_STATE.UNSTARTED) return
    p.seekTo(start, true)
    p.pauseVideo()
    this.emit()
  }

  pause(): void {
    this.clearClip()
    if (this.isReady()) this.player?.pauseVideo()
    this.emit()
  }

  status(): PlayerStatus {
    const p = this.player
    if (!this.isReady() || !p) {
      return { ...EMPTY_STATUS, videoId: this.videoId, error: this.error }
    }
    const raw = p.getPlayerState()
    const state: PlayState =
      raw === YT_STATE.PLAYING
        ? 'playing'
        : raw === YT_STATE.BUFFERING
          ? 'buffering'
          : raw === YT_STATE.PAUSED
            ? 'paused'
            : raw === YT_STATE.ENDED
              ? 'ended'
              : 'idle'
    let title = ''
    try {
      title = p.getVideoData?.()?.title ?? ''
    } catch {
      title = ''
    }
    return {
      videoId: this.videoId,
      time: p.getCurrentTime() || 0,
      duration: p.getDuration() || 0,
      state,
      error: this.error,
      title,
      ready: true,
      clipEnd: this.clipEnd,
    }
  }

  destroy(): void {
    this.destroyed = true
    this.clearClip()
    this.listeners.clear()
    try {
      this.player?.destroy()
    } catch {
      /* 이미 사라진 플레이어 */
    }
    this.player = null
    this.mountEl.remove()
  }

  /* ---------------- 내부 ---------------- */

  /** 플레이어를 만든다. 스크립트 로딩에 실패하면 다음 호출 때 다시 시도한다. */
  private ensure(videoId: string, start: number): Promise<void> {
    if (this.ready) return this.ready
    this.videoId = videoId
    const attempt = loadYouTubeApi().then(
      () =>
        new Promise<void>((resolve, reject) => {
          if (this.destroyed) {
            resolve()
            return
          }
          if (!window.YT) {
            reject(new Error('유튜브 플레이어를 불러오지 못했어요.'))
            return
          }
          this.player = new window.YT.Player(this.mountEl, {
            width: '100%',
            height: '100%',
            videoId,
            playerVars: {
              start: Math.floor(start),
              controls: this.opts.controls ? 1 : 0,
              playsinline: 1,
              rel: 0,
              disablekb: this.opts.controls ? 0 : 1,
              fs: this.opts.controls ? 1 : 0,
              iv_load_policy: 3,
              modestbranding: 1,
            },
            events: {
              onReady: () => {
                if (this.error === YT_LOAD_ERROR) this.error = null
                resolve()
              },
              onStateChange: () => this.emit(),
              onError: (e: { data: number }) => {
                this.error = e.data
                this.clearClip()
                this.emit()
              },
            },
          })
        }),
    )
    this.ready = attempt
    attempt.catch(() => {
      if (this.ready === attempt) this.ready = null
      if (this.destroyed) return
      // videoId는 남겨 둔다: 어느 영상을 불러오다 실패했는지 status()로 알 수 있게
      this.error = YT_LOAD_ERROR
      this.emit()
    })
    return attempt
  }

  /** 영상 오류는 새 영상·새 재생 때 지운다. 스크립트 로딩 실패는 실제로 불러올 때까지 남겨 둔다 (다시 시도하는 동안 깜빡이지 않게). */
  private clearVideoError(): void {
    if (this.error !== YT_LOAD_ERROR) this.error = null
  }

  private armClip(start: number, end: number): void {
    this.clipStart = start
    this.clipEnd = end
    this.clipArmed = false
    this.clipTimer = window.setInterval(() => this.watchClip(), 50)
  }

  private watchClip(): void {
    const p = this.player
    if (!p || this.clipEnd == null || !this.isReady()) return
    const t = p.getCurrentTime() || 0
    const st = p.getPlayerState()
    if (!this.clipArmed) {
      // seekTo 직후에는 이전 위치가 잠깐 보고될 수 있으니, 실제로 시작 지점에서 재생이 시작된 뒤부터 잰다
      if (st === YT_STATE.PLAYING && t >= this.clipStart - 1 && t < this.clipEnd) this.clipArmed = true
      return
    }
    if (t >= this.clipEnd - 0.04 || st === YT_STATE.ENDED) {
      p.pauseVideo()
      this.clearClip()
      this.emit()
    }
  }

  private clearClip(): void {
    if (this.clipTimer != null) window.clearInterval(this.clipTimer)
    this.clipTimer = null
    this.clipEnd = null
    this.clipArmed = false
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn())
  }
}
