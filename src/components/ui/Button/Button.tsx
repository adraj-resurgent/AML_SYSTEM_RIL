import Link from 'next/link';
import type { ButtonVariant } from '@/lib/types';
import styles from './Button.module.css';

interface ButtonProps {
  children: React.ReactNode;
  /** "primary" = yellow filled | "outline" = yellow border | "dark" = navy filled */
  variant?: ButtonVariant;
  /** Render as an anchor link instead of a button. */
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Shared button. Renders a Next.js <Link> when `href` is provided,
 * otherwise a native <button>.
 */
export default function Button({
  children,
  variant = 'primary',
  href,
  onClick,
  type = 'button',
  fullWidth = false,
  className = '',
  ariaLabel,
}: ButtonProps) {
  const classes = [
    styles.button,
    styles[variant],
    fullWidth ? styles.fullWidth : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (href) {
    return (
      <Link href={href} className={classes} aria-label={ariaLabel} onClick={onClick}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} onClick={onClick} aria-label={ariaLabel}>
      {children}
    </button>
  );
}
