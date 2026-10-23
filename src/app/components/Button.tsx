import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Link } from 'wouter'
import styles from './Button.module.css'

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'
type Size = 'md' | 'sm'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={[styles.button, styles[variant], styles[size], className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  )
})

export function ButtonLink({
  href,
  variant = 'secondary',
  size = 'md',
  children,
  onClick,
}: {
  href: string
  variant?: Variant
  size?: Size
  children: React.ReactNode
  onClick?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={[styles.button, styles[variant], styles[size]].join(' ')}
    >
      {children}
    </Link>
  )
}
