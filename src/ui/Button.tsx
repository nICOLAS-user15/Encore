import type { ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cn } from '../lib/cn'
import { buttonClasses, type ButtonVariant } from './buttonStyles'

type Look = {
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

export function Button({
  variant = 'secondary',
  fullWidth = false,
  type = 'button',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & Look) {
  return (
    <button
      type={type}
      className={cn(buttonClasses(variant, fullWidth), className)}
      {...props}
    />
  )
}

/** A link with the look of a button: for an action that only opens another screen. */
export function ButtonLink({
  variant = 'secondary',
  fullWidth = false,
  className,
  ...props
}: Omit<LinkProps, 'className'> & Look & { className?: string }) {
  return <Link className={cn(buttonClasses(variant, fullWidth), className)} {...props} />
}
