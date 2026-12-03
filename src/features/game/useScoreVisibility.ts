import type { ScoreVisibility } from '../../types'
import { useGame } from '../../store/game'
import { useLibrary } from '../../store/library'
import { isAudienceWindow } from '../../sync/role'

/**
 * 이 창에서 점수를 얼마나 보여 줄지.
 * 진행자 화면 모드의 진행자 창(노트북)은 진행자만 보므로 늘 다 보여 주고,
 * 모두가 보는 화면(게임 화면 창, 한 화면 모드)은 설정의 점수 공개 범위를 따른다.
 */
export function useScoreVisibility(): ScoreVisibility {
  const setting = useLibrary((s) => s.settings.scoreVisibility)
  const presenterMode = useGame((s) => s.mode === 'presenter')
  return presenterMode && !isAudienceWindow ? 'all' : setting
}
