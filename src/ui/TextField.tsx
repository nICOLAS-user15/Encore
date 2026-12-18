import { useId } from 'react'

type TextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** `true` = multi-line field (textarea). */
  multiline?: boolean
  /** Longest text the field accepts. */
  maxLength?: number
  /** A day or a time of day: the phone's own picker opens. Single-line only. */
  type?: 'text' | 'date' | 'time'
  /** Latest value accepted (`type="date"`: "YYYY-MM-DD"). */
  max?: string
}

/** Text field with a label, in the app's style (thick border, font ≥ 16px). */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  maxLength,
  type = 'text',
  max,
}: TextFieldProps) {
  // useId generates a unique id to link the <label> to the field (accessibility).
  const id = useId()
  const classes =
    'w-full resize-none rounded-sm border border-line-strong bg-background px-3 py-2 text-text placeholder:text-muted focus:border-text'

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          rows={2}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
          className={classes}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          max={max}
          onChange={(event) => onChange(event.target.value)}
          className={`min-h-12 ${classes}`}
        />
      )}
    </div>
  )
}
