import { useId } from 'react'
import type { ScreenStyle } from '../../types'
import { ChoiceGroup, PixelPanel, type Choice } from '../../components/ui'
import { playSfx } from '../../lib/sfx'
import { useLibrary } from '../../store/library'

const CHOICES: readonly Choice<ScreenStyle>[] = [
  { value: 'market', label: '크리스마스 마켓' },
  { value: 'classic', label: '클래식' },
]

function styleHint(style: ScreenStyle): string {
  return style === 'market'
    ? '크리스마스 마켓 그림 위에 게임판을 그려요. 한 화면 모드는 아래 나무 매대의 버튼으로 진행해요.'
    : '밤하늘 배경에 점수판과 게임판을 그려요. 한 화면 모드는 칸을 누르면 문제 창이 떠요.'
}

/** 게임 화면 모양 고르기 (한 화면 모드 · 게임 화면(TV) 창에 같이 쓴다) */
export function ScreenStylePanel() {
  const style = useLibrary((s) => s.settings.screenStyle)
  const labelId = useId()
  const hintId = useId()

  return (
    <PixelPanel title="게임 화면 모양">
      <p id={labelId} className="mb-1.5 text-sm font-semibold text-mist-300">
        모두가 보는 화면
      </p>
      <ChoiceGroup
        options={CHOICES}
        value={style}
        onChange={(next) => {
          useLibrary.getState().setScreenStyle(next)
          playSfx('select')
        }}
        labelledBy={labelId}
        describedBy={hintId}
      />
      <p id={hintId} className="mt-2 text-sm leading-relaxed text-mist-300">
        {styleHint(style)} 한 화면 모드와 게임 화면(TV) 창에 같이 적용되고, 진행자 화면은 그대로예요.
      </p>
    </PixelPanel>
  )
}
