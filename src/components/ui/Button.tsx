import type { ButtonHTMLAttributes, Ref } from 'react'

export type ButtonVariant = 'gold' | 'berry' | 'pine' | 'night' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl'

export interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** 픽셀 폰트 사용 (기본: md 이상은 true) */
  pixel?: boolean
  /**
   * 선택된 상태 표시. 기본으로 aria-pressed도 켠다 (토글 버튼).
   * 토글이 아닌 "재생 중" 표시 등에 쓸 땐 aria-pressed={undefined}를 같이 넘길 것.
   */
  active?: boolean
  ref?: Ref<HTMLButtonElement>
}

const VARIANT: Record<ButtonVariant, string> = {
  gold: 'bg-gold-400 text-night-900 px-frame [--px-c:var(--color-gold-400)] hover:bg-gold-300 hover:[--px-c:var(--color-gold-300)]',
  berry:
    'bg-berry-500 text-cream px-frame [--px-c:var(--color-berry-500)] hover:bg-berry-300 hover:[--px-c:var(--color-berry-300)]',
  pine: 'bg-pine-500 text-cream px-frame [--px-c:var(--color-pine-500)] hover:bg-pine-300 hover:[--px-c:var(--color-pine-300)]',
  night: 'bg-night-700 text-cream px-frame px-frame-soft hover:bg-night-600 hover:[--px-c:var(--color-gold-400)]',
  ghost: 'bg-transparent text-mist-300 hover:text-cream hover:bg-night-700/60',
}

/** 선택된 상태: 바탕색이 겹쳐서 순서에 따라 안 보이는 일이 없도록 VARIANT 대신 쓴다 */
const ACTIVE: Record<ButtonVariant, string> = {
  gold: VARIANT.gold,
  berry: VARIANT.berry,
  pine: VARIANT.pine,
  night: 'bg-night-600 text-cream px-frame [--px-c:var(--color-gold-400)]',
  ghost: 'bg-night-700 text-cream',
}

const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-sm gap-1.5',
  md: 'min-h-11 px-4 py-2 text-base gap-2',
  lg: 'min-h-13 px-6 py-3 text-xl gap-2.5',
  xl: 'min-h-16 px-8 py-4 text-2xl gap-3',
}

/** 픽셀 테두리 버튼. 디자인 시안 C의 기본 버튼. */
export function PixelButton({
  variant = 'night',
  size = 'md',
  pixel,
  active = false,
  className = '',
  type = 'button',
  ...rest
}: PixelButtonProps) {
  const usePixel = pixel ?? size !== 'sm'
  return (
    <button
      type={type}
      className={[
        'relative inline-flex select-none items-center justify-center whitespace-nowrap leading-none transition-[background-color,transform] duration-100',
        'active:translate-y-px disabled:pointer-events-none disabled:opacity-40',
        active ? ACTIVE[variant] : VARIANT[variant],
        SIZE[size],
        usePixel ? 'font-pixel pixel-crisp' : 'font-sans font-semibold',
        className,
      ].join(' ')}
      aria-pressed={active || undefined}
      {...rest}
    />
  )
}
