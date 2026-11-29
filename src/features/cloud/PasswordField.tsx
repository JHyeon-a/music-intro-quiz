import type { ReactNode } from 'react'
import { PixelSprite, type Sprite } from '../../components/pixel'
import { FieldShell, PixelButton, inputClass } from '../../components/ui'
import { passwordStrength } from '../../lib/cloud'

/** 11×7 픽셀 눈 아이콘 (글자색을 따라감) */
const EYE: Sprite = {
  w: 11,
  h: 7,
  palette: { X: 'currentColor' },
  frames: [
    [
      '...XXXXX...',
      '.XX.....XX.',
      'X...XXX...X',
      'X..XXXXX..X',
      'X...XXX...X',
      '.XX.....XX.',
      '...XXXXX...',
    ],
  ],
}

export interface PasswordFieldProps {
  label: string
  /** form.elements에서 찾을 때 쓰는 이름 */
  name: string
  value: string
  onChange: (value: string) => void
  /** 글자를 보여 줄지 */
  visible: boolean
  /** 있으면 오른쪽에 "보기" 토글 버튼을 그린다 */
  onToggleVisible?: () => void
  autoComplete: 'new-password' | 'current-password'
  hint?: ReactNode
  error?: string | null
}

/** 비밀번호 입력칸 + 보기 토글 (aria-pressed) */
export function PasswordField({
  label,
  name,
  value,
  onChange,
  visible,
  onToggleVisible,
  autoComplete,
  hint,
  error,
}: PasswordFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ inputId, describedBy }) => (
        <div className="flex items-stretch gap-3">
          <input
            id={inputId}
            name={name}
            type={visible ? 'text' : 'password'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoComplete={autoComplete}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={200}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            className={`${inputClass} min-w-0 flex-1`}
          />
          {onToggleVisible && (
            <PixelButton
              variant="night"
              size="md"
              active={visible}
              aria-pressed={visible}
              aria-label="비밀번호 보기"
              onClick={onToggleVisible}
              className="shrink-0"
            >
              <PixelSprite sprite={EYE} scale={2} className={visible ? 'text-gold-300' : 'text-mist-300'} />
              <span aria-hidden="true">보기</span>
            </PixelButton>
          )}
        </div>
      )}
    </FieldShell>
  )
}

const LEVEL_LABEL = ['', '약해요', '보통이에요', '튼튼해요'] as const
const LEVEL_COLOR = ['', 'bg-berry-300', 'bg-gold-400', 'bg-pine-300'] as const

/** 저장할 때 비밀번호 칸 아래에 붙는 세기 안내 (FieldShell의 <p> 안에 들어가므로 span만 쓴다) */
export function PasswordStrengthHint({ password }: { password: string }) {
  const level = passwordStrength(password)
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {password && (
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex gap-1" aria-hidden="true">
            {[1, 2, 3].map((i) => (
              <span key={i} className={`inline-block h-2 w-5 ${i <= level ? LEVEL_COLOR[level] : 'bg-night-500'}`} />
            ))}
          </span>
          <span className="text-mist-300">{level === 0 ? '6자 이상 입력해 주세요' : `세기: ${LEVEL_LABEL[level]}`}</span>
        </span>
      )}
      <span>6자 이상 · 영문과 숫자를 섞으면 더 안전해요</span>
    </span>
  )
}
