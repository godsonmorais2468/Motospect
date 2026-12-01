import { AnimatePresence, motion } from 'framer-motion'
import { MessageSquarePlus, MessageSquareText, Pencil, ShieldAlert } from 'lucide-react'
import { memo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { DEFECTS, ITEM_STATUS_META, MEASUREMENT_UNITS } from '@/data/catalog'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { PhotoStrip } from '@/features/photographs/PhotoView'
import type { InspectionItemResult, ItemStatus, Photograph, TemplateItem } from '@/types'
import { cn } from '@/utils/format'

const SEG: Record<ItemStatus, string> = {
  ok: 'bg-ok text-white',
  minor: 'bg-warn text-white',
  major: 'bg-danger text-white',
  na: 'bg-subtle text-white',
}

function AdminItemRowBase({ item, result, photos, actions, editable }: { item: TemplateItem; result?: InspectionItemResult; photos: Photograph[]; actions: InspectionActions; editable: boolean }) {
  const [editNote, setEditNote] = useState(false)
  const [note, setNote] = useState(result?.note ?? '')
  const [commenting, setCommenting] = useState(false)
  const [comment, setComment] = useState(result?.adminComment ?? '')
  const status = result?.status ?? null
  const unit = MEASUREMENT_UNITS[item.measurementType]

  if (item.type === 'heading') return <div className="bg-surface px-4 py-2 text-sm font-extrabold text-ink">{item.label}</div>
  if (item.type === 'text' || item.type === 'image')
    return (
      <div className="px-4 py-3">
        <div className="text-sm font-semibold text-ink">{item.label}</div>
        {item.type === 'text' ? <p className="mt-1 text-[13px] whitespace-pre-line text-muted">{result?.note || 'Not filled'}</p> : photos.length ? <PhotoStrip photos={photos} className="mt-2" /> : <p className="mt-1 text-[13px] text-subtle">No photo</p>}
      </div>
    )

  return (
    <div className={cn('px-4 py-3', status === 'major' && 'bg-danger-soft/40', status === 'minor' && 'bg-warn-soft/30')}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink">{item.label}</span>
            {item.redFlag && <ShieldAlert className="size-3.5 text-danger" aria-label="Critical check" />}
            {result?.measurement !== null && result?.measurement !== undefined && unit && (
              <span className="tnum rounded-md bg-elevated px-1.5 py-0.5 text-[11px] font-semibold text-muted">
                {result.measurement} {unit.unit}
              </span>
            )}
          </div>
          {result?.defects.length ? (
            <div className="mt-1 flex flex-wrap gap-1">
              {result.defects.map((d) => (
                <span key={d} className="rounded-md bg-elevated px-1.5 py-0.5 text-[11px] font-semibold text-muted">
                  {DEFECTS.find((x) => x.id === d)?.label}
                </span>
              ))}
            </div>
          ) : null}
          {editNote ? (
            <div className="mt-2 space-y-2">
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
              <div className="flex gap-2">
                <Button
                  size="xs"
                  onClick={async () => {
                    await actions.setItem(item.id, { note })
                    setEditNote(false)
                  }}
                >
                  Save note
                </Button>
                <Button size="xs" variant="ghost" onClick={() => (setNote(result?.note ?? ''), setEditNote(false))}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            result?.note && (
              <p className="mt-1 text-[13px] text-muted">
                “{result.note}”
                {editable && (
                  <button onClick={() => setEditNote(true)} className="ml-1.5 inline-flex align-middle text-subtle hover:text-accent-ink" aria-label="Edit note">
                    <Pencil className="size-3" />
                  </button>
                )}
              </p>
            )
          )}
          {photos.length > 0 && <PhotoStrip photos={photos} size={52} className="mt-2" />}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex overflow-hidden rounded-lg border border-line" role="radiogroup" aria-label={`${item.label} status`}>
            {(['ok', 'minor', 'major', 'na'] as ItemStatus[]).map((s) => (
              <button
                key={s}
                role="radio"
                aria-checked={status === s}
                disabled={!editable}
                onClick={() => void actions.setItemStatus(item.id, s)}
                className={cn('h-7 px-2 text-[11px] font-bold transition-colors disabled:cursor-default', status === s ? SEG[s] : 'bg-surface text-subtle hover:text-ink')}
              >
                {ITEM_STATUS_META[s].label}
              </button>
            ))}
          </div>
          {editable && (
            <button
              onClick={() => setCommenting((c) => !c)}
              className={cn('grid size-7 place-items-center rounded-lg transition-colors', result?.adminComment ? 'bg-danger-soft text-danger' : 'text-subtle hover:bg-elevated hover:text-ink')}
              aria-label="Comment for inspector"
              title="Comment for inspector"
            >
              {result?.adminComment ? <MessageSquareText className="size-4" /> : <MessageSquarePlus className="size-4" />}
            </button>
          )}
        </div>
      </div>
      {!commenting && result?.adminComment && (
        <p className="mt-2 rounded-lg border border-danger/20 bg-danger-soft px-2.5 py-1.5 text-xs text-danger">
          <span className="font-semibold">Your comment:</span> {result.adminComment}
        </p>
      )}
      <AnimatePresence>
        {commenting && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-2 space-y-2 rounded-xl border border-line bg-surface p-2.5">
              <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What should the inspector re-check?" autoFocus />
              <div className="flex gap-2">
                <Button
                  size="xs"
                  onClick={async () => {
                    await actions.setItem(item.id, { adminComment: comment.trim() || undefined })
                    setCommenting(false)
                  }}
                >
                  Save comment
                </Button>
                {result?.adminComment && (
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={async () => {
                      setComment('')
                      await actions.setItem(item.id, { adminComment: undefined })
                      setCommenting(false)
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export const AdminItemRow = memo(
  AdminItemRowBase,
  (a, b) => a.item === b.item && a.result?.updatedAt === b.result?.updatedAt && a.photos.length === b.photos.length && a.editable === b.editable && a.actions === b.actions,
)
