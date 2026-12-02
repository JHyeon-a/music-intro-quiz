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
  mute(): void
  unMute(): void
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

/**
 * 광고 미리 넘기기 (게임 플레이어의 prepare).
 * idle: 안 함·그만둠, loading: 소리 없이 불러오는 중, ad: 오래 걸림 (광고를 소리 없이 흘려보내는 중일 가능성이 큼),
 * ready: 진짜 곡이 나오는 걸 확인하고 시작 지점에 멈춰 둠
 */
export type PrepState = 'idle' | 'loading' | 'ad' | 'ready'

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
  /** 광고 미리 넘기기 단계 (loading·ad인 동안 진행 화면은 재생 버튼을 막는다) */
  prep: PrepState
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
  prep: 'idle',
}

/** 미리 넘기는 동안 플레이어를 살펴보는 간격 */
const PREP_TICK_MS = 100
/** 불러온 직후에는 이전 영상의 상태가 잠깐 남아 있을 수 있어서 이만큼은 보지 않는다 */
const PREP_SETTLE_MS = 300
/** 진짜 곡인지 확인하려고 시작 지점에서 이만큼 앞으로 옮겨 본다 (광고 중에는 옮겨지지 않는다) */
const PROBE_AHEAD = 4
/** 두 번째 확인은 첫 위치에서 이만큼 뒤로 (광고의 재생 시간은 뒤로 가지 않으므로 우연히 맞은 걸 걸러 낸다) */
const PROBE_BACK = 2.5
/** 옮긴 위치에서 재생이 이어지는지 기다리는 시간. 넘으면 다시 옮겨 본다. */
const PROBE_WAIT_MS = 2500
/** 이만큼 지나도 확인이 안 되면 광고로 보고 진행 화면에 알린다 */
const AD_HINT_MS = 6000

export interface YTControllerOptions {
  /** 유튜브 기본 컨트롤 표시 (곡 등록 미리보기용). 게임에서는 숨긴다. */
  controls?: boolean
}

