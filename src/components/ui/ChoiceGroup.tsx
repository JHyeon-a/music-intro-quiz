import { useRef, type KeyboardEvent } from 'react'

export interface Choice<T extends string> {
  value: T
  label: string
}

export interface ChoiceGroupProps<T extends string> {
  options: readonly Choice<T>[]
  value: T
  onChange: (value: T) => void
  /** 묶음 이름 (보이는 제목이 있으면 labelledBy로 그 제목을 가리킨다) */
  label?: string
  labelledBy?: string
  describedBy?: string
  size?: 'sm' | 'md'
  className?: string
}

/**
 * 여러 개 중 하나를 고르는 버튼 묶음 (라디오 버튼).
 * 고른 칸만 Tab으로 들어가고, 화살표·Home·End로 옮기면 바로 고른다.
 */
export function ChoiceGroup<T extends string>({
  options,
  value,
  onChange,
  label,
  labelledBy,
  describedBy,
  size = 'md',
  className = '',
}: ChoiceGroupProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const selected = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = options.length
    let next = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % n
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + n) % n
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = n - 1
    if (next < 0) return
    e.preventDefault()
    refs.current[next]?.focus()
    if (options[next].value !== value) onChange(options[next].value)
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={`grid gap-2 ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o, i) => {
        const checked = i === selected
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => {
              if (!checked) onChange(o.value)
            }}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`px-frame min-w-0 font-pixel pixel-crisp leading-tight transition-colors duration-100 active:translate-y-px ${
              size === 'sm' ? 'min-h-9 px-2 py-1.5 text-sm' : 'min-h-11 px-3 py-2 text-base'
            } ${
              checked
                ? 'bg-night-600 text-gold-300 [--px-c:var(--color-gold-400)]'
                : 'px-frame-soft bg-night-700 text-mist-300 hover:bg-night-600 hover:text-cream'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
