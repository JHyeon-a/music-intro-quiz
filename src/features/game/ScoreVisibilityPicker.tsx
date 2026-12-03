import type { ScoreVisibility } from '../../types'
import { ChoiceGroup, type Choice } from '../../components/ui'
import { playSfx } from '../../lib/sfx'
import { useLibrary } from '../../store/library'

const CHOICES: readonly Choice<ScoreVisibility>[] = [
  { value: 'all', label: '모두 공개' },
  { value: 'leader', label: '1등만' },
  { value: 'hidden', label: '비공개' },
]

export interface ScoreVisibilityPickerProps {
  size?: 'sm' | 'md'
  label?: string
  labelledBy?: string
  describedBy?: string
  className?: string
}

/** 점수 공개 범위 고르기 (설정 화면, 진행자 화면). 고르면 게임 화면 창에도 바로 반영된다. */
export function ScoreVisibilityPicker({ size, label, labelledBy, describedBy, className }: ScoreVisibilityPickerProps) {
  const value = useLibrary((s) => s.settings.scoreVisibility)
  return (
    <ChoiceGroup
      options={CHOICES}
      value={value}
      onChange={(next) => {
        useLibrary.getState().setScoreVisibility(next)
        playSfx('select')
      }}
      size={size}
      label={label}
      labelledBy={labelledBy}
      describedBy={describedBy}
      className={className}
    />
  )
}
