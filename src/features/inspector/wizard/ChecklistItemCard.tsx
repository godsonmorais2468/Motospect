import { AnimatePresence, motion } from 'framer-motion'
import { Check, CircleAlert, MessageSquareWarning, ShieldAlert, X } from 'lucide-react'
import { memo, useEffect, useRef, useState } from 'react'
import { InputAffix, Textarea } from '@/components/ui/Field'
import { Chip } from '@/components/ui/Misc'
import { DEFECTS, ITEM_STATUS_META, MEASUREMENT_UNITS } from '@/data/catalog'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { PhotoCaptureButtons } from '@/features/photographs/PhotoCapture'
import { PhotoStrip } from '@/features/photographs/PhotoView'
import { useDebouncedCallback } from '@/hooks/useUtils'
import type { DefectType, InspectionItemResult, ItemStatus, Photograph, TemplateItem } from '@/types'
import { haptic } from '@/utils/device'
import { cn } from '@/utils/format'

const STATUS_ORDER: ItemStatus[] = ['ok', 'minor', 'major', 'na']

const ACTIVE: Record<ItemStatus, string> = {
  ok: 'border-ok bg-ok text-white shadow-[0_6px_18px_-8px_var(--c-ok)]',
  minor: 'border-warn bg-warn text-white shadow-[0_6px_18px_-8px_var(--c-warn)]',
  major: 'border-danger bg-danger text-white shadow-[0_6px_18px_-8px_var(--c-danger)]',
  na: 'border-subtle bg-subtle text-white',
}

export interface ChecklistItemCardProps {
  item: TemplateItem
  result: InspectionItemResult | undefined
  photos: Photograph[]
  inspectionId: string
  actions: InspectionActions
  highlight?: boolean
  focused?: boolean
  dense?: boolean
  readOnly?: boolean
  adminComment?: string
}

