import { create } from 'zustand'

/**
 * 진행자 화면 ↔ 게임 화면(TV) 창 연결 상태.
 * PresenterScreen이 usePresenterSync() 결과를 써 넣고, 진행 버튼(QuestionControls)이 읽는다.
 */
export interface PresenterConnection {
  /** 게임 화면 창이 상태를 보내오고 있다 */
  connected: boolean
  /** 게임 화면 창을 한 번 클릭했다 (그래야 그 창에서 소리가 난다) */
  armed: boolean
  /** 게임 화면 창이 다른 창에 가려졌거나 최소화됐다 (브라우저가 재생을 미룰 수 있다) */
  hidden: boolean
}

export const usePresenterConnection = create<PresenterConnection>(() => ({ connected: false, armed: false, hidden: false }))
