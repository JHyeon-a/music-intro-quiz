/** 픽셀 게임처럼 n단계로 뚝뚝 끊기는 easing (motion의 ease에 함수로 넘긴다) */
export function pixelSteps(n: number): (t: number) => number {
  return (t) => (t >= 1 ? 1 : Math.floor(t * n) / n)
}
