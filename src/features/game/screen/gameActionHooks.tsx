import { useState, type ReactNode } from 'react'
import type { GameMode } from '../../../types'
import { ConfirmDialog } from '../../../components/ui'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { leaderIds, scoreOf } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { toast, useUi } from '../../../store/ui'
import { useScoreVisibility } from '../useScoreVisibility'
import { GameLogDialog } from './GameLog'
import { restartGame } from './gameCommands'
import { formatScore } from './gameText'

/*
 * 게임 메뉴 동작 (진행자 화면의 버튼들과 한 화면 모드 진행 매대가 같이 쓴다).
 * 확인 창이 필요한 동작은 ask()와 함께 그릴 창(dialog)을 돌려준다.
 */

/** 메뉴로 (게임은 그대로 남아서 메뉴의 "이어하기"로 돌아올 수 있다) */
export function goToMenu(): void {
  playSfx('select')
  useGame.getState().stopPlayback()
  useUi.getState().go('menu')
}

const KEEP_GOING = "우승 화면에서 '계속하기'를 누르면 이어서 할 수 있어요."

/** 게임 끝내기 확인 창 설명: 점수를 보여 주는 창이면 누가 우승하는지(동점이면 공동 우승)까지 알려 준다 */
function endGameDescription(names: string[], score: number, showScores: boolean): string {
  if (!showScores || !names.length) return `지금 1등인 팀 우승으로 끝나요. 1등이 동점이면 공동 우승이에요. ${KEEP_GOING}`
  const who = `${names.join('·')}(${formatScore(score)}점)`
  if (names.length === 1) return `지금 1등인 ${who} 우승으로 끝나요. ${KEEP_GOING}`
  return `1등이 동점이라 ${who} 공동 우승으로 끝나요. ${KEEP_GOING}`
}

export interface DialogAction {
  /** 버튼을 눌렀을 때 (확인 창을 띄운다) */
  ask(): void
  /** 확인 창 (버튼 옆에 같이 그린다) */
  dialog: ReactNode
}

/**
 * 게임 끝내기 (확인 창을 거친다): 지금 1등(동점이면 모두)을 우승으로 우승 화면을 띄운다.
 * 우승 조건이 '진행자가 끝낼 때'면 게임을 끝내는 유일한 방법이라 눈에 띄게, 목표 점수 규칙에서도 쓸 수 있다.
 */
export function useEndGame(): DialogAction & { hostRule: boolean } {
  const [open, setOpen] = useState(false)
  const hostRule = useLibrary((s) => s.settings.winRule === 'host')
  const teams = useLibrary((s) => s.teams)
  const scores = useGame((s) => s.scores)
  // 한 화면 모드에서 점수를 숨기는 중이면 확인 창에도 누가 1등인지 쓰지 않는다 (진행자 화면은 늘 보여 준다)
  const showScores = useScoreVisibility() === 'all'
  const leaders = [...leaderIds(teams, scores)]
  const names = leaders.map((id) => teams.find((t) => t.id === id)?.name ?? '')

  const ask = () => {
    const g = useGame.getState()
    if (g.current) {
      playSfx('error')
      toast('문제를 마친 뒤에 끝낼 수 있어요')
      return
    }
    if (!leaders.length) {
      playSfx('error')
      toast('아직 점수를 딴 팀이 없어요')
      return
    }
    playSfx('select')
    setOpen(true)
  }

  const end = () => {
    if (useGame.getState().finishGame()) return
    playSfx('error')
    toast('지금은 게임을 끝낼 수 없어요')
  }

  return {
    ask,
    hostRule,
    dialog: (
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={end}
        title="게임을 끝낼까요?"
        description={endGameDescription(names, leaders.length ? scoreOf(scores, leaders[0]) : 0, showScores)}
        confirmLabel="끝내기"
      />
    ),
  }
}

/** 새 게임 (확인 창을 거친다) */
export function useNewGame(mode: GameMode): DialogAction {
  const [open, setOpen] = useState(false)
  return {
    ask: () => {
      playSfx('select')
      setOpen(true)
    },
    dialog: (
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => restartGame(mode)}
        title="새 게임을 시작할까요?"
        description="지금 점수와 진행 상황이 모두 지워져요. 등록한 곡과 팀은 그대로예요."
        confirmLabel="새로 시작"
        danger
      />
    ),
  }
}

/** 진행 기록 창 열기 + 기록 수 + 창 (버튼 옆에 같이 그린다) */
export function useGameLog(hideUnrevealed: boolean): { show(): void; count: number; dialog: ReactNode } {
  const [open, setOpen] = useState(false)
  const count = useGame((s) => s.log.length)
  return {
    show: () => {
      playSfx('select')
      setOpen(true)
    },
    count,
    dialog: <GameLogDialog open={open} onClose={() => setOpen(false)} hideUnrevealed={hideUnrevealed} />,
  }
}
