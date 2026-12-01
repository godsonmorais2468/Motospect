import { AnimatePresence, motion } from 'framer-motion'
import { BadgeCheck, CalendarClock, Hourglass, LoaderCircle, Undo2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { STATUS_META, VERDICT_META, type Tone } from '@/data/catalog'
import { scoreTone } from '@/services/scoringService'
import type { InspectionStatus, Verdict } from '@/types'
import { cn, formatScore } from '@/utils/format'
import { TONE } from './tone'

export function Badge({ tone = 'neutral', children, dot, icon, className, size = 'md' }: { tone?: Tone; children: ReactNode; dot?: boolean; icon?: ReactNode; className?: string; size?: 'sm' | 'md' }) {
  const t = TONE[tone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-transparent font-semibold whitespace-nowrap',
        size === 'sm' ? 'h-6 px-2.5 text-[11.5px]' : 'h-7 px-3 text-xs',
        t.bg,
        t.text,
        t.border,
        className,
      )}
    >
      {dot && <span className={cn('size-1.5 rounded-full', t.dot)} />}
      {icon}
      {children}
    </span>
  )
}

const STATUS_ICON: Record<InspectionStatus, LucideIcon> = {
  assigned: CalendarClock,
  in_progress: LoaderCircle,
  submitted: Hourglass,
  sent_back: Undo2,
  approved: BadgeCheck,
}

export function StatusBadge({ status, audience = 'admin', size }: { status: InspectionStatus; audience?: 'admin' | 'inspector'; size?: 'sm' | 'md' }) {
  const meta = STATUS_META[status]
  const Icon = STATUS_ICON[status]
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={status}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.18 }}
        className="inline-flex"
      >
        <Badge tone={meta.tone} size={size} icon={<Icon className={cn(size === 'sm' ? 'size-3' : 'size-3.5', status === 'in_progress' && 'motion-safe:animate-[spin_2.4s_linear_infinite]')} strokeWidth={2.5} />}>
          {audience === 'admin' ? meta.adminLabel : meta.label}
        </Badge>
      </motion.span>
    </AnimatePresence>
  )
}

export function ScorePill({ score, className }: { score: number | null | undefined; className?: string }) {
  if (score === null || score === undefined) return <span className="text-sm text-subtle">—</span>
  const tone = scoreTone(score)
  const t = TONE[tone]
  return (
    <span className={cn('tnum inline-flex h-6 min-w-11 items-center justify-center rounded-md px-1.5 text-[13px] font-bold', t.bg, t.text, className)}>
      {formatScore(score)}
    </span>
  )
}

export function VerdictBadge({ verdict, size }: { verdict: Verdict | null | undefined; size?: 'sm' | 'md' }) {
  if (!verdict) return null
  const m = VERDICT_META[verdict]
  return (
    <Badge tone={m.tone} size={size} dot>
      {m.label}
    </Badge>
  )
}
