import { CheckCheck } from 'lucide-react'
import { useMemo } from 'react'
import { Button } from '@/components/ui/Button'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { fieldType, groupByCategory, isCheck, itemsForHead, templateOf } from '@/services/templateService'
import { confirmDialog, toast } from '@/store/appStore'
import type { InspectionBundle, Photograph, SectionId } from '@/types'
import { ChecklistItemCard } from './ChecklistItemCard'
import { FieldCard } from './FieldCard'

const EMPTY: Photograph[] = []

export function ChecklistSection({
  sectionId,
  bundle,
  actions,
  highlight,
  focusItemId,
  readOnly,
  dense,
  showBulk = true,
  heading,
}: {
  sectionId: SectionId
  bundle: InspectionBundle
  actions: InspectionActions
  highlight?: boolean
  focusItemId?: string | null
  readOnly?: boolean
  dense?: boolean
  showBulk?: boolean
  /** Optional title shown above the checklist when it has items. */
  heading?: string
}) {
  const { fuel, transmission } = bundle.booking.vehicle
  const template = templateOf(bundle.inspection)
  const items = useMemo(() => itemsForHead(template, sectionId, fuel, transmission), [template, sectionId, fuel, transmission])
  const groups = useMemo(() => groupByCategory(items), [items])
  const photosByItem = useMemo(() => {
    const map = new Map<string, Photograph[]>()
    const index = new Map(bundle.photos.map((p) => [p.id, p]))
    for (const [itemId, r] of Object.entries(bundle.items)) map.set(itemId, r.photoIds.map((id) => index.get(id)).filter(Boolean) as Photograph[])
    return map
  }, [bundle.photos, bundle.items])

  const remaining = items.filter((i) => isCheck(i) && !bundle.items[i.id]?.status && !i.redFlag)
  const filled = (id: string) => {
    const r = bundle.items[id]
    return Boolean(r && (r.status || r.note.trim() || r.photoIds.length))
  }

  const markRemaining = async () => {
    const ok = await confirmDialog({
      title: `Mark ${remaining.length} remaining items as OK?`,
      description: 'Only unanswered items are affected. Critical red-flag checks must still be confirmed individually.',
      confirmLabel: 'Mark as OK',
    })
    if (!ok) return
    await actions.bulkStatus(
      remaining.map((i) => i.id),
      'ok',
    )
    toast.success('Items marked OK', `${remaining.length} checks updated`)
  }

  if (!items.length) return null

  return (
    <div className="space-y-6">
      {heading && <h2 className="px-1 text-sm font-bold text-ink">{heading}</h2>}
      {showBulk && !readOnly && remaining.length > 1 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-line-strong bg-surface/60 px-4 py-3">
          <span className="text-[13px] text-muted">
            <span className="font-semibold text-ink">{remaining.length}</span> checks not yet recorded
          </span>
          <Button size="sm" variant="secondary" icon={<CheckCheck className="size-4" />} onClick={markRemaining}>
            Mark rest OK
          </Button>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.category}>
          <div className="mb-2.5 flex items-center gap-2 px-1">
            <h3 className="eyebrow">{g.category}</h3>
            <span className="text-[11px] font-semibold text-subtle">
              {g.items.filter((i) => fieldType(i) !== 'heading' && filled(i.id)).length}/{g.items.filter((i) => fieldType(i) !== 'heading').length}
            </span>
          </div>
          <div className="space-y-3">
            {g.items.map((item) =>
              isCheck(item) ? (
                <ChecklistItemCard
                  key={item.id}
                  item={item}
                  result={bundle.items[item.id]}
                  photos={photosByItem.get(item.id) ?? EMPTY}
                  inspectionId={bundle.inspection.id}
                  actions={actions}
                  highlight={highlight}
                  focused={focusItemId === item.id}
                  readOnly={readOnly}
                  dense={dense}
                  adminComment={bundle.items[item.id]?.adminComment}
                />
              ) : (
                <FieldCard
                  key={item.id}
                  item={item}
                  result={bundle.items[item.id]}
                  photos={photosByItem.get(item.id) ?? EMPTY}
                  inspectionId={bundle.inspection.id}
                  actions={actions}
                  highlight={highlight}
                  focused={focusItemId === item.id}
                  readOnly={readOnly}
                />
              ),
            )}
          </div>
        </section>
      ))}
      {showBulk && !readOnly && remaining.length > 1 && (
        <button
          type="button"
          onClick={markRemaining}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-ok/50 bg-ok-soft text-sm font-bold text-ok transition-transform active:scale-[0.98]"
        >
          <CheckCheck className="size-5" /> Mark remaining {remaining.length} as OK
        </button>
      )}
    </div>
  )
}
