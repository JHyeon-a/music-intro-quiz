/**
 * 진행하는 창(한 화면 모드, 진행자 화면)의 버튼에서 부르는 동작.
 * 효과음을 내므로 반드시 사용자 클릭 핸들러 안에서만 부를 것 (관객 창에서는 쓰지 않는다).
 */
import type { GameMode, Id } from '../../../types'
import { prefersReducedMotion } from '../../../lib/motion'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { toast } from '../../../store/ui'
import { playOpenSound } from '../question/draw'
import { describeUndo } from './gameText'

/** 칸 열기: 랜덤으로 한 곡을 뽑아 문제를 연다 (곡이 여러 개면 공 뽑기 연출과 함께) */
export function openCell(genreId: Id, eraId: Id): void {
  const result = useGame.getState().openCell(genreId, eraId, { draw: !prefersReducedMotion() })
  if (result === 'ok') playOpenSound()
  else if (result === 'empty') toast('이 칸에 남은 곡이 없어요', 'error')
}

/** 마지막으로 한 일을 되돌리고 무엇을 되돌렸는지 알려 준다 */
export function undoLast(): void {
  const result = useGame.getState().undo()
  if (!result) {
    playSfx('error')
    toast('되돌릴 게 없어요')
    return
  }
  playSfx('select')
  toast(describeUndo(result), 'success')
}

/** 점수·진행을 지우고 새 게임 */
export function restartGame(mode: GameMode): void {
  useGame.getState().startNewGame(mode)
  playSfx('start')
  toast('새 게임을 시작했어요', 'success')
}
