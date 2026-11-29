import { useState } from 'react'
import type { GameMode } from '../../../types'
import { ConfirmDialog, PixelButton, type ButtonSize } from '../../../components/ui'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { useUi } from '../../../store/ui'
import { restartGame, undoLast } from './gameCommands'

interface ActionProps {
  size?: ButtonSize
  className?: string
}

/** 메뉴로 (게임은 그대로 남아서 메뉴의 "이어하기"로 돌아올 수 있다) */
export function MenuButton({ size = 'md', className }: ActionProps) {
  const go = useUi((s) => s.go)
  return (
    <PixelButton
      size={size}
      className={className}
      onClick={() => {
        playSfx('select')
        useGame.getState().stopPlayback()
        go('menu')
      }}
    >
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

/** 새 게임 (확인 창을 거친다) */
export function NewGameButton({ mode, size = 'md', className }: ActionProps & { mode: GameMode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <PixelButton
        size={size}
        variant="berry"
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          playSfx('select')
          setOpen(true)
        }}
      >
        새 게임
      </PixelButton>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => restartGame(mode)}
        title="새 게임을 시작할까요?"
        description="지금 점수와 진행 상황이 모두 지워져요. 등록한 곡과 팀은 그대로예요."
        confirmLabel="새로 시작"
        danger
      />
    </>
  )
}
