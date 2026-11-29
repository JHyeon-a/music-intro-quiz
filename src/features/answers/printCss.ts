/**
 * 정답표 인쇄용 전역 스타일. 정답표 화면이 떠 있을 때만 <style>로 붙는다.
 *
 * 정답표 안쪽은 Tailwind print: 변형으로 꾸미고, 여기서는 정답표를 감싼 바깥(공통 화면 틀,
 * 밤하늘 배경, 제목 줄, 알림 등)만 정리한다:
 * - 정답표([data-answer-sheet])의 조상도 자손도 아닌 요소는 모두 숨긴다.
 * - 조상 요소의 배경·여백·높이 제한·애니메이션 흔적을 지워 흰 종이에 바로 흐르게 한다.
 */
export const PRINT_CSS = `
@media print {
  @page { margin: 12mm; }
  body *:not(:has([data-answer-sheet])):not([data-answer-sheet]):not([data-answer-sheet] *) {
    display: none !important;
  }
  *:has([data-answer-sheet]) {
    background: transparent !important;
    box-shadow: none !important;
    min-height: 0 !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
    opacity: 1 !important;
    transform: none !important;
    filter: none !important;
  }
  html:has([data-answer-sheet]),
  body:has([data-answer-sheet]) {
    background: #fff !important;
    color: #000 !important;
  }
}
`
