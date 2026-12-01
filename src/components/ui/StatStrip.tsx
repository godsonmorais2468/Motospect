import { animate, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '@/utils/format'

/** Rolls up from zero when the dashboard loads and between values afterwards. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const still = useReducedMotion()
  useEffect(() => {
    const el = ref.current!
    if (still) {
      el.textContent = String(value)
      return
    }
    const run = animate(from.current, value, {
      duration: 0.9,
      delay: from.current ? 0 : 0.25,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        from.current = Math.round(v)
        el.textContent = String(from.current)
      },
    })
    return () => run.stop()
  }, [value, still])
  return <span ref={ref}>0</span>
}

export interface Stat<T extends string> {
  id: T
  label: string
  value: number
  hint?: ReactNode
  alert?: boolean
}

/** An instrument cluster: big counters side by side that double as the list filter. */
export function StatStrip<T extends string>({ items, value, onChange, className }: { items: Stat<T>[]; value: T | null; onChange: (id: T) => void; className?: string }) {
  const id = useId()
  return (
    <div className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4', className)}>
      {items.map((s, i) => {
        const active = s.id === value
        return (
          <motion.button
            key={s.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(s.id)}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={cn('relative px-4 py-3.5 text-left transition-colors duration-200 sm:px-5 sm:py-4', active ? 'bg-chrome-3 text-ink' : 'bg-card text-ink hover:bg-elevated')}
          >
            <span className={cn('block text-[11px] font-extrabold tracking-[0.14em] uppercase', active ? 'text-chrome-muted' : 'text-subtle')}>{s.label}</span>
            <span className={cn('tnum mt-1 block text-[40px] leading-none font-extrabold tracking-[-0.04em]', !active && s.alert && s.value > 0 && 'text-danger')}>
              <CountUp value={s.value} />
            </span>
            {s.hint && <span className={cn('mt-1 block truncate text-xs font-semibold', active ? 'text-pop-text' : 'text-subtle')}>{s.hint}</span>}
            {active && <motion.span layoutId={`strip-${id}`} className="absolute inset-x-0 bottom-0 h-1 bg-marker" />}
          </motion.button>
        )
      })}
    </div>
  )
}
