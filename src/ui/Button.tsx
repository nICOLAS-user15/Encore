import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../lib/cn'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * `primary` uses the accent color: reserve it for the screen's main action (only one).
   * Only `primary` and `destructive` are in capitals: if every button shouts, none does.
   * `destructive` (light on dark) confirms something that deletes: red
   * means "go" and "record", so it cannot also mean "delete".
   */
  variant?: ButtonVariant
  /** Fills the container's full width. */
  fullWidth?: boolean
}

const variantClasses: Record<ButtonVariant, string> = {
  // Disabled: neutral, not a muddy 40% red (it is not the screen's action until it can be).
  primary:
    'border-accent bg-accent tracking-wide text-text uppercase shadow-glow active:border-accent-pressed active:bg-accent-pressed active:shadow-edge disabled:border-line-strong disabled:bg-surface disabled:text-muted disabled:shadow-none disabled:opacity-100',
  secondary: 'border-line-strong bg-transparent text-text active:border-text',
  ghost: 'border-transparent bg-transparent text-muted active:text-text',
  destructive:
    'border-text bg-text tracking-wide text-background uppercase active:border-muted active:bg-muted',
}

export function Button({
  variant = 'secondary',
  fullWidth = false,
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        // min-h-12 = 48px: minimum touch target.
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border px-5',
        'font-display text-lg font-semibold',
        'disabled:pointer-events-none disabled:opacity-40',
        // Sinks a bit under the finger: confirms the touch even before the action finishes.
        'transition duration-100 active:scale-[0.97]',
        variantClasses[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    />
  )
}