function ChecklistItemCardBase({ item, result, photos, inspectionId, actions, highlight, focused, dense, readOnly, adminComment }: ChecklistItemCardProps) {
  const status = result?.status ?? null
  const needsDetail = status === 'minor' || status === 'major'
  const [note, setNote] = useState(result?.note ?? '')
  const [measure, setMeasure] = useState(result?.measurement?.toString() ?? '')
  const editing = useRef(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const unit = MEASUREMENT_UNITS[item.measurementType]

  useEffect(() => {
    if (!editing.current) setNote(result?.note ?? '')
  }, [result?.note])
  useEffect(() => {
    if (!editing.current) setMeasure(result?.measurement?.toString() ?? '')
  }, [result?.measurement])
  useEffect(() => {
    if (focused) cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focused])

  const saveNote = useDebouncedCallback((v: string) => void actions.setItem(item.id, { note: v }), 500)
  const saveMeasure = useDebouncedCallback((v: string) => void actions.setItem(item.id, { measurement: v === '' ? null : Number(v) }), 500)

  const toggleDefect = (d: DefectType) => {
    const current = result?.defects ?? []
    void actions.setItem(item.id, { defects: current.includes(d) ? current.filter((x) => x !== d) : [...current, d] })
  }

  const missingNote = needsDetail && !note.trim()
  const missingPhoto = needsDetail && photos.length === 0
  const okWithNote = status === 'ok' && (note.trim() || (result?.defects.length ?? 0) > 0)

  return (
    <motion.div
      ref={cardRef}
      layout="position"
      id={`item-${item.id}`}
      className={cn(
        'relative overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] duration-300',
        focused ? 'border-accent shadow-glow' : highlight && !status && item.mandatory ? 'border-warn/70' : 'border-line',
        status === 'major' && 'border-danger/40',
      )}
    >
      {highlight && !status && item.mandatory && <span className="absolute inset-y-0 left-0 w-1 bg-warn" />}
      <div className={cn(dense ? 'p-3' : 'p-4')}>
        <div className="flex items-start gap-3">
          <AnimatePresence mode="wait" initial={false}>
            {status ? (
              <motion.span
                key={status}
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.3, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 600, damping: 24 }}
                className={cn(
                  'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-white',
                  status === 'ok' ? 'bg-ok' : status === 'minor' ? 'bg-warn' : status === 'major' ? 'bg-danger' : 'bg-subtle',
                )}
              >
                {status === 'ok' ? <Check className="size-3.5" strokeWidth={3} /> : status === 'na' ? <span className="text-[9px] font-bold">N/A</span> : <CircleAlert className="size-3.5" strokeWidth={2.6} />}
              </motion.span>
            ) : (
              <motion.span key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-0.5 size-6 shrink-0 rounded-full border-2 border-dashed border-line-strong" />
            )}
          </AnimatePresence>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h4 className={cn('font-semibold text-ink', dense ? 'text-sm' : 'text-[15px]')}>{item.label}</h4>
              {item.redFlag && (
                <span className="inline-flex items-center gap-1 rounded-md bg-danger-soft px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-danger uppercase">
                  <ShieldAlert className="size-3" /> Critical
                </span>
              )}
              {item.ifEquipped && <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] font-semibold text-subtle uppercase">If equipped</span>}
              {!item.mandatory && !item.ifEquipped && <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] font-semibold text-subtle uppercase">Optional</span>}
            </div>
            <p className="mt-0.5 text-[13px] leading-snug text-muted">{item.description}</p>
          </div>
        </div>

        {adminComment && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger">
            <MessageSquareWarning className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="font-semibold">Reviewer: </span>
              {adminComment}
            </span>
          </div>
        )}

        <div className={cn('mt-3 grid grid-cols-4 gap-2', dense && 'mt-2.5 gap-1.5')} role="radiogroup" aria-label={`${item.label} status`}>
          {STATUS_ORDER.map((s) => {
            const active = status === s
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={readOnly}
                onClick={() => {
                  haptic(s === 'major' ? [10, 40, 10] : 8)
                  void actions.setItemStatus(item.id, s)
                  if ((s === 'minor' || s === 'major') && !needsDetail)
                    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 280)
                }}
                className={cn(
                  'rounded-xl border font-bold transition-all duration-150 active:scale-[0.95] disabled:active:scale-100',
                  dense ? 'h-9 text-[13px]' : 'h-12 text-sm',
                  active ? ACTIVE[s] : 'border-line-strong bg-surface text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {ITEM_STATUS_META[s].label}
              </button>
            )
          })}
        </div>

        {unit && status !== 'na' && (
          <div className="mt-3 flex items-center gap-3">
            <span className="text-[13px] font-medium text-muted">{unit.label}</span>
            <InputAffix affix={unit.unit} className="w-40">
              <input
                type="number"
                inputMode="decimal"
                step={unit.step}
                disabled={readOnly}
                value={measure}
                onFocus={() => (editing.current = true)}
                onBlur={() => (editing.current = false)}
                onChange={(e) => {
                  setMeasure(e.target.value)
                  saveMeasure(e.target.value)
                }}
                placeholder="Optional"
                className="tnum h-10 w-full rounded-xl border border-line bg-field pr-11 pl-3 text-[15px] text-ink outline-none focus:border-accent"
              />
            </InputAffix>
          </div>
        )}

        <AnimatePresence initial={false}>
          {okWithNote && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-warn/40 bg-warn-soft px-3 py-2 text-[13px] text-warn">
                <span>Marked OK but a defect note is recorded.</span>
                {!readOnly && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 font-bold"
                    onClick={() => {
                      setNote('')
                      void actions.setItem(item.id, { note: '', defects: [] })
                    }}
                  >
                    <X className="size-3.5" /> Clear
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {needsDetail && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
              className="overflow-hidden"
            >
              <div ref={detailRef} className="mt-4 scroll-mb-28 space-y-4 border-t border-line pt-4">
                <div>
                  <div className="mb-2 text-[13px] font-semibold text-ink">Defect type</div>
                  <div className="flex flex-wrap gap-2">
                    {DEFECTS.map((d) => (
                      <Chip key={d.id} active={result?.defects.includes(d.id) ?? false} onClick={() => !readOnly && toggleDefect(d.id)} tone={status === 'major' ? 'danger' : 'warn'}>
                        {d.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-ink">
                      Inspector note <span className="text-danger">*</span>
                    </span>
                    {missingNote && <span className="font-medium text-warn">Required</span>}
                  </div>
                  <Textarea
                    rows={2}
                    disabled={readOnly}
                    value={note}
                    onFocus={() => (editing.current = true)}
                    onBlur={() => (editing.current = false)}
                    onChange={(e) => {
                      setNote(e.target.value)
                      saveNote(e.target.value)
                    }}
                    placeholder="Describe location, size and severity…"
                    className="min-h-20"
                    aria-invalid={missingNote && highlight}
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-ink">
                      Defect photos <span className="text-danger">*</span>
                    </span>
                    {missingPhoto && <span className="font-medium text-warn">At least one photo</span>}
                  </div>
                  <PhotoStrip photos={photos} onRemove={readOnly ? undefined : (p) => void actions.removeItemPhoto(item.id, p.id)} className="mb-3" />
                  {!readOnly && (
                    <PhotoCaptureButtons
                      target={{ inspectionId, kind: 'item', refId: item.id, caption: item.label }}
                      onAdded={(p) => actions.addItemPhoto(item.id, p.id).then(() => undefined)}
                    />
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

export const ChecklistItemCard = memo(
  ChecklistItemCardBase,
  (a, b) =>
    a.item === b.item &&
    a.result?.updatedAt === b.result?.updatedAt &&
    a.photos.length === b.photos.length &&
    a.photos.every((p, i) => p.id === b.photos[i]?.id) &&
    a.highlight === b.highlight &&
    a.focused === b.focused &&
    a.readOnly === b.readOnly &&
    a.adminComment === b.adminComment &&
    a.actions === b.actions,
)
