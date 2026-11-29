import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'

/** 입력칸 공통 모양 (직접 <input className={inputClass}>로도 쓸 수 있다) */
export const inputClass =
  'w-full min-h-11 bg-night-900 px-3 py-2 text-cream placeholder:text-mist-400 px-frame px-frame-thin px-frame-mist ' +
  'outline-none focus:[--px-c:var(--color-gold-400)] focus-visible:outline-none disabled:opacity-50'

interface FieldShellProps {
  label: string
  hint?: ReactNode
  error?: string | null
  className?: string
  children: (ids: { inputId: string; describedBy: string | undefined }) => ReactNode
}

/** 라벨 + 입력 + 도움말/오류를 묶는다 */
export function FieldShell({ label, hint, error, className = '', children }: FieldShellProps) {
  const inputId = useId()
  const hintId = useId()
  const errId = useId()
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={inputId} className="text-sm font-semibold text-mist-300">
        {label}
      </label>
      {children({ inputId, describedBy })}
      {hint && (
        <p id={hintId} className="text-xs text-mist-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="text-sm text-berry-200">
          {error}
        </p>
      )}
    </div>
  )
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string
  hint?: ReactNode
  error?: string | null
  wrapperClassName?: string
  ref?: Ref<HTMLInputElement>
}

export function TextField({ label, hint, error, wrapperClassName, className = '', ...rest }: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={wrapperClassName}>
      {({ inputId, describedBy }) => (
        <input
          id={inputId}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={`${inputClass} ${className}`}
          {...rest}
        />
      )}
    </FieldShell>
  )
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string
  hint?: ReactNode
  error?: string | null
  wrapperClassName?: string
  options: { value: string; label: string }[]
}

export function SelectField({ label, hint, error, wrapperClassName, options, className = '', ...rest }: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={wrapperClassName}>
      {({ inputId, describedBy }) => (
        <select id={inputId} aria-describedby={describedBy} className={`${inputClass} ${className}`} {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value} className="bg-night-900">
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  )
}
