import { useEffect } from 'react'
import { useGame } from '../../store/game'
import { useLibrary } from '../../store/library'
import { ClassicGameScreen } from './single/ClassicGameScreen'
import { MarketGameScreen } from './single/MarketGameScreen'

/**
 * 한 화면 모드 게임 화면 (view 'game'). 설정의 게임 화면 모양에 따라
 * 마켓(무대 + 진행 매대) 또는 클래식(점수판·게임판 + 문제 창)으로 그린다.
 */
export function GameScreen() {
  const style = useLibrary((s) => s.settings.screenStyle)

  useEffect(() => {
    const g = useGame.getState()
    if (!g.active) g.resumeGame('single')
    else if (g.mode !== 'single') g.setMode('single')
  }, [])

  return style === 'classic' ? <ClassicGameScreen /> : <MarketGameScreen />
}
