/**
 * 8비트 효과음 — 임시 자리표시자.
 * (효과 담당 작업에서 WebAudio 구현으로 교체한다. 이름은 유지.)
 */
export type SfxName =
  | 'start' // 시작 화면 START
  | 'select' // 메뉴·버튼 선택
  | 'open' // 칸 열기 (선물 여는 소리)
  | 'tick' // 재생 버튼
  | 'reveal' // 정답 공개 팡파르 짧게
  | 'coin' // 점수 획득
  | 'pass' // 아무도 못 맞힘
  | 'win' // 우승
  | 'error'

export function playSfx(_name: SfxName): void {}
