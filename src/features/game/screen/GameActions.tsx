import type { GameMode } from '../../../types'
import { PixelButton, type ButtonSize } from '../../../components/ui'
import { goToMenu, useEndGame, useGameLog, useNewGame } from './gameActionHooks'
import { undoLast } from './gameCommands'

interface ActionProps {
  size?: ButtonSize
  className?: string
}

export function MenuButton({ size = 'md', className }: ActionProps) {
  return (
    <PixelButton size={size} className={className} onClick={goToMenu}>
      메뉴
    </PixelButton>
  )
}

/** 마지막으로 한 일 되돌리기 (칸 열기·곡 뽑기·정답 처리·점수 조정 등) */
export function UndoButton({ size = 'md', className }: ActionProps) {
  return (
    <PixelButton size={size} className={className} onClick={undoLast}>
      되돌리기
    </PixelButton>
  )
}

export function EndGameButton({ size = 'md', className }: ActionProps) {
  const { ask, hostRule, dialog } = useEndGame()
  return (
    <>
      <PixelButton
        size={size}
        variant={hostRule ? 'pine' : 'night'}
        className={className}
        aria-haspopup="dialog"
        onClick={ask}
      >
        게임 끝내기
      </PixelButton>
      {dialog}
    </>
  )
}

export function NewGameButton({ mode, size = 'md', className }: ActionProps & { mode: GameMode }) {
  const { ask, dialog } = useNewGame(mode)
  return (
    <>
      <PixelButton size={size} variant="berry" className={className} aria-haspopup="dialog" onClick={ask}>
        새 게임
      </PixelButton>
      {dialog}
    </>
  )
}

interface LogButtonProps {
  size?: ButtonSize
  className?: string
  /**
   * 정답을 공개하지 않고 넘어간 곡의 제목을 가릴지.
   * 한 화면 모드는 모두가 보는 화면이라 가리고(보기 버튼으로 잠깐 확인), 진행자 화면은 보여준다.
   */
  hideUnrevealed: boolean
}

/** "기록" 버튼 + 진행 기록 창 */
export function LogButton({ size = 'md', className, hideUnrevealed }: LogButtonProps) {
  const { show, count, dialog } = useGameLog(hideUnrevealed)
  return (
    <>
      <PixelButton size={size} className={className} aria-haspopup="dialog" onClick={show}>
        기록
        {count > 0 && <span className="font-sans text-xs font-semibold text-mist-300">{count}</span>}
      </PixelButton>
      {dialog}
    </>
  )
}
