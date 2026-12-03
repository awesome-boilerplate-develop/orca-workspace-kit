import type React from 'react'
import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function TextField({
  label,
  value,
  error,
  hint,
  placeholder,
  mono,
  action,
  onChange,
  onBlur
}: {
  label: string
  value: string
  error: string | undefined
  hint?: string
  placeholder?: string
  mono?: boolean
  /** A control beside the input (Choose folder…). */
  action?: React.ReactNode
  onChange: (value: string) => void
  onBlur?: () => void
}): React.JSX.Element {
  const id = useId()
  const errorId = useId()
  const hintId = useId()
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex min-w-0 gap-2">
        <Input
          id={id}
          value={value}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          variant={mono ? 'code' : 'default'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
        {action}
      </div>
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
