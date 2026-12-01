import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { prefersReducedMotion } from '../lib/motion'
import { isAudienceWindow } from '../sync/role'
import { appStorage } from './storage'

/**
 * 화면 이동.
 * intro → menu → game(한 화면) / presenter(진행자 화면) / songs / settings / answers
 * 관객용 게임 화면 창은 이 값과 무관하게 AudienceScreen만 보여준다.
 */
export type View = 'intro' | 'menu' | 'game' | 'presenter' | 'songs' | 'settings' | 'answers'

const VIEWS: readonly View[] = ['intro', 'menu', 'game', 'presenter', 'songs', 'settings', 'answers']

/*
 * 주소와 화면 맞추기: 화면마다 주소 끝에 #/menu 같은 해시를 붙여 방문 기록에 쌓는다.
 * → 브라우저 뒤로·앞으로 가기가 앱 안의 화면을 오가고, 새로고침해도 그 화면에 머문다.
 * (해시를 쓰면 GitHub Pages 같은 정적 호스팅에서도 서버 설정 없이 새로고침이 된다)
 */

/** 주소 해시(#/menu)가 가리키는 화면. 없거나 모르는 값이면 시작 화면. */
export function viewFromHash(hash: string): View {
  const name = hash.replace(/^#\/?/, '').split(/[/?&]/)[0]
  return VIEWS.find((v) => v === name) ?? 'intro'
}

/** 그 화면의 주소 (시작 화면은 해시 없이) */
function urlFor(view: View): string {
  return `${location.pathname}${location.search}${view === 'intro' ? '' : `#/${view}`}`
}

/**
 * 주소를 어떻게 바꿀지.
 * push: 방문 기록에 새로 쌓는다 (보통 화면 이동), replace: 지금 기록을 고친다,
 * none: 그대로 둔다 (뒤로·앞으로 가기로 주소가 이미 바뀐 경우)
 */
export type HistoryMode = 'push' | 'replace' | 'none'

function writeUrl(view: View, mode: HistoryMode): void {
  if (mode === 'none' || isAudienceWindow || typeof location === 'undefined') return
  const url = urlFor(view)
  if (url === `${location.pathname}${location.search}${location.hash}`) return
  try {
    if (mode === 'replace') history.replaceState(history.state, '', url)
    else history.pushState(null, '', url)
  } catch {
    /* 주소를 바꿀 수 없는 환경 — 화면 이동은 그대로 한다 */
  }
}

const initialView: View =
  isAudienceWindow || typeof location === 'undefined' ? 'intro' : viewFromHash(location.hash)

export type ToastTone = 'info' | 'success' | 'error'

export interface Toast {
  id: number
  message: string
  tone: ToastTone
}

interface UiState {
  view: View
  soundOn: boolean
  cloudOpen: boolean
  toasts: Toast[]
  /** 픽셀 블록 전환이 재생 중 (App이 PixelWipe를 그린다) */
  wipe: boolean
  /** 블록이 화면을 다 덮으면 넘어갈 화면 */
  pendingView: View | null
  /** 화면 이동. 주소(방문 기록)도 같이 바꾼다 (기본 push). */
  go(view: View, mode?: HistoryMode): void
  /** 픽셀 블록 전환과 함께 이동 (움직임 줄이기면 바로 이동) */
  transitionTo(view: View): void
  /** PixelWipe가 화면을 다 덮었을 때 (App에서 부른다) */
  commitTransition(): void
  /** PixelWipe가 다 걷혔을 때 (App에서 부른다) */
  endTransition(): void
  setSound(on: boolean): void
  openCloud(): void
  closeCloud(): void
  toast(message: string, tone?: ToastTone): void
  dismissToast(id: number): void
  /** 마우스를 올리거나 포커스가 있는 동안 저절로 닫히지 않게 */
  pauseToast(id: number): void
  resumeToast(id: number): void
}

/* ---------------- 토스트 타이머 ---------------- */

let toastSeq = 0

/** 오류는 할 일을 알려 주는 문장이 많아서 더 오래 */
const TOAST_MS: Record<ToastTone, number> = { info: 2800, success: 2800, error: 5000 }
/** 마우스를 뗀 뒤 최소한 이만큼은 더 보여준다 */
const TOAST_MIN_RESUME_MS = 1200

/** 긴 문장은 조금 더 오래 (30자 넘는 글자마다 60ms, 최대 10초) */
const toastDuration = (message: string, tone: ToastTone) =>
  Math.min(10000, TOAST_MS[tone] + Math.max(0, message.length - 30) * 60)

interface ToastTimer {
  handle: number | null
  remaining: number
  startedAt: number
}

const toastTimers = new Map<number, ToastTimer>()

function clearToastTimer(id: number) {
  const t = toastTimers.get(id)
  if (t?.handle != null) window.clearTimeout(t.handle)
  toastTimers.delete(id)
}

export const useUi = create<UiState>()(
  persist(
    (set, get) => {
      const startToastTimer = (id: number, ms: number) => {
        const t = toastTimers.get(id)
        if (!t) return
        t.startedAt = Date.now()
        t.remaining = ms
        t.handle = window.setTimeout(() => get().dismissToast(id), ms)
      }

      return {
        view: initialView,
        soundOn: true,
        cloudOpen: false,
        toasts: [],
        wipe: false,
        pendingView: null,
        go(view, mode = 'push') {
          writeUrl(view, mode)
          set({ view })
          window.scrollTo({ top: 0 })
        },
        transitionTo(view) {
          const s = get()
          if (prefersReducedMotion()) {
            s.go(view)
            return
          }
          if (s.wipe) {
            // 이미 전환 중: 아직 안 덮였으면 갈 곳만 바꾸고, 이미 덮고 걷는 중이면 바로 이동
            if (s.pendingView) set({ pendingView: view })
            else s.go(view)
            return
          }
          set({ wipe: true, pendingView: view })
        },
        commitTransition() {
          const next = get().pendingView
          set({ pendingView: null })
          if (next) get().go(next)
        },
        endTransition() {
          // 덮는 순간을 놓쳤어도 갈 곳으로는 꼭 간다
          if (get().pendingView) get().commitTransition()
          set({ wipe: false })
        },
        setSound(on) {
          set({ soundOn: on })
        },
        openCloud() {
          set({ cloudOpen: true })
        },
        closeCloud() {
          set({ cloudOpen: false })
        },
        toast(message, tone = 'info') {
          const id = ++toastSeq
          const prev = get().toasts
          // 최대 3개: 밀려나는 토스트의 타이머도 정리
          prev.slice(0, -2).forEach((t) => clearToastTimer(t.id))
          set({ toasts: [...prev.slice(-2), { id, message, tone }] })
          toastTimers.set(id, { handle: null, remaining: 0, startedAt: 0 })
          startToastTimer(id, toastDuration(message, tone))
        },
        dismissToast(id) {
          clearToastTimer(id)
          set({ toasts: get().toasts.filter((t) => t.id !== id) })
        },
        pauseToast(id) {
          const t = toastTimers.get(id)
          if (!t || t.handle == null) return
          window.clearTimeout(t.handle)
          t.handle = null
          t.remaining = Math.max(0, t.remaining - (Date.now() - t.startedAt))
        },
        resumeToast(id) {
          const t = toastTimers.get(id)
          if (!t || t.handle != null) return
          startToastTimer(id, Math.max(TOAST_MIN_RESUME_MS, t.remaining))
        },
      }
    },
    {
      name: 'introquiz:ui:v1',
      version: 1,
      storage: appStorage,
      partialize: (s) => ({ soundOn: s.soundOn }),
    },
  ),
)

/** 컴포넌트 밖에서도 쓰는 토스트 */
export const toast = (message: string, tone?: ToastTone) => useUi.getState().toast(message, tone)

/*
 * 뒤로·앞으로 가기, 주소창에서 해시를 직접 고친 경우: 주소가 가리키는 화면으로 간다.
 * 블록 전환 중이었으면 전환이 가려던 화면은 버린다 (주소가 우선).
 */
if (typeof window !== 'undefined' && !isAudienceWindow) {
  try {
    // 화면을 바꿀 때마다 맨 위로 올리므로, 브라우저가 예전 스크롤 위치로 되돌리지 않게 한다
    history.scrollRestoration = 'manual'
  } catch {
    /* 지원하지 않는 브라우저 */
  }
  // 모르는 해시(#/abc)나 #/intro는 그 화면의 주소로 정리해 둔다
  writeUrl(initialView, 'replace')

  const syncFromUrl = () => {
    const view = viewFromHash(location.hash)
    const ui = useUi.getState()
    if (ui.pendingView) useUi.setState({ pendingView: null })
    if (view !== ui.view) ui.go(view, 'none')
    writeUrl(view, 'replace')
  }
  window.addEventListener('popstate', syncFromUrl)
  window.addEventListener('hashchange', syncFromUrl)
}
