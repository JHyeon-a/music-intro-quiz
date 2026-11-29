import { createJSONStorage } from 'zustand/middleware'
import { isAudienceWindow } from '../sync/role'

/**
 * localStorage 저장소.
 * 게임 화면 창(audience)은 진행자 창의 상태를 받아서 보여주기만 하므로 저장하지 않는다
 * (두 창이 같은 키에 번갈아 쓰면서 꼬이는 걸 막는다). 읽기는 처음 열 때 한 번 한다.
 * 시크릿 모드 등으로 localStorage가 막혀도 앱이 멈추지 않게 try/catch.
 */
export const appStorage = createJSONStorage(() => ({
  getItem: (key: string) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem: (key: string, value: string) => {
    if (isAudienceWindow) return
    try {
      localStorage.setItem(key, value)
    } catch {
      /* 저장 공간 부족 또는 차단 */
    }
  },
  removeItem: (key: string) => {
    if (isAudienceWindow) return
    try {
      localStorage.removeItem(key)
    } catch {
      /* 차단 */
    }
  },
}))
