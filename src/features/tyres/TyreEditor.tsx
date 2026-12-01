import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Copy, Minus, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field, Input, InputAffix, Textarea } from '@/components/ui/Field'
import { Chip } from '@/components/ui/Misc'
import { BottomSheet } from '@/components/ui/Overlay'
import { ProgressBar } from '@/components/ui/Progress'
import { TyreDiagram } from '@/components/vehicle/TyreDiagram'
import { TYRE_BRANDS, TYRE_POSITIONS, TYRE_VISUALS } from '@/data/catalog'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { PhotoCaptureButtons } from '@/features/photographs/PhotoCapture'
import { PhotoStrip } from '@/features/photographs/PhotoView'
import { useSettings } from '@/hooks/useData'
import { tyreCondition, tyreLife } from '@/services/scoringService'
import type { InspectionBundle, Photograph, TyrePosition, TyreRecord, TyreVisual } from '@/types'
import { cn, nowIso } from '@/utils/format'
import { CONDITION_META, dotAge } from './tyreUtils'



interface Draft {
  brand: string
  size: string
  dot: string
  tread: string
  pressure: string
  visual: TyreVisual
  note: string
}

export function TyreEditor({ bundle, actions, readOnly }: { bundle: InspectionBundle; actions: InspectionActions; readOnly?: boolean }) {
  const settings = useSettings()
  const th = settings.thresholds
  const [pos, setPos] = useState<TyrePosition | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const photoIndex = useMemo(() => new Map(bundle.photos.map((p) => [p.id, p])), [bundle.photos])
  const recordOf = (p: TyrePosition) => bundle.tyres.find((t) => t.position === p)

  const open = (p: TyrePosition) => {
    const r = recordOf(p)
    const ref = bundle.tyres.find((t) => t.position !== 'spare' && t.brand)
    setPos(p)
    setDraft({
      brand: r?.brand ?? '',
      size: r?.size ?? ref?.size ?? '',
      dot: r?.dot ?? '',
      tread: r?.treadMm?.toString() ?? '',
      pressure: r?.pressurePsi?.toString() ?? '',
      visual: r?.visual ?? 'good',
      note: r?.note ?? '',
    })
  }

  const persist = async (photoId?: string | null) => {
    if (!pos || !draft) return
    const r = recordOf(pos)
    const record: TyreRecord = {
      id: `${bundle.inspection.id}:${pos}`,
      inspectionId: bundle.inspection.id,
      position: pos,
      brand: draft.brand.trim(),
      size: draft.size.trim().toUpperCase(),
      dot: draft.dot.trim(),
      treadMm: draft.tread === '' ? null : Number(draft.tread),
      pressurePsi: draft.pressure === '' ? null : Number(draft.pressure),
      visual: draft.visual,
      photoId: photoId === undefined ? (r?.photoId ?? null) : photoId,
      note: draft.note.trim(),
      updatedAt: nowIso(),
    }
    await actions.saveTyre(record)
  }

  const save = async () => {
    setSaving(true)
    await persist()
    setSaving(false)
    const order = TYRE_POSITIONS.map((p) => p.id)
    const next = order[order.indexOf(pos!) + 1]
    if (next && !recordOf(next)?.treadMm) open(next)
    else {
      setPos(null)
      setDraft(null)
    }
  }

  const copyFrom = () => {
    const src = bundle.tyres.find((t) => t.position !== pos && t.brand)
    if (src && draft) setDraft({ ...draft, brand: src.brand, size: src.size, dot: draft.dot || src.dot })
  }

  const markers = TYRE_POSITIONS.map((p) => {
    const r = recordOf(p.id)
    return { position: p.id, condition: r ? tyreCondition(r, th) : null, tread: r?.treadMm ?? null }
  })

  const liveTread = draft && draft.tread !== '' ? Number(draft.tread) : null
  const liveCondition = draft ? tyreCondition({ treadMm: liveTread, visual: draft.visual }, th) : null
  const liveLife = tyreLife(liveTread, th)
  const age = draft ? dotAge(draft.dot) : null
  const currentPhoto = pos ? recordOf(pos)?.photoId : null

  const step = (delta: number) => {
    if (!draft) return
    const v = Math.max(0, Math.min(15, Math.round(((liveTread ?? th.tread.newMm) + delta) * 10) / 10))
    setDraft({ ...draft, tread: v.toFixed(1) })
  }

  return (
    <div className="@container">
    <div className="grid grid-cols-1 gap-5 @2xl:grid-cols-[300px_minmax(0,1fr)]">
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-2 text-[13px] font-semibold text-ink">Tyre positions</div>
        <div className="mx-auto max-w-[280px]">
          <TyreDiagram markers={markers} selected={pos} onSelect={open} readOnly={readOnly} />
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          New {th.tread.newMm} mm · attention &lt; {th.tread.attentionBelow} mm · replace &lt; {th.tread.replaceBelow} mm
        </p>
      </div>
      <div className="space-y-2.5">
        {TYRE_POSITIONS.map((p) => {
          const r = recordOf(p.id)
          const c = r ? tyreCondition(r, th) : null
          const life = r ? tyreLife(r.treadMm, th) : null
          return (
            <motion.button
              key={p.id}
              layout
              onClick={() => open(p.id)}
              disabled={readOnly && !r}
              className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-left transition-colors hover:border-line-strong active:scale-[0.99]"
            >
              <div className={cn('grid size-11 shrink-0 place-items-center rounded-xl text-sm font-extrabold', c ? (c === 'good' ? 'bg-ok-soft text-ok' : c === 'attention' ? 'bg-warn-soft text-warn' : 'bg-danger-soft text-danger') : 'bg-elevated text-subtle')}>
                {p.short}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{p.label}</span>
                  {p.id === 'spare' && <span className="text-[11px] text-subtle">optional</span>}
                </div>
                {r?.treadMm !== null && r?.treadMm !== undefined ? (
                  <>
                    <div className="truncate text-xs text-muted">
                      {r.brand} · {r.size} · {r.treadMm.toFixed(1)} mm · {r.pressurePsi ?? '—'} psi
                    </div>
                    <ProgressBar value={life ?? 0} tone={c === 'good' ? 'ok' : c === 'attention' ? 'warn' : 'danger'} className="mt-1.5" />
                  </>
                ) : (
                  <div className="text-xs text-subtle">{readOnly ? 'Not recorded' : 'Tap to record tread, pressure and DOT'}</div>
                )}
              </div>
              {c ? (
                <Badge tone={CONDITION_META[c].tone} size="sm">
                  {life}% · {CONDITION_META[c].label}
                </Badge>
              ) : (
                <ChevronRight className="size-4 text-subtle" />
              )}
            </motion.button>
          )
        })}
      </div>

      <BottomSheet
        open={!!pos && !!draft}
        onClose={() => {
          setPos(null)
          setDraft(null)
        }}
        title={`${TYRE_POSITIONS.find((p) => p.id === pos)?.label ?? ''} tyre`}
        subtitle="Tread depth drives the tyre life and condition"
        headerAside={
          liveCondition && (
            <Badge tone={CONDITION_META[liveCondition].tone} dot>
              {CONDITION_META[liveCondition].label}
            </Badge>
          )
        }
        footer={
          !readOnly && (
            <Button size="lg" block loading={saving} onClick={save} disabled={!draft?.brand.trim() || draft?.tread === ''}>
              Save tyre
            </Button>
          )
        }
      >
        {draft && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-line bg-elevated p-4">
              <div className="flex items-center justify-between text-[13px] font-semibold text-ink">
                <span>Tread depth</span>
                <span className="tnum text-muted">{liveLife !== null ? `${liveLife}% life left` : '—'}</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <button type="button" onClick={() => step(-0.1)} disabled={readOnly} className="grid size-14 shrink-0 place-items-center rounded-2xl border border-line-strong bg-card text-ink active:scale-95" aria-label="Decrease tread">
                  <Minus className="size-5" />
                </button>
                <InputAffix affix="mm" className="flex-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    step={0.1}
                    disabled={readOnly}
                    value={draft.tread}
                    onChange={(e) => setDraft({ ...draft, tread: e.target.value })}
                    placeholder="0.0"
                    className="tnum h-14 w-full rounded-2xl border border-line bg-field pr-12 text-center font-display text-2xl font-extrabold text-ink outline-none focus:border-accent"
                  />
                </InputAffix>
                <button type="button" onClick={() => step(0.1)} disabled={readOnly} className="grid size-14 shrink-0 place-items-center rounded-2xl border border-line-strong bg-card text-ink active:scale-95" aria-label="Increase tread">
                  <Plus className="size-5" />
                </button>
              </div>
              <ProgressBar value={liveLife ?? 0} tone={liveCondition === 'good' ? 'ok' : liveCondition === 'attention' ? 'warn' : 'danger'} className="mt-3" height="h-2" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Brand"
                required
                className="col-span-2"
                aside={
                  !readOnly &&
                  bundle.tyres.some((t) => t.position !== pos && t.brand) && (
                    <button type="button" onClick={copyFrom} className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink">
                      <Copy className="size-3.5" /> Same as other tyres
                    </button>
                  )
                }
              >
                <Input list="tyre-brands" value={draft.brand} disabled={readOnly} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} placeholder="e.g. Michelin" />
                <datalist id="tyre-brands">
                  {TYRE_BRANDS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </Field>
              <Field label="Size">
                <Input value={draft.size} disabled={readOnly} onChange={(e) => setDraft({ ...draft, size: e.target.value })} placeholder="215/60 R17" className="font-mono uppercase" />
              </Field>
              <Field label="DOT (WWYY)" hint={age !== null ? `${age} years old${age > 6 ? ' — ageing' : ''}` : undefined}>
                <Input value={draft.dot} disabled={readOnly} inputMode="numeric" maxLength={4} onChange={(e) => setDraft({ ...draft, dot: e.target.value.replace(/\D/g, '') })} placeholder="2421" className="tnum font-mono" />
              </Field>
              <Field label="Pressure" className="col-span-2">
                <InputAffix affix="psi">
                  <Input type="number" inputMode="numeric" disabled={readOnly} value={draft.pressure} onChange={(e) => setDraft({ ...draft, pressure: e.target.value })} placeholder="33" className="tnum" />
                </InputAffix>
              </Field>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-semibold text-ink">Visual condition</div>
              <div className="flex flex-wrap gap-2">
                {TYRE_VISUALS.map((v) => (
                  <Chip key={v.id} active={draft.visual === v.id} onClick={() => !readOnly && setDraft({ ...draft, visual: v.id })} tone={v.id === 'good' ? 'accent' : v.id === 'bulge' || v.id === 'sidewall_cut' ? 'danger' : 'warn'}>
                    {v.label}
                  </Chip>
                ))}
              </div>
            </div>

            <Field label="Note">
              <Textarea rows={2} disabled={readOnly} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Optional remarks" />
            </Field>

            <div>
              <div className="mb-2 text-[13px] font-semibold text-ink">Tyre photo</div>
              <AnimatePresence>
                {currentPhoto && (
                  <PhotoStrip
                    photos={[photoIndex.get(currentPhoto)].filter(Boolean) as Photograph[]}
                    size={88}
                    className="mb-3"
                    onRemove={
                      readOnly
                        ? undefined
                        : async (p) => {
                            await persist(null)
                            await actions.removePhoto(p.id)
                          }
                    }
                  />
                )}
              </AnimatePresence>
              {!readOnly && !currentPhoto && (
                <PhotoCaptureButtons
                  target={{ inspectionId: bundle.inspection.id, kind: 'tyre', refId: pos!, caption: `${TYRE_POSITIONS.find((p) => p.id === pos)?.label} tyre` }}
                  onAdded={(p) => persist(p.id)}
                />
              )}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
    </div>
  )
}
