import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { PixelSprite, type Sprite } from '../../components/pixel'

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'disabled' | 'children'> {
  /** 화면 낭독기와 툴팁에 쓰는 이름 (아이콘만 있는 버튼이라 꼭 필요) */
  label: string
  icon: Sprite
  onClick: () => void
  /**
   * 누를 수 없는 상태. 진짜 disabled 대신 aria-disabled를 써서
   * 순서를 옮기다 맨 끝에 닿아도 포커스가 사라지지 않게 한다.
   */
  disabled?: boolean
  tone?: 'night' | 'danger'
}

/** 44px 정사각 픽셀 아이콘 버튼 (순서 옮기기·삭제·±) */
export function IconButton({ label, icon, onClick, disabled = false, tone = 'night', className = '', ...rest }: IconButtonProps) {
  const toneClass = disabled
    ? 'cursor-not-allowed opacity-35'
    : tone === 'danger'
      ? 'hover:bg-berry-700 hover:[--px-c:var(--color-berry-300)]'
      : 'hover:bg-night-600 hover:[--px-c:var(--color-gold-400)]'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick()
      }}
      className={`px-frame px-frame-thin px-frame-mist grid size-11 shrink-0 place-items-center bg-night-700 text-cream transition-colors duration-100 active:translate-y-px ${toneClass} ${className}`}
      {...rest}
    >
      <PixelSprite sprite={icon} scale={2} />
    </button>
  )
}

/** 입력 아래에 붙는 오류 문구. 대비를 위해 버건디 바탕 + 크림 글자. */
export function InlineError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-2 inline-block bg-berry-700 px-2.5 py-1 text-sm font-semibold text-cream">
      {children}
    </p>
  )
}

/** 패널 제목 옆 "2 / 12" */
export function CountBadge({ count, max }: { count: number; max: number }) {
  return (
    <span className="font-pixel pixel-crisp text-sm text-mist-300">
      <span aria-hidden="true">
        {count} / {max}
      </span>
      <span className="sr-only-text">
        최대 {max}개 중 {count}개
      </span>
    </span>
  )
}

/** 화면 낭독기 전용 알림 영역 */
export function LiveRegion({ message }: { message: string }) {
  return (
    <p className="sr-only-text" aria-live="polite">
      {message}
    </p>
  )
}

/** 패널 안 작은 설명 */
export function PanelNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-sm leading-relaxed text-mist-300 ${className}`}>{children}</p>
}
