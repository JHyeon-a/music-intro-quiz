import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { appStorage } from './storage'

/**
 * 화면 이동.
 * intro → menu → game(한 화면) / presenter(진행자 화면) / songs / settings / answers
 * 관객용 게임 화면 창은 이 값과 무관하게 AudienceScreen만 보여준다.
 */
export type View = 'intro' | 'menu' | 'game' | 'presenter' | 'songs' | 'settings' | 'answers'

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
  go(view: View): void
  setSound(on: boolean): void
  openCloud(): void
  closeCloud(): void
  toast(message: string, tone?: ToastTone): void
  dismissToast(id: number): void
}

let toastSeq = 0

export const useUi = create<UiState>()(
  persist(
    (set, get) => ({
      view: 'intro',
      soundOn: true,
      cloudOpen: false,
      toasts: [],
      go(view) {
        set({ view })
        window.scrollTo({ top: 0 })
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
        set({ toasts: [...get().toasts.slice(-2), { id, message, tone }] })
        window.setTimeout(() => get().dismissToast(id), 2600)
      },
      dismissToast(id) {
        set({ toasts: get().toasts.filter((t) => t.id !== id) })
      },
    }),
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
