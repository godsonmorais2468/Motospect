import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/utils/format'

export function Card({ className, hover, ...rest }: ComponentProps<'div'> & { hover?: boolean }) {
  return <div className={cn('card', hover && 'card-hover', className)} {...rest} />
}

export function CardHeader({ title, subtitle, action, icon, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pt-5', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">{icon}</div>}
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/** Page title block: title and description on the left, actions on the right. */
export function PageHeader({ title, subtitle, actions, eyebrow, aside }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5 text-xs font-semibold text-accent">{eyebrow}</div>}
        <h1 className="text-[26px] leading-tight font-bold tracking-[-0.025em] text-ink sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {(actions || aside) && (
        <div className="flex flex-wrap items-center gap-2">
          {aside}
          {actions}
        </div>
      )}
    </div>
  )
}

export function KeyValue({ label, value, mono, className }: { label: ReactNode; value: ReactNode; mono?: boolean; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="text-xs font-medium text-subtle">{label}</div>
      <div className={cn('mt-0.5 truncate text-sm font-semibold text-ink', mono && 'tnum font-mono text-[13px] tracking-tight')}>{value || '—'}</div>
    </div>
  )
}
