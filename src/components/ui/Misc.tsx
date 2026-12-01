import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn, initials } from '@/utils/format'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />
}

export function EmptyState({ icon, title, description, action, className }: { icon: ReactNode; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}
    >
      <div className="relative mb-5">
        <div className="relative grid size-16 place-items-center rounded-full bg-accent-soft text-accent ring-8 ring-accent-soft/50">{icon}</div>
      </div>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  )
}

const AVATAR_GRADIENTS = ['from-accent to-accent-2', 'from-[#0f7a8a] to-[#2bb3c0]', 'from-[#16a36a] to-[#3ccf8e]', 'from-[#6a48d8] to-[#9b7cf2]', 'from-[#e07b2a] to-[#f5a35a]', 'from-[#d64579] to-[#ef7aa3]']

export function Avatar({ name, src, size = 36, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_GRADIENTS.length
  return (
    <div
      className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-gradient-to-br font-bold text-white', AVATAR_GRADIENTS[idx], className)}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {src ? <img src={src} alt={name} className="size-full object-cover" /> : initials(name)}
    </div>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50', checked ? 'border-accent bg-accent' : 'border-line-strong bg-elevated')}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 600, damping: 34 }}
        className={cn('block size-[18px] rounded-full bg-white shadow-sm', checked ? 'ml-[22px]' : 'ml-[3px]')}
      />
    </button>
  )
}

export function Chip({ active, onClick, children, tone = 'accent', size = 'md' }: { active: boolean; onClick: () => void; children: ReactNode; tone?: 'accent' | 'danger' | 'warn'; size?: 'md' | 'lg' }) {
  const activeCls = tone === 'danger' ? 'border-danger bg-danger-soft text-danger' : tone === 'warn' ? 'border-warn bg-warn-soft text-warn' : 'border-accent bg-accent text-white shadow-[0_6px_14px_-8px_color-mix(in_srgb,var(--brand-primary)_80%,transparent)]'
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold transition-all duration-150 active:scale-95',
        size === 'lg' ? 'h-10 px-4 text-sm' : 'h-9 px-3.5 text-[13px]',
        active ? activeCls : 'border-line bg-card text-muted hover:border-accent/40 hover:text-accent',
      )}
    >
      {children}
    </button>
  )
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line', className)} />
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md border border-line bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-muted">{children}</kbd>
}
