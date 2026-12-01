import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import type { Tone } from '@/data/catalog'
import { scoreTone } from '@/services/scoringService'
import { cn, formatScore } from '@/utils/format'
import { TONE } from './tone'

export function ProgressBar({ value, tone = 'accent', className, height = 'h-1.5', track = 'bg-line' }: { value: number; tone?: Tone; className?: string; height?: string; track?: string }) {
  return (
    <div className={cn('w-full overflow-hidden rounded-full', track, height, className)}>
      <motion.div
        className={cn('h-full rounded-full', TONE[tone].dot)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 22 }}
      />
    </div>
  )
}

const RING_COLOR: Record<Tone, string> = {
  ok: 'var(--c-ok)',
  warn: 'var(--c-warn)',
  danger: 'var(--c-danger)',
  accent: 'var(--c-accent)',
  cyan: 'var(--c-accent-2)',
  violet: 'var(--c-violet)',
  neutral: 'var(--c-subtle)',
}

export function ProgressRing({
  value,
  size = 56,
  stroke = 5,
  tone = 'accent',
  children,
  className,
}: {
  value: number
  size?: number
  stroke?: number
  tone?: Tone
  children?: ReactNode
  className?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, value)) / 100
  return (
    <div className={cn('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-line)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={RING_COLOR[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ type: 'spring', stiffness: 60, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

export function ScoreRing({ score, size = 132, stroke = 10, label = 'out of 10', critical }: { score: number | null | undefined; size?: number; stroke?: number; label?: string; critical?: boolean }) {
  const tone = critical ? 'danger' : scoreTone(score)
  return (
    <ProgressRing value={score ? score * 10 : 0} size={size} stroke={stroke} tone={tone}>
      <div className="text-center leading-none">
        <div className={cn('tnum font-display font-extrabold', TONE[tone].text)} style={{ fontSize: size * 0.27 }}>
          {formatScore(score)}
        </div>
        <div className="mt-1 text-[11px] font-medium text-subtle">{label}</div>
      </div>
    </ProgressRing>
  )
}

export function CategoryBar({ title, score, compact }: { title: string; score: number | null; compact?: boolean }) {
  const tone = scoreTone(score)
  return (
    <div className={cn('flex items-center gap-3', compact ? 'py-1' : 'py-1.5')}>
      <div className={cn('min-w-0 flex-1 truncate font-medium text-ink', compact ? 'text-[13px]' : 'text-sm')}>{title}</div>
      <div className="w-[38%] max-w-48">
        <ProgressBar value={score ? score * 10 : 0} tone={tone} height="h-2" />
      </div>
      <div className={cn('tnum w-9 text-right text-sm font-bold', TONE[tone].text)}>{formatScore(score)}</div>
    </div>
  )
}
