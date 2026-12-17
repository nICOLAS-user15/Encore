import { cn } from '../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive'

const variantClasses: Record<ButtonVariant, string> = {
  // Disabled: neutral, not a muddy 40% red (it is not the screen's action until it can be).
  primary:
    'border-accent bg-accent tracking-wide text-text uppercase shadow-glow hover:border-accent-pressed active:border-accent-pressed hover:bg-accent-pressed active:bg-accent-pressed active:shadow-edge disabled:border-line-strong disabled:bg-surface disabled:text-muted disabled:shadow-none disabled:opacity-100',
  secondary:
    'border-line-strong bg-transparent text-text hover:border-text active:border-text',
  ghost: 'border-transparent bg-transparent text-muted hover:text-text active:text-text',
  destructive:
    'border-text bg-text tracking-wide text-background uppercase hover:border-muted active:border-muted hover:bg-muted active:bg-muted',
}

/** The look of a button, shared by `Button` and `ButtonLink`. */
export function buttonClasses(variant: ButtonVariant, fullWidth: boolean): string {
  return cn(
    // min-h-12 = 48px: minimum touch target.
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border px-5',
    'font-display text-lg font-semibold',
    'disabled:pointer-events-none disabled:opacity-40',
    // Sinks a bit under the finger: confirms the touch even before the action finishes.
    'transition duration-100 active:scale-[0.97]',
    variantClasses[variant],
    fullWidth && 'w-full',
  )
}
