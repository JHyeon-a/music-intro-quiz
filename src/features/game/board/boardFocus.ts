/**
 * 문제가 닫힌 뒤 키보드 포커스를 게임판으로 돌려주기.
 * (문제를 연 칸이 다 쓰여 disabled가 되거나, 진행자 화면처럼 칸이 다시 그려지면 포커스가 <body>로 빠지므로)
 */

/** 게임판(role="table")의 aria-label */
export const BOARD_LABEL = '게임판'

/** 칸 버튼의 data-board-cell 값 */
export function boardCellKey(genreId: string, eraId: string): string {
  return `${genreId}/${eraId}`
}

/**
 * from(칸 버튼 또는 칸 키)이 아직 고를 수 있는 칸이면 그 칸으로,
 * 아니면 문서 순서상 그 다음(없으면 마지막) 고를 수 있는 칸으로, 고를 칸이 없으면 게임판 자체로 포커스를 옮긴다.
 * 옮겼으면 true.
 */
export function focusBoard(from?: Element | string | null): boolean {
  const board = document.querySelector<HTMLElement>(`[role="table"][aria-label="${BOARD_LABEL}"]`)
  if (!board) return false
  const cells = Array.from(board.querySelectorAll<HTMLButtonElement>('button[data-board-cell]'))
  const enabled = cells.filter((c) => !c.disabled)
  const anchor = typeof from === 'string' ? (cells.find((c) => c.dataset.boardCell === from) ?? null) : (from ?? null)

  let target: HTMLElement | undefined
  if (anchor instanceof HTMLButtonElement && enabled.includes(anchor)) target = anchor
  else if (anchor?.isConnected) {
    target =
      enabled.find((c) => anchor.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) ??
      enabled[enabled.length - 1]
  } else target = enabled[0]

  // 고를 칸이 없으면 게임판 자체 (칸을 고를 수 있는 창에서만 tabindex="-1"이 있다)
  target ??= board.hasAttribute('tabindex') ? board : undefined
  if (!target) return false
  target.focus({ preventScroll: true })
  return true
}
