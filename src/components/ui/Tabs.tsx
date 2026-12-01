import { motion } from 'framer-motion'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/utils/format'

export interface TabItem<T extends string> {
  id: T
  label: ReactNode
  count?: number
  icon?: ReactNode
  tone?: 'default' | 'warn' | 'danger'
}

/** Tracks horizontal overflow so long tab rows fade at the clipped edge instead of cutting off. */
function useOverflowFade(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [])
  useEffect(() => {
    const el = ref.current
    const active = el?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (el && active && el.scrollWidth > el.clientWidth) {
      const target = active.offsetLeft - el.clientWidth / 2 + active.offsetWidth / 2
      el.scrollTo({ left: target, behavior: 'smooth' })
    }
  }, [dep])
  const mask =
    edges.left && edges.right
      ? 'linear-gradient(to right, transparent, #000 28px, #000 calc(100% - 28px), transparent)'
      : edges.right
        ? 'linear-gradient(to right, #000 calc(100% - 32px), transparent)'
        : edges.left
          ? 'linear-gradient(to right, transparent, #000 32px)'
          : undefined
  return { ref, style: mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined }
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = 'underline',
  className,
  size = 'md',
}: {
  items: TabItem<T>[]
  value: T
  onChange: (v: T) => void
  variant?: 'underline' | 'pill' | 'segmented'
  className?: string
  size?: 'md' | 'lg'
}) {
  const id = useId()
  const fade = useOverflowFade(value)

  if (variant === 'segmented') {
    return (
      <div role="tablist" className={cn('grid gap-1 rounded-2xl bg-elevated/80 p-1', className)} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((t) => {
          const active = t.id === value
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.id)}
              className={cn('relative flex min-h-14 flex-col items-center justify-center rounded-lg px-1 py-1.5 transition-colors duration-200 active:scale-[0.97]', active ? 'text-accent' : 'text-muted')}
            >
              {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-xl bg-card shadow-card" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
              <span
                className={cn(
                  'tnum relative font-display text-lg leading-none font-extrabold',
                  active ? 'text-accent' : t.count && t.tone === 'danger' ? 'text-danger' : t.count && t.tone === 'warn' ? 'text-warn' : 'text-ink',
                )}
              >
                {t.count ?? '—'}
              </span>
              <span className="relative mt-1 w-full truncate text-center text-[11px] leading-tight font-semibold">{t.label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  if (variant === 'pill') {
    return (
      <div ref={fade.ref} style={fade.style} role="tablist" className={cn('no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-elevated/80 p-1', className)}>
        {items.map((t) => {
          const active = t.id === value
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.id)}
              className={cn(
                'relative inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 font-semibold transition-colors duration-200',
                size === 'lg' ? 'h-10 text-sm' : 'h-8 text-[13px]',
                active ? 'text-accent' : 'text-muted hover:text-ink',
              )}
            >
              {active && (
                <motion.span layoutId={`pill-${id}`} className="absolute inset-0 rounded-xl bg-card shadow-card" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />
              )}
              <span className="relative inline-flex items-center gap-1.5">
                {t.icon}
                {t.label}
                {t.count !== undefined && (
                  <span className={cn('tnum rounded-full px-1.5 text-[11px] font-bold', active ? 'bg-accent text-white' : 'bg-card text-subtle')}>{t.count}</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div ref={fade.ref} style={fade.style} role="tablist" className={cn('no-scrollbar flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl bg-elevated/80 p-1', className)}>
      {items.map((t) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn('group relative inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-200', active ? 'text-accent' : 'text-muted hover:text-ink')}
          >
            {active && <motion.span layoutId={`ul-${id}`} className="absolute inset-0 rounded-xl bg-card shadow-card" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
            <span className={cn('relative transition-colors', active ? 'text-accent' : 'text-subtle group-hover:text-muted')}>{t.icon}</span>
            <span className="relative">{t.label}</span>
            {t.count !== undefined && <span className={cn('tnum relative rounded-full px-1.5 text-[11px] font-bold', active ? 'bg-accent text-white' : 'bg-card text-muted')}>{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
