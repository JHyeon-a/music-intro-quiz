import { createContext, useContext } from 'react'

/** 무대가 화면에서 가로·세로로 몇 배 커졌는지 (무대 안에서 화면 해상도로 그려야 하는 것: 영상·눈 등) */
export interface StageScale {
  x: number
  y: number
}

export const StageScaleContext = createContext<StageScale>({ x: 1, y: 1 })

export function useStageScale(): StageScale {
  return useContext(StageScaleContext)
}
