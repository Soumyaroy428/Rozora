import type { ButtonHTMLAttributes } from 'react';

export function LandingButton({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'accent';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex cursor-pointer items-center justify-center rounded-xl font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

  const variants = {
    primary:
      'bg-brand text-white hover:bg-brand-dark focus:ring-brand/20 shadow-sm shadow-brand/15',
    secondary:
      'bg-surface text-text hover:bg-surface-muted border border-border-subtle focus:ring-brand/20',
    outline: 'border border-border-subtle text-text bg-white hover:bg-surface focus:ring-brand/20',
    ghost: 'text-text-muted hover:bg-surface focus:ring-brand/20',
    accent: 'bg-amber-600 text-white hover:bg-amber-700 focus:ring-amber-500/30 shadow-lg',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-5 py-3 text-sm',
    lg: 'px-8 py-4 text-base',
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  );
}
