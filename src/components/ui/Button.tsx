import { Loader2 } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/utils/format'

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'success' | 'subtle'
type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-white shadow-[0_8px_20px_-10px_color-mix(in_srgb,var(--brand-primary)_70%,transparent)] hover:bg-accent-2 hover:shadow-[0_12px_26px_-10px_color-mix(in_srgb,var(--brand-primary)_75%,transparent)]',
  secondary: 'bg-card text-ink shadow-[0_1px_2px_rgba(16,27,60,0.05),0_0_0_1px_var(--c-line)] hover:text-accent hover:shadow-[0_6px_16px_-10px_color-mix(in_srgb,var(--brand-primary)_30%,transparent),0_0_0_1px_var(--c-line-strong)]',
  outline: 'text-accent shadow-[inset_0_0_0_1.5px_var(--c-accent)] hover:bg-accent-soft',
  ghost: 'text-muted hover:text-ink hover:bg-elevated',
  subtle: 'bg-accent-soft text-accent-ink hover:bg-brand-200',
  danger: 'bg-danger text-white hover:brightness-105',
  success: 'bg-ok text-white hover:brightness-105',
}

const SIZES: Record<Size, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-lg',
  sm: 'h-9 px-3.5 text-[13px] gap-1.5 rounded-xl',
  md: 'h-11 px-5 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-[15px] gap-2 rounded-xl',
  xl: 'h-14 px-7 text-base gap-2.5 rounded-2xl',
}

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  iconRight?: ReactNode
  block?: boolean
}

export function Button({ variant = 'primary', size = 'md', loading, icon, iconRight, block, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'relative inline-flex select-none items-center justify-center font-semibold tracking-[-0.005em] whitespace-nowrap transition-[transform,filter,background-color,border-color,box-shadow,color] duration-200 ease-out active:translate-y-0 active:scale-[0.96] disabled:opacity-50 disabled:active:scale-100 disabled:hover:translate-y-0 disabled:hover:brightness-100',
        VARIANTS[variant],
        SIZES[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  )
}

export function IconButton({
  label,
  className,
  size = 'md',
  variant = 'ghost',
  children,
  ...rest
}: ComponentProps<'button'> & { label: string; size?: 'sm' | 'md' | 'lg'; variant?: Variant }) {
  const s = size === 'sm' ? 'size-8 rounded-lg' : size === 'lg' ? 'size-12 rounded-xl' : 'size-10 rounded-xl'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn('inline-flex shrink-0 items-center justify-center transition-[transform,background-color,color,box-shadow] duration-200 active:scale-[0.92] disabled:opacity-40', VARIANTS[variant], s, className)}
      {...rest}
    >
      {children}
    </button>
  )
}
