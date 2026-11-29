import { useState } from 'react'
import { ConfirmDialog, PixelButton, PixelPanel } from '../../components/ui'
import { defaultLibrary } from '../../lib/libraryIO'
import { useGame } from '../../store/game'
import { emptyGame } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { toast } from '../../store/ui'
import { formatNumber } from './helpers'
import { PanelNote } from './parts'

/** 모든 데이터 초기화 */
export function DangerPanel() {
  const songCount = useLibrary((s) => s.songs.length)
  const [open, setOpen] = useState(false)

  const reset = () => {
    // 게임 화면 창에서 노래가 나오고 있으면 먼저 멈춘다
    useGame.getState().stopPlayback()
    useLibrary.getState().replaceLibrary(defaultLibrary())
    useGame.setState({ ...emptyGame() })
    toast('처음 상태로 되돌렸어요', 'success')
  }

  return (
    <PixelPanel title="위험 구역" className="[--px-c:var(--color-berry-500)]">
      <PanelNote>
        등록한 곡, 팀, 장르·연도, 점수 규칙, 진행 중인 게임을 모두 지우고 처음 상태로 돌려요. 되돌릴 수
        없으니 필요하면 먼저 곡 목록을 파일로 내보내 두세요.
      </PanelNote>
      <PixelButton variant="berry" className="mt-5" onClick={() => setOpen(true)}>
        모든 데이터 초기화
      </PixelButton>

      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={reset}
        danger
        title="모든 데이터를 초기화할까요?"
        description={`${songCount > 0 ? `등록한 곡 ${formatNumber(songCount)}곡과 ` : ''}팀, 설정, 진행 중인 게임이 모두 사라져요. 되돌릴 수 없어요.`}
        confirmLabel="초기화"
      />
    </PixelPanel>
  )
}
