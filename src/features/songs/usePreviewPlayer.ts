import { useEffect, useRef, useState, type RefObject } from 'react'
import { EMPTY_STATUS, YT_LOAD_ERROR, YTController, type PlayerStatus } from '../../lib/youtube'

/**
 * 곡 등록 화면 전용 미리듣기 플레이어.
 * 게임용 PlayerSlot과 따로, 이 화면에서만 쓰는 유튜브 플레이어 하나를 만든다 (화면을 떠나면 없앤다).
 */
export interface PreviewPlayerApi {
  /** 이 div 안에 유튜브 iframe이 들어간다 (React 자식을 넣지 말 것) */
  hostRef: RefObject<HTMLDivElement | null>
  /** 지금 입력한 영상의 상태 (다른 영상이면 빈 상태) */
  status: PlayerStatus
  /** 유튜브 플레이어 스크립트를 못 불러옴 */
  loadFailed: boolean
  retry(): void
  /** 시작 지점부터 seconds초 */
  playClip(seconds: number): void
  /** at초부터 seconds초 (하이라이트 미리듣기) */
  playFrom(at: number, seconds: number): void
  /** 처음부터 끝까지 */
  playFull(): void
  stop(): void
  /** 지금 재생 위치(초). 아직 준비 전이면 null */
  currentTime(): number | null
}

function sameStatus(a: PlayerStatus, b: PlayerStatus): boolean {
  return (
    a.videoId === b.videoId &&
    a.state === b.state &&
    a.error === b.error &&
    a.ready === b.ready &&
    a.title === b.title &&
    a.clipEnd === b.clipEnd &&
    Math.floor(a.time) === Math.floor(b.time) &&
    Math.round(a.duration) === Math.round(b.duration)
  )
}

export function usePreviewPlayer(videoId: string | null, start: number): PreviewPlayerApi {
  const hostRef = useRef<HTMLDivElement>(null)
  const ctlRef = useRef<YTController | null>(null)
  const startRef = useRef(start)
  const [status, setStatus] = useState<PlayerStatus>(EMPTY_STATUS)
  /** 플레이어 스크립트를 못 불러온 영상 (다른 링크로 바꾸면 자연히 풀린다) */
  const [failedId, setFailedId] = useState<string | null>(null)
  /** 다시 시도할 때 플레이어를 새로 만든다 */
  const [generation, setGeneration] = useState(0)

  useEffect(() => {
    startRef.current = start
  }, [start])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const ctl = new YTController(host, { controls: true })
    ctlRef.current = ctl
    const sync = () => {
      const next = ctl.status()
      setStatus((prev) => (sameStatus(prev, next) ? prev : next))
    }
    const unsubscribe = ctl.subscribe(sync)
    const timer = window.setInterval(sync, 400)
    return () => {
      unsubscribe()
      window.clearInterval(timer)
      ctl.destroy()
      if (ctlRef.current === ctl) ctlRef.current = null
    }
  }, [generation])

  // 링크가 바뀌면 영상을 미리 불러 둔다 (재생은 버튼을 눌렀을 때만)
  useEffect(() => {
    const ctl = ctlRef.current
    if (!ctl) return
    if (!videoId) {
      ctl.pause()
      return
    }
    let alive = true
    // 스크립트를 못 불러오면 cue가 false로 끝난다
    ctl.cue(videoId, startRef.current).then(
      (ok) => {
        if (alive) setFailedId(ok === false ? videoId : null)
      },
      () => {
        if (alive) setFailedId(videoId)
      },
    )
    return () => {
      alive = false
    }
  }, [videoId, generation])

  const live = videoId && status.videoId === videoId ? status : EMPTY_STATUS
  // 미리 불러오기(cue)나 재생 버튼(playClip) 중 어느 쪽에서 실패해도 알린다 (영상과 상관없는 플레이어 오류)
  const loadFailed = !!videoId && !status.ready && (failedId === videoId || status.error === YT_LOAD_ERROR)

  return {
    hostRef,
    status: live,
    loadFailed,
    retry() {
      // 플레이어를 새로 만들고 다시 불러온다 (그동안은 '불러오는 중'으로 보인다)
      setFailedId(null)
      setStatus(EMPTY_STATUS)
      setGeneration((g) => g + 1)
    },
    playClip(seconds) {
      if (videoId) ctlRef.current?.playClip(videoId, start, seconds)
    },
    playFrom(at, seconds) {
      if (videoId) ctlRef.current?.playClip(videoId, at, seconds)
    },
    playFull() {
      if (videoId) ctlRef.current?.playClip(videoId, 0, 0)
    },
    stop() {
      ctlRef.current?.pause()
    },
    currentTime() {
      const st = ctlRef.current?.status()
      return st && st.ready && videoId && st.videoId === videoId ? st.time : null
    },
  }
}
