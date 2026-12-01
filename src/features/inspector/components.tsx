import { AnimatePresence, motion } from 'framer-motion'
import { Check, CloudCheck, CloudAlert, Loader2, MessageSquareWarning } from 'lucide-react'
import { useEffect, useState } from 'react'
import { headById, templateOf } from '@/services/templateService'
import { useInspectionStore } from '@/store/inspectionStore'
import type { Inspection, ReviewComment } from '@/types'
import { cn, relativeTime } from '@/utils/format'

export function SaveIndicator({ className }: { className?: string }) {
  const state = useInspectionStore((s) => s.saveState)
  const last = useInspectionStore((s) => s.lastSavedAt)
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 20000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className={cn('flex h-7 items-center', className)} aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {state === 'saving' ? (
          <motion.span key="saving" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Loader2 className="size-3.5 animate-spin" /> Saving
          </motion.span>
        ) : state === 'error' ? (
          <motion.span key="err" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
            <CloudAlert className="size-3.5" /> Not saved
          </motion.span>
        ) : state === 'saved' ? (
          <motion.span key="saved" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ok">
            <CloudCheck className="size-3.5" /> Saved{last ? ` · ${relativeTime(new Date(last).toISOString())}` : ''}
          </motion.span>
        ) : (
          <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-subtle">
            <Check className="size-3.5" /> Autosave on
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

export function SentBackBanner({ inspection, comments, compact }: { inspection: Inspection; comments: ReviewComment[]; compact?: boolean }) {
  const active = inspection.sentBackComment && (inspection.status === 'sent_back' || inspection.status === 'in_progress')
  if (!active) return null
  const history = comments.filter((c) => c.target === 'general').slice(-3).reverse()
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-2xl border border-danger/30 bg-danger-soft">
      <div className="flex items-start gap-3 p-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-danger text-white">
          <MessageSquareWarning className="size-[18px]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-danger">Sent back for corrections</div>
          <p className="mt-1 text-[13px] leading-relaxed text-ink">{inspection.sentBackComment}</p>
          {!!inspection.sentBackSections?.length && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {inspection.sentBackSections.map((s) => (
                <span key={s} className="rounded-full border border-danger/30 bg-card px-2.5 py-0.5 text-[11px] font-semibold text-danger">
                  {headById(templateOf(inspection), s)?.shortTitle ?? s}
                </span>
              ))}
            </div>
          )}
          {!compact && history.length > 1 && (
            <div className="mt-3 space-y-1 border-t border-danger/20 pt-2.5">
              {history.slice(1).map((c) => (
                <p key={c.id} className="text-xs text-muted">
                  Earlier · {c.authorName}, {relativeTime(c.createdAt)}: {c.text}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export function Plate({ value, size = 'md' }: { value: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      className={cn(
        'tnum inline-flex items-stretch overflow-hidden rounded-md border-2 border-[#0B1020] bg-white font-mono font-extrabold tracking-wider whitespace-nowrap text-[#0B1020]',
        size === 'sm' ? 'h-6 text-[11px]' : size === 'lg' ? 'h-9 text-base' : 'h-7 text-[13px]',
      )}
    >
      <span className="flex items-center bg-[#1f4fd1] px-1 text-[8px] leading-none font-bold tracking-normal text-white">IND</span>
      <span className={cn('flex items-center', size === 'lg' ? 'px-2.5' : 'px-1.5')}>{value}</span>
    </span>
  )
}
