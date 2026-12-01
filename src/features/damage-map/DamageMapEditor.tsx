import { AnimatePresence, motion } from 'framer-motion'
import { Pencil, Plus, Ruler, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { InputAffix, Textarea } from '@/components/ui/Field'
import { Chip } from '@/components/ui/Misc'
import { BottomSheet } from '@/components/ui/Overlay'
import { DamageMapSvg } from '@/components/vehicle/DamageMapSvg'
import { DAMAGE_TYPES, PANELS, PANEL_INDEX } from '@/data/catalog'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { PhotoCaptureButtons } from '@/features/photographs/PhotoCapture'
import { PhotoStrip } from '@/features/photographs/PhotoView'
import { useSettings } from '@/hooks/useData'
import { PAINT_CLASS_LABEL, paintClass } from '@/services/scoringService'
import { confirmDialog } from '@/store/appStore'
import type { DamageRecord, DamageType, InspectionBundle, PanelId, Photograph, Severity } from '@/types'
import { cn, nowIso, uid } from '@/utils/format'

interface Draft {
  id: string
  isNew: boolean
  type: DamageType | null
  severity: Severity
  paint: string
  note: string
  photoIds: string[]
}

const blankDraft = (): Draft => ({ id: uid('dmg_'), isNew: true, type: null, severity: 'minor', paint: '', note: '', photoIds: [] })

export function DamageMapEditor({ bundle, actions, readOnly, compact }: { bundle: InspectionBundle; actions: InspectionActions; readOnly?: boolean; compact?: boolean }) {
  const settings = useSettings()
  const [panel, setPanel] = useState<PanelId | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const photoIndex = useMemo(() => new Map(bundle.photos.map((p) => [p.id, p])), [bundle.photos])
  const panelRecords = panel ? bundle.damage.filter((d) => d.panel === panel) : []
  const photosOf = (ids: string[]) => ids.map((id) => photoIndex.get(id)).filter(Boolean) as Photograph[]

  const open = (p: PanelId) => {
    setPanel(p)
    const existing = bundle.damage.filter((d) => d.panel === p)
    setDraft(existing.length || readOnly ? null : blankDraft())
  }

  const close = async () => {
    if (draft?.isNew && draft.photoIds.length) for (const id of draft.photoIds) await actions.removePhoto(id)
    setPanel(null)
    setDraft(null)
  }

  const edit = (r: DamageRecord) => setDraft({ id: r.id, isNew: false, type: r.type, severity: r.severity, paint: r.paintMicrons?.toString() ?? '', note: r.note, photoIds: r.photoIds })

  const save = async () => {
    if (!draft || !panel || !draft.type) return
    setSaving(true)
    const existing = bundle.damage.find((d) => d.id === draft.id)
    await actions.saveDamage({
      id: draft.id,
      inspectionId: bundle.inspection.id,
      panel,
      type: draft.type,
      severity: draft.severity,
      paintMicrons: draft.paint === '' ? null : Number(draft.paint),
      note: draft.note.trim(),
      photoIds: draft.photoIds,
      createdAt: existing?.createdAt ?? nowIso(),
      updatedAt: nowIso(),
    })
    setSaving(false)
    setDraft(null)
  }

  const remove = async (r: DamageRecord) => {
    const ok = await confirmDialog({ title: 'Delete this damage record?', description: `${PANEL_INDEX[r.panel].label} — ${r.type}. Its photos are deleted too.`, confirmLabel: 'Delete', tone: 'danger' })
    if (ok) {
      await actions.deleteDamage(r.id)
      if (draft?.id === r.id) setDraft(null)
    }
  }

  const pc = paintClass(draft?.paint === '' || !draft ? null : Number(draft.paint), settings.thresholds)
  const summary = PANELS.map((p) => ({ panel: p, recs: bundle.damage.filter((d) => d.panel === p.id) })).filter((x) => x.recs.length)

  return (
    <div className="@container">
    <div className={cn('grid grid-cols-1 gap-5', !compact && '@2xl:grid-cols-[340px_minmax(0,1fr)]')}>
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-ink">Panel damage map</span>
          <div className="flex items-center gap-3 text-[11px] font-medium text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-warn" /> Minor
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-danger" /> Major
            </span>
          </div>
        </div>
        {!readOnly && <p className="mb-2 text-xs text-muted">Tap any panel to record damage and paint readings.</p>}
        <div className="mx-auto max-w-[340px]">
          <DamageMapSvg damage={bundle.damage} selected={panel} onSelect={open} />
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-ink">Damage summary</span>
          <Badge tone={bundle.damage.length ? 'warn' : 'ok'} size="sm">
            {bundle.damage.length ? `${bundle.damage.length} record${bundle.damage.length > 1 ? 's' : ''}` : 'No damage'}
          </Badge>
        </div>
        {summary.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">All 13 panels currently marked clean. Panels without records count as OK.</p>
        ) : (
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {summary.flatMap(({ panel: p, recs }) =>
                recs.map((r) => (
                  <motion.div key={r.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
                    <span className={cn('h-9 w-1 shrink-0 rounded-full', r.severity === 'major' ? 'bg-danger' : 'bg-warn')} />
                    <button className="min-w-0 flex-1 text-left" onClick={() => open(p.id)}>
                      <div className="truncate text-sm font-semibold text-ink">
                        {p.label} · <span className="capitalize">{DAMAGE_TYPES.find((t) => t.id === r.type)?.label}</span>
                      </div>
                      <div className="truncate text-xs text-muted">
                        {r.paintMicrons ? `${r.paintMicrons} µm · ` : ''}
                        {r.note || 'No note'} · {r.photoIds.length} photo{r.photoIds.length === 1 ? '' : 's'}
                      </div>
                    </button>
                    {!r.photoIds.length && <Badge tone="warn" size="sm">Photo needed</Badge>}
                  </motion.div>
                )),
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      <BottomSheet
        open={!!panel}
        onClose={close}
        title={panel ? PANEL_INDEX[panel].label : ''}
        subtitle={panelRecords.length ? `${panelRecords.length} damage record${panelRecords.length > 1 ? 's' : ''}` : 'No damage recorded'}
        footer={
          draft && !readOnly ? (
            <>
              <Button variant="secondary" size="lg" onClick={() => (panelRecords.length ? setDraft(null) : close())}>
                Cancel
              </Button>
              <Button size="lg" block disabled={!draft.type} loading={saving} onClick={save}>
                {draft.isNew ? 'Save damage' : 'Update damage'}
              </Button>
            </>
          ) : undefined
        }
      >
        <div className="space-y-4">
          {panelRecords.length > 0 && (
            <div className="space-y-2">
              {panelRecords.map((r) => (
                <div key={r.id} className={cn('flex items-center gap-3 rounded-xl border p-3', draft?.id === r.id ? 'border-accent bg-accent-soft' : 'border-line bg-card')}>
                  <span className={cn('size-2.5 shrink-0 rounded-full', r.severity === 'major' ? 'bg-danger' : 'bg-warn')} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-ink">
                      {DAMAGE_TYPES.find((t) => t.id === r.type)?.label} · <span className="capitalize">{r.severity}</span>
                    </div>
                    <div className="truncate text-xs text-muted">{r.paintMicrons ? `${r.paintMicrons} µm — ${r.note || 'no note'}` : r.note || 'No note'}</div>
                  </div>
                  {!readOnly && (
                    <>
                      <IconButton label="Edit damage" size="sm" onClick={() => edit(r)}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton label="Delete damage" size="sm" onClick={() => void remove(r)} className="hover:text-danger">
                        <Trash2 className="size-4" />
                      </IconButton>
                    </>
                  )}
                </div>
              ))}
              {!draft && !readOnly && (
                <Button variant="subtle" block icon={<Plus className="size-4" />} onClick={() => setDraft(blankDraft())}>
                  Add another defect on this panel
                </Button>
              )}
            </div>
          )}

          {draft && !readOnly && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
              <div>
                <div className="mb-2 text-[13px] font-semibold text-ink">Defect type</div>
                <div className="flex flex-wrap gap-2">
                  {DAMAGE_TYPES.map((t) => (
                    <Chip key={t.id} size="lg" active={draft.type === t.id} onClick={() => setDraft({ ...draft, type: t.id, severity: draft.type ? draft.severity : t.defaultSeverity })}>
                      {t.label}
                    </Chip>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-[13px] font-semibold text-ink">Severity</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['minor', 'major'] as Severity[]).map((s) => (
                    <button
                      key={s}
                      onClick={() => setDraft({ ...draft, severity: s })}
                      className={cn(
                        'h-12 rounded-xl border text-sm font-bold capitalize transition-all active:scale-[0.97]',
                        draft.severity === s ? (s === 'major' ? 'border-danger bg-danger text-white' : 'border-warn bg-warn text-white') : 'border-line-strong bg-surface text-muted',
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-[13px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Ruler className="size-4 text-subtle" /> Paint thickness
                  </span>
                  <AnimatePresence mode="wait">
                    {pc && (
                      <motion.span key={pc} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                        <Badge tone={pc === 'original' ? 'ok' : pc === 'repaint' ? 'warn' : 'danger'} size="sm" dot>
                          {PAINT_CLASS_LABEL[pc]}
                        </Badge>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <InputAffix affix="µm">
                  <input
                    type="number"
                    inputMode="numeric"
                    value={draft.paint}
                    onChange={(e) => setDraft({ ...draft, paint: e.target.value })}
                    placeholder={`Factory ≤ ${settings.thresholds.paint.originalMax} µm`}
                    className="tnum h-12 w-full rounded-xl border border-line bg-field pr-12 pl-4 text-base text-ink outline-none focus:border-accent"
                  />
                </InputAffix>
                <p className="mt-1.5 text-xs text-subtle">
                  Repaint above {settings.thresholds.paint.originalMax} µm · putty above {settings.thresholds.paint.repaintMax} µm. Leave empty for plastic panels.
                </p>
              </div>
              <div>
                <div className="mb-2 text-[13px] font-semibold text-ink">Inspector note</div>
                <Textarea rows={2} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Location on panel, size, visibility…" />
              </div>
              <div>
                <div className="mb-2 text-[13px] font-semibold text-ink">
                  Photos <span className="text-danger">*</span>
                </div>
                <PhotoStrip
                  photos={photosOf(draft.photoIds)}
                  className="mb-3"
                  onRemove={async (p) => {
                    setDraft((d) => (d ? { ...d, photoIds: d.photoIds.filter((x) => x !== p.id) } : d))
                    await actions.removePhoto(p.id)
                    if (!draft.isNew) {
                      const rec = bundle.damage.find((d) => d.id === draft.id)
                      if (rec) await actions.saveDamage({ ...rec, photoIds: rec.photoIds.filter((x) => x !== p.id) })
                    }
                  }}
                />
                <PhotoCaptureButtons
                  size="lg"
                  target={{ inspectionId: bundle.inspection.id, kind: 'damage', refId: draft.id, caption: `${panel ? PANEL_INDEX[panel].label : ''} — ${draft.type ?? 'damage'}` }}
                  onAdded={(p) => setDraft((d) => (d ? { ...d, photoIds: [...d.photoIds, p.id] } : d))}
                />
              </div>
            </motion.div>
          )}
        </div>
      </BottomSheet>
    </div>
    </div>
  )
}
