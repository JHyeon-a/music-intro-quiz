import { createContext, useContext } from 'react'

/** 무대가 화면에서 몇 배로 커졌는지 (무대 안에서 실제 해상도로 그려야 하는 것: 영상·눈 등) */
export const StageScaleContext = createContext(1)

export function useStageScale(): number {
  return useContext(StageScaleContext)
}
