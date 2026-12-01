/** 움직임 줄이기 설정을 컴포넌트 밖(스토어·클릭 처리)에서 읽는다. 컴포넌트 안에서는 motion의 useReducedMotion을 쓴다. */
export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
