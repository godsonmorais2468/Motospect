import { motion } from 'framer-motion'
import { Car, CircleAlert, Clock3, FileText, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { CountUp } from '@/components/ui/StatStrip'
import { Gauge } from '@/components/vehicle/Gauge'
import { cn } from '@/utils/format'

export type StatTone = 'blue' | 'green' | 'orange' | 'purple'

const TONES: Record<StatTone, { card: string; icon: string; stroke: string; fill: string }> = {
  // "blue" is the app colour's own tile
  blue: { card: 'from-brand-100 to-brand-200', icon: 'bg-brand-200 text-accent', stroke: 'var(--brand-primary)', fill: 'var(--brand-primary)' },
  green: { card: 'from-[#ecf9f3] to-[#e1f5ec]', icon: 'bg-[#cdeedd] text-[#128a5a]', stroke: '#16a36a', fill: '#16a36a' },
  orange: { card: 'from-[#fff5ef] to-[#ffeadf]', icon: 'bg-[#ffd9c4] text-[#e1561d]', stroke: '#f0803c', fill: '#f0803c' },
  purple: { card: 'from-[#f4f1ff] to-[#ebe5ff]', icon: 'bg-[#ddd3ff] text-[#5b3cc4]', stroke: '#5b3cc4', fill: '#6a48d8' },
}

/** Smoothed trend line of daily counts; flat data still shows a gentle baseline. */
function Sparkline({ data, stroke, fill }: { data: number[]; stroke: string; fill: string }) {
  const id = useId()
  const w = 120
  const h = 48
  const max = Math.max(1, ...data)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 6 - (v / max) * (h - 14)] as const)
  const d = pts.map(([x, y], i) => {
    if (!i) return `M${x},${y}`
    const [px, py] = pts[i - 1]
    const cx = (px + x) / 2
    return `C${cx},${py} ${cx},${y} ${x},${y}`
  })
  const line = d.join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="pointer-events-none mt-1.5 block h-6 w-full max-w-[110px] overflow-visible max-sm:hidden" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={fill} stopOpacity="0.22" />
          <stop offset="1" stopColor={fill} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <motion.path d={line} fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, delay: 0.3, ease: 'easeOut' }} />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3.2" fill="#fff" stroke={stroke} strokeWidth="2" />
    </svg>
  )
}

export interface StatItem {
  id: string
  label: string
  value: number
  tone: StatTone
  icon?: LucideIcon
  trend: number[]
  hint?: string
  onClick?: () => void
  active?: boolean
}

const DEFAULT_STAT_ICONS: Record<StatTone, LucideIcon> = { blue: Car, green: Clock3, orange: CircleAlert, purple: FileText }

/**
 * Counts shown as an instrument cluster: each dial reads its count against the largest one.
 * On phones the four dials sit side by side; wider screens get a card each with its trend.
 */
export function StatCards({ items, className }: { items: StatItem[]; className?: string }) {
  const full = Math.max(1, ...items.map((s) => s.value))
  return (
    <div className={cn('grid grid-cols-4 gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4', className)}>
      {items.map((s, i) => {
        const t = TONES[s.tone]
        const Icon = s.icon ?? DEFAULT_STAT_ICONS[s.tone]
        return (
          <motion.button
            key={s.id}
            type="button"
            onClick={s.onClick}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 + i * 0.05, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
            aria-pressed={s.active}
            className={cn(
              'group relative flex min-w-0 items-center gap-3 overflow-hidden rounded-[14px_34px_14px_34px] border border-white/70 bg-gradient-to-br p-4 text-left max-sm:flex-col max-sm:gap-1.5 max-sm:rounded-[10px_20px_10px_20px] max-sm:px-1 max-sm:pt-3 max-sm:pb-2.5 max-sm:text-center shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[var(--s-hover)] active:scale-[0.98]',
              t.card,
              s.active && 'ring-2 ring-accent/50',
            )}
          >
            <Gauge share={s.value / full} colour={t.stroke} className="w-full max-w-[70px] sm:w-[104px] sm:max-w-none">
              <span className="tnum text-[17px] font-bold tracking-tight text-ink sm:text-[22px]">
                <CountUp value={s.value} />
              </span>
            </Gauge>
            <span className="min-w-0 flex-1 max-sm:w-full">
              <span className="flex items-center gap-2 max-sm:hidden">
                <span className={cn('grid size-8 shrink-0 place-items-center rounded-full transition-transform duration-500 group-hover:rotate-[360deg]', t.icon)}>
                  <Icon className="size-4" strokeWidth={2.2} />
                </span>
              </span>
              <span className="block text-[11px] leading-tight font-semibold text-ink sm:mt-2 sm:text-sm">{s.label}</span>
              {s.hint && <span className="block text-[10px] leading-tight text-subtle max-sm:mt-0.5 sm:text-xs">{s.hint}</span>}
              <Sparkline data={s.trend} stroke={t.stroke} fill={t.fill} />
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}
