import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'

const control =
  'w-full rounded-lg border border-night-600 bg-night-900 px-3 py-2 text-stone-100 placeholder:text-stone-500 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500 disabled:opacity-60'

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string | null
}

function Wrapper({
  id,
  label,
  hint,
  error,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-gold-400 block text-xs tracking-[0.2em] uppercase">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-stone-500">{hint}</p>}
      {error && <p className="text-xs text-red-300">{error}</p>}
    </div>
  )
}

export function TextField({
  label,
  hint,
  error,
  className = '',
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <Wrapper id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        className={`${control} ${className}`}
        {...props}
      />
    </Wrapper>
  )
}

export function TextArea({
  label,
  hint,
  error,
  className = '',
  ...props
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <Wrapper id={id} label={label} hint={hint} error={error}>
      <textarea id={id} rows={3} className={`${control} ${className}`} {...props} />
    </Wrapper>
  )
}

export function SelectField({
  label,
  hint,
  error,
  className = '',
  children,
  ...props
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Wrapper id={id} label={label} hint={hint} error={error}>
      <select id={id} className={`${control} ${className}`} {...props}>
        {children}
      </select>
    </Wrapper>
  )
}

export function Checkbox({
  label,
  className = '',
  ...props
}: { label: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-2 text-sm ${className}`}>
      <input type="checkbox" className="accent-gold-500 size-4" {...props} />
      {label}
    </label>
  )
}