/**
 * 유튜브 플레이어 하나를 감싼다.
 * - host 안에 직접 만든 div를 iframe으로 바꾸므로 React가 관리하는 DOM과 충돌하지 않는다.
 * - 준비된 뒤에는 클릭 핸들러 안에서 바로(동기로) 재생해서 사파리 자동재생 차단을 피한다.
 * - N초 재생은 setTimeout 대신 실제 재생 위치를 보고 멈춘다 (버퍼링이 있어도 정확).
 * - 게임에서는 문제가 열리면 prepare로 광고를 소리 없이 미리 넘겨 둔다.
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

  /* ---- 광고 미리 넘기기 (prepare) ---- */
  private prep: PrepState = 'idle'
  /** 미리 넘기기를 시작하거나 그만둘 때마다 오른다 (플레이어를 기다리는 사이 바뀌었는지 확인) */
  private prepSeq = 0
  private prepTimer: number | null = null
  private prepVideoId: string | null = null
  private prepStart = 0
  private prepSince = 0
  /** 0: 재생되기를 기다림, 1: 앞으로 옮겨 봄, 2: 뒤로 옮겨 봄 */
  private probeStep = 0
  private probeTarget = 0
  private probeAt = 0
  /** 옮긴 자리 근처에서 처음 본 재생 위치 (재생이 실제로 이어지는지 비교) */
  private probeSeen: number | null = null
  /** 미리 넘기는 동안 온 재생 명령 (끝나면 실행) */
  private pending: (() => void) | null = null
  /** 미리 넘기고 시작 지점에 멈춰 둔 뒤 아직 재생하지 않음 (새 문제처럼 '멈춤' 대신 'idle'로 알린다) */
  private parked = false
  /** 광고를 넘기고 진짜 곡을 확인한 영상 (같은 영상이면 다시 넘기지 않는다) */
  private warmedVideoId: string | null = null
  /** 미리 넘기기를 중간에 그만둠: 다음 재생은 영상을 다시 불러온다 (광고 중에 옮긴 위치가 남지 않게) */
  private reloadNext = false
  /** 이 플레이어에서 영상이 한 번이라도 재생됐는지 (prime 참고) */
  private hasPlayed = false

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

  /**
   * 광고 미리 넘기기: 영상을 소리 없이 시작 지점부터 재생해 둔다.
   * 광고가 나오면 소리 없이 흘려보내고, 진짜 곡이 나오는 게 확인되면 시작 지점에 멈추고 소리를 다시 켠다.
   * 그동안 온 재생 명령은 기다렸다가 끝나면 실행한다 (진행 화면은 status().prep을 보고 재생 버튼을 막는다).
   *
   * 광고인지는 직접 알 수 없어서, 재생 위치를 옮겨 보고 확인한다: 광고 중에는 위치가 옮겨지지 않는다.
   * 앞으로 한 번, 뒤로 한 번 옮겨서 둘 다 그 자리에서 재생이 이어지면 진짜 곡으로 본다.
   *
   * 플레이어 스크립트를 못 불러오면 false로 끝난다 (status().error === YT_LOAD_ERROR). 다시 부르면 다시 시도한다.
   */
  async prepare(videoId: string, start: number): Promise<boolean> {
    this.clearVideoError()
    this.clearClip()
    this.endPrep()
    const seq = this.prepSeq
    this.prep = 'loading'
    this.prepVideoId = videoId
    this.prepStart = start
    this.parked = false
    this.emit()
    try {
      await this.ensure(videoId, start)
    } catch {
      if (seq === this.prepSeq) {
        this.endPrep()
        this.emit()
      }
      return false
    }
    const p = this.player
    if (this.destroyed || !p || seq !== this.prepSeq) return true
    if (this.error != null) {
      this.endPrep()
      this.emit()
      return true
    }
    if (this.warmedVideoId === videoId && this.videoId === videoId && !this.reloadNext) {
      const st = p.getPlayerState()
      if (st !== YT_STATE.CUED && st !== YT_STATE.UNSTARTED) {
        // 광고를 이미 넘긴 영상 (같은 곡을 다시 뽑음 등): 시작 지점에 멈춰 두기만 한다
        this.park(start)
        this.prep = 'ready'
        this.emit()
        return true
      }
    }
    p.mute()
    this.videoId = videoId
    this.reloadNext = false
    this.warmedVideoId = null
    p.loadVideoById({ videoId, startSeconds: start })
    this.probeStep = 0
    this.prepSince = Date.now()
    this.prepTimer = window.setInterval(() => this.watchPrep(), PREP_TICK_MS)
    this.emit()
    return true
  }

  /**
   * 미리 넘기기를 기다리지 않는다 (진행자가 "기다리지 않고 재생"을 누름).
   * 광고 중일 수 있으니 멈추고 소리를 켜 두고, 다음 재생은 영상을 다시 불러온다.
   */
  skipPrep(): void {
    if (!this.isWarming()) return
    this.abortPrep()
    this.emit()
  }

  /**
   * 창이 보일 때 영상을 한 번 소리 없이 재생해 둔다 (게임 화면 창을 클릭한 순간에 부른다).
   * 브라우저는 다른 창에 가려진(숨겨진) 창에서는 한 번도 영상을 재생한 적 없는 플레이어의 영상 불러오기를
   * 창이 다시 보일 때까지 미룬다. 미리 한 번 재생해 두면 그 뒤로는 가려져 있어도 바로 불러와 재생한다.
   * 이미 재생한 적이 있거나 미리 넘기는 중이면 아무것도 안 한다.
   */
  prime(videoId: string, start: number): void {
    if (this.hasPlayed || this.isWarming()) return
    void this.prepare(videoId, start)
  }

  /**
   * 미리 넘기기 확인을 한 번 더 돌린다.
   * 가려진 창은 브라우저가 타이머를 1초(오래 가려지면 1분)에 한 번으로 늦추므로,
   * 진행자 창의 신호(메시지는 늦춰지지 않는다)를 받을 때마다 불러 준다.
   */
  poll(): void {
    if (this.isWarming()) this.watchPrep()
  }

  /** 문제가 닫혔을 때: 미리 넘기기도 그만두고 멈춘다 */
  stop(): void {
    if (this.isWarming()) this.abortPrep()
    else this.endPrep()
    this.pause()
  }

  /** start부터 seconds초 재생하고 멈춘다. seconds가 0이면 계속 재생. */
  playClip(videoId: string, start: number, seconds: number): void {
    if (this.deferWhileWarming(videoId, () => this.playClip(videoId, start, seconds))) return
    this.clearVideoError()
    this.clearClip()
    this.parked = false
    const go = () => {
      const p = this.player
      // 플레이어를 기다리는 사이 새 문제의 미리 넘기기가 시작됐으면 그쪽을 따른다
      if (this.destroyed || !p || this.isWarming()) return
      p.unMute()
      if (this.videoId !== videoId || this.reloadNext) {
        this.videoId = videoId
        this.reloadNext = false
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
    if (this.deferWhileWarming(videoId, () => this.resume(videoId, start))) return
    this.clearClip()
    this.clearVideoError()
    this.parked = false
    const p = this.player
    if (!this.isReady() || !p || this.videoId !== videoId || this.reloadNext) {
      this.playClip(videoId, start, 0)
      return
    }
    p.unMute()
    if (p.getPlayerState() === YT_STATE.ENDED) p.seekTo(start, true)
    p.playVideo()
    this.emit()
  }

  /** 해당 위치로 이동 (멈춰 있지 않으면 재생이 시작될 수 있다 — 유튜브 동작) */
  seek(time: number): void {
    if (this.deferWhileWarming(null, () => this.seek(time))) return
    const p = this.player
    if (!this.isReady() || !p) return
    this.clearClip()
    this.parked = false
    p.unMute()
    p.seekTo(Math.max(0, time), true)
    this.emit()
  }

  /** 시작 지점으로 돌아가서 멈춘다 */
  toStart(start: number): void {
    if (this.isWarming()) {
      // 미리 넘기기가 끝나면 어차피 시작 지점에 멈춰 둔다
      this.pending = null
      return
    }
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
    if (this.isWarming()) {
      // 소리 없이 미리 넘기는 중이라 멈추지 않는다 (기다리던 재생 명령만 버린다)
      this.pending = null
      return
    }
    this.clearClip()
    if (this.isReady()) this.player?.pauseVideo()
    this.emit()
  }

  status(): PlayerStatus {
    const p = this.player
    if (!this.isReady() || !p) {
      return { ...EMPTY_STATUS, videoId: this.videoId, error: this.error, prep: this.prep }
    }
    if (this.isWarming()) {
      // 소리 없이 틀어 둔 광고·곡은 진행 화면에 '재생 중'으로 보이지 않게 한다
      return {
        ...EMPTY_STATUS,
        videoId: this.prepVideoId ?? this.videoId,
        time: this.prepStart,
        error: this.error,
        ready: true,
        prep: this.prep,
      }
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
    // 미리 넘기고 멈춰 둔 곡은 아직 안 들려준 새 문제와 같다 (멈추는 사이 잠깐 남는 위치·상태도 감춘다)
    const parked = this.parked
    return {
      videoId: this.videoId,
      time: parked ? this.prepStart : p.getCurrentTime() || 0,
      duration: p.getDuration() || 0,
      state: parked ? 'idle' : state,
      error: this.error,
      title,
      ready: true,
      clipEnd: this.clipEnd,
      prep: this.prep,
    }
  }

  destroy(): void {
    this.destroyed = true
    this.endPrep()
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
                // 유튜브가 지난번 음소거 상태를 기억해 둘 수 있어서 소리를 켠 채로 시작한다
                try {
                  this.player?.unMute()
                } catch {
                  /* 이미 사라진 플레이어 */
                }
                resolve()
              },
              onStateChange: (e: { data: number }) => {
                if (e.data === YT_STATE.PLAYING) this.hasPlayed = true
                this.emit()
              },
              onError: (e: { data: number }) => {
                this.error = e.data
                this.clearClip()
                if (this.isWarming()) {
                  this.endPrep()
                  try {
                    this.player?.unMute()
                  } catch {
                    /* 이미 사라진 플레이어 */
                  }
                }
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

  /* ---------------- 광고 미리 넘기기 ---------------- */

  private isWarming(): boolean {
    return this.prep === 'loading' || this.prep === 'ad'
  }

  private setPrep(next: PrepState): void {
    if (this.prep === next) return
    this.prep = next
    this.emit()
  }

  /** 미리 넘기기를 그만둔다 (소리·재생은 그대로). 기다리던 재생 명령도 버린다. */
  private endPrep(): void {
    this.prepSeq++
    if (this.prepTimer != null) window.clearInterval(this.prepTimer)
    this.prepTimer = null
    this.pending = null
    this.prep = 'idle'
    this.prepVideoId = null
  }

  /** 미리 넘기는 도중에 그만둔다: 광고 중일 수 있으니 멈추고 소리를 켜 두고, 다음 재생은 다시 불러온다 */
  private abortPrep(): void {
    const start = this.prepStart
    this.endPrep()
    this.reloadNext = true
    const p = this.player
    if (!this.isReady() || !p) return
    p.pauseVideo()
    p.unMute()
    // 다음 재생은 시작 지점부터 다시 불러오므로 그 자리에 멈춰 있는 것으로 알린다
    this.parked = true
    this.prepStart = start
  }

  /**
   * 미리 넘기는 중이면 재생 명령을 끝날 때까지 미뤄 두고 true.
   * 다른 영상을 재생하라는 명령이면 미리 넘기기를 그만두고 false (바로 실행).
   */
  private deferWhileWarming(videoId: string | null, run: () => void): boolean {
    if (!this.isWarming()) return false
    if (videoId != null && videoId !== this.prepVideoId) {
      this.abortPrep()
      return false
    }
    this.pending = run
    return true
  }

  /** 시작 지점에 멈춰 두고 소리를 켠다 (명령은 차례대로 처리되므로 멈춘 뒤에 소리가 켜진다) */
  private park(start: number): void {
    const p = this.player
    if (!p) return
    p.pauseVideo()
    p.seekTo(start, true)
    p.unMute()
    this.parked = true
    this.prepStart = start
  }

  private watchPrep(): void {
    const p = this.player
    if (this.destroyed || !p || !this.isReady() || !this.isWarming()) return
    const now = Date.now()
    if (now - this.prepSince < PREP_SETTLE_MS) return
    if (this.prep === 'loading' && now - this.prepSince > AD_HINT_MS) this.setPrep('ad')
    const st = p.getPlayerState()
    // 곡이 끝까지 갔으면 광고는 이미 지나갔다
    if (st === YT_STATE.ENDED) {
      this.finishPrep()
      return
    }
    if (this.probeStep === 0) {
      if (st === YT_STATE.PLAYING) {
        const dur = p.getDuration() || 0
        const ahead = this.prepStart + PROBE_AHEAD
        this.probe(1, dur > 8 ? Math.min(ahead, dur - 3) : ahead)
      }
      return
    }
    const t = p.getCurrentTime() || 0
    const near = st === YT_STATE.PLAYING && t >= this.probeTarget - 0.25 && t <= this.probeTarget + 2
    if (near && this.probeSeen != null && t >= this.probeSeen + 0.15) {
      // 옮긴 자리에서 재생이 이어진다: 처음이면 뒤로도 옮겨 보고, 두 번째면 진짜 곡
      if (this.probeStep === 1) this.probe(2, Math.max(0, this.probeTarget - PROBE_BACK))
      else this.finishPrep()
      return
    }
    if (near && this.probeSeen == null) this.probeSeen = t
    if (now - this.probeAt > PROBE_WAIT_MS) {
      // 옮긴 자리에서 재생되지 않는다: 광고가 나오는 중일 가능성이 크다. 재생이 이어지면 다시 옮겨 본다.
      if (st === YT_STATE.PLAYING) this.setPrep('ad')
      this.probeStep = 0
    }
  }

  private probe(step: 1 | 2, target: number): void {
    this.probeStep = step
    this.probeTarget = target
    this.probeAt = Date.now()
    this.probeSeen = null
    this.player?.seekTo(target, true)
  }

  /** 진짜 곡이 나오는 걸 확인함: 시작 지점에 멈추고 소리를 켠 뒤, 기다리던 재생 명령을 실행한다 */
  private finishPrep(): void {
    const run = this.pending
    const videoId = this.prepVideoId
    const start = this.prepStart
    this.endPrep()
    this.warmedVideoId = videoId
    this.park(start)
    this.prep = 'ready'
    this.emit()
    run?.()
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn())
  }
}
