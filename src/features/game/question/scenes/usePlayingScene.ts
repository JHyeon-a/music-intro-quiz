import { useState } from 'react'
import { SCENE_COUNT } from './PlayingScene'

/** 앱을 열 때 장면 순서를 한 번 섞어 둔다 (렌더링 중에는 랜덤을 쓰지 않도록) */
const ORDER: number[] = (() => {
  const list = Array.from({ length: SCENE_COUNT }, (_, i) => i)
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
})()

/**
 * 노래가 나오기 시작할 때마다 다음 장면을 고른다.
 * 섞어 둔 순서를 따라가므로 같은 장면이 연달아 나오지 않고 골고루 돈다.
 * seed(문제 번호)로 문제마다 시작하는 장면을 바꾼다. 재생 중이 아니면 null.
 */
export function usePlayingScene(playing: boolean, seed: number): number | null {
  const [state, setState] = useState({ playing: false, plays: 0 })
  if (playing !== state.playing) {
    setState({ playing, plays: playing ? state.plays + 1 : state.plays })
  }
  if (!playing || state.plays === 0) return null
  const k = (((seed + state.plays - 1) % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT
  return ORDER[k]
}
