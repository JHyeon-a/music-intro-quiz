/**
 * 공 뽑기 연출의 시간표와 효과음.
 * 곡은 칸을 여는 순간 이미 정해지고(store/game.ts), 이 연출은 공이 나오는 모습만 보여 준다.
 * 시간 재기와 효과음은 진행하는 창(QuestionControls)이 맡고, 그림은 문제 화면(LotteryDraw)이 그린다.
 */
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'

/** 공이 섞이는 시간 */
export const DRAW_MIX_MS = 800
/** 뽑힌 공이 관을 타고 나와 커지는 시간 */
export const DRAW_PICK_MS = 450
/** 뽑힌 번호를 보여 주는 시간 */
export const DRAW_HOLD_MS = 750
/** 이만큼 지나면 진행하는 창이 연출을 끝낸다 */
export const DRAW_TOTAL_MS = DRAW_MIX_MS + DRAW_PICK_MS + DRAW_HOLD_MS
/** 뽑힌 공이 관 위로 톡 나오는 순간 (공 나오는 소리를 여기에 맞춘다, LotteryDraw의 길과 같게) */
export const DRAW_POP_MS = DRAW_MIX_MS + Math.round(DRAW_PICK_MS * 0.45)

let stopRattle: (() => void) | null = null
let pickedSeq: number | null = null

/** 칸 열기·랜덤 뽑기 직후 (클릭 처리기 안에서): 공 뽑기가 시작됐으면 섞는 소리, 아니면 선물 여는 소리 */
export function playOpenSound(): void {
  stopRattle?.()
  stopRattle = null
  if (useGame.getState().current?.draw) {
    pickedSeq = null
    stopRattle = playSfx('draw')
  } else {
    playSfx('open')
  }
}

/** 공이 나오는 순간 (시간이 됐거나 건너뛰기). 문제마다 한 번만 소리가 난다. */
export function playDrawPicked(seq: number): void {
  if (pickedSeq === seq) return
  pickedSeq = seq
  stopRattle?.()
  stopRattle = null
  playSfx('drawn')
}

/** 연출이 다른 이유로 끝났을 때 (재생 버튼·문제 닫기 등): 섞는 소리만 끈다 */
export function stopDrawSound(): void {
  stopRattle?.()
  stopRattle = null
}

/** 그 문제(seq)의 공 뽑기 연출이 아직 진행 중인지 */
export function isDrawing(seq: number): boolean {
  const q = useGame.getState().current
  return !!q?.draw && q.seq === seq
}

/** 건너뛰기: 공이 나오는 소리를 내고 바로 문제로 (진행하는 창의 클릭·키 처리기에서) */
export function skipDraw(): void {
  const g = useGame.getState()
  const q = g.current
  if (!q?.draw) return
  playDrawPicked(q.seq)
  g.finishDraw(q.seq)
}
