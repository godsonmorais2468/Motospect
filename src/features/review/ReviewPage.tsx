import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  Cpu,
  FileText,
  History,
  Images,
  Info,
  Lock,
  Map as MapIcon,
  MessageSquareWarning,
  Disc3,
  ShieldAlert,
  TriangleAlert,
  Undo2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CategoryIcon, SectionIcon } from '@/components/ui/Brand'
import { Badge, ScorePill, StatusBadge, VerdictBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Textarea } from '@/components/ui/Field'
import { VehicleThumb } from '@/components/workspace/VehicleThumb'
import { Avatar, Chip, EmptyState, Skeleton, Switch } from '@/components/ui/Misc'
import { Dialog } from '@/components/ui/Overlay'
import { CategoryBar, ScoreRing } from '@/components/ui/Progress'
import { Tabs } from '@/components/ui/Tabs'
import { RED_FLAG_INDEX, VERDICT_META } from '@/data/catalog'
import { DamageMapEditor } from '@/features/damage-map/DamageMapEditor'
import { useInspectionActions } from '@/features/inspections/useInspectionActions'
import { Plate } from '@/features/inspector/components'
import { DocumentsPanel } from '@/features/inspector/wizard/DocumentsPanel'
import { ObdPanel } from '@/features/inspector/wizard/ObdPanel'
import { MandatoryPhotos } from '@/features/photographs/MandatoryPhotos'
import { TyreEditor } from '@/features/tyres/TyreEditor'
import { useInspectionBundle, useSettings } from '@/hooks/useData'
import { useDebouncedCallback } from '@/hooks/useUtils'
import { generateRemarks } from '@/services/remarksService'
import { scoringInputFor } from '@/services/reportService'
import { computeScore } from '@/services/scoringService'
import { groupByCategory, hasKind, headsOf, itemsForHead, templateOf } from '@/services/templateService'
import { approveInspection, sendBackInspection } from '@/services/workflowService'
import { confirmDialog, toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import type { Photograph, Remark, SectionId } from '@/types'
import { cn, formatDateTime, formatKm, relativeTime } from '@/utils/format'
import { AdminItemRow } from './AdminItemRow'
import { RemarksEditor } from './RemarksEditor'

type TabId = 'checklist' | 'damage' | 'tyres' | 'docs' | 'photos' | 'activity'

export default function ReviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const settings = useSettings()
  const bundle = useInspectionBundle(id)
  const actions = useInspectionActions(bundle)
  const [tab, setTab] = useState<TabId>('checklist')
  const [defectsOnly, setDefectsOnly] = useState(true)
  const [openSections, setOpenSections] = useState<Set<SectionId>>(new Set())
  const [sendBackOpen, setSendBackOpen] = useState(false)
  const [sendBackText, setSendBackText] = useState('')
  const [sendBackSections, setSendBackSections] = useState<SectionId[]>([])
  const [busy, setBusy] = useState(false)
  const [adminSummary, setAdminSummary] = useState('')
  const loadedSummary = bundle?.inspection.adminSummary

  useEffect(() => {
    if (loadedSummary !== undefined) setAdminSummary((s) => s || loadedSummary)
  }, [loadedSummary])
  const saveSummary = useDebouncedCallback((v: string) => void actions.setInspection({ adminSummary: v }), 500)

  const score = useMemo(() => (bundle ? computeScore(scoringInputFor(bundle, settings)) : null), [bundle, settings])
  const generated = useMemo(() => (bundle ? generateRemarks(scoringInputFor(bundle, settings)) : []), [bundle, settings])
  const photoIndex = useMemo(() => new Map((bundle?.photos ?? []).map((p) => [p.id, p])), [bundle?.photos])
  const sectionsPrimed = useRef(false)
  useEffect(() => {
    if (!score || sectionsPrimed.current) return
    sectionsPrimed.current = true
    setOpenSections(new Set(score.categories.filter((c) => c.counts.minor + c.counts.major > 0).map((c) => c.sectionId)))
  }, [score])

  if (bundle === undefined)
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-[600px] rounded-2xl" />
        <Skeleton className="h-[600px] rounded-2xl" />
      </div>
    )
  if (bundle === null)
    return <EmptyState icon={<TriangleAlert className="size-6" />} title="Inspection not found" action={<Link to="/admin/inspections"><Button>Back to inspections</Button></Link>} />

  const { inspection, booking, inspector } = bundle
  const template = templateOf(inspection)
  const SECTIONS = headsOf(template)
  const tools = { damage: hasKind(template, 'damage'), tyres: hasKind(template, 'tyres'), documents: hasKind(template, 'documents'), obd: hasKind(template, 'obd') }
  const itemsOf = (headId: string) => itemsForHead(template, headId, booking.vehicle.fuel, booking.vehicle.transmission)
  const st = inspection.status
  const editable = st === 'submitted'
  const remarks: Remark[] = inspection.remarksOverride ?? generated
  const s = score!
  const actor = { name: session!.name, role: 'admin' as const }
  const itemComments = Object.values(bundle.items).filter((r) => r.adminComment)
  const sectionsWithComments = [...new Set(itemComments.map((r) => SECTIONS.find((sec) => itemsOf(sec.id).some((i) => i.id === r.itemId))?.id).filter(Boolean))] as SectionId[]

  const toggleSection = (sid: SectionId) =>
    setOpenSections((prev) => {
      const n = new Set(prev)
      if (n.has(sid)) n.delete(sid)
      else n.add(sid)
      return n
    })

  const approve = async () => {
    const ok = await confirmDialog({
      title: 'Approve and publish report?',
      description: `${inspection.reportId} will be locked and the final report published with a score of ${s.overall?.toFixed(1) ?? '—'} — ${s.verdict ? VERDICT_META[s.verdict].label : 'no verdict'}.`,
      confirmLabel: 'Approve & publish',
    })
    if (!ok) return
    setBusy(true)
    try {
      await approveInspection(bundle, actor, inspection.remarksOverride ?? generated, adminSummary.trim())
      toast.success('Inspection approved', 'The report is published and ready to share')
      navigate(`/admin/reports/${inspection.id}`)
    } catch (e) {
      toast.error('Approval failed', (e as Error).message)
      setBusy(false)
    }
  }

  const sendBack = async () => {
    setBusy(true)
    try {
      await sendBackInspection(bundle, actor, sendBackText, [...new Set([...sendBackSections, ...sectionsWithComments])])
      toast.success('Sent back to inspector', `${inspector?.name ?? 'Inspector'} will see your comments`)
      setSendBackOpen(false)
      navigate('/admin/inspections?status=sent_back')
    } catch (e) {
      toast.error('Could not send back', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const photosOf = (ids: string[]) => ids.map((pid) => photoIndex.get(pid)).filter(Boolean) as Photograph[]

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Button variant="secondary" size="md" className="px-3" onClick={() => navigate('/admin/inspections')} aria-label="Back to inspections">
            <ArrowLeft className="size-4" />
          </Button>
          <VehicleThumb summary={bundle} className="h-20 w-28 max-sm:hidden" iconClassName="size-8" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-accent-ink">{inspection.reportId}</span>
              <StatusBadge status={st} />
              <Badge size="sm" icon={<CategoryIcon icon={template.categoryIcon} className="size-3.5" />}>
                {template.categoryName}
              </Badge>
            </div>
            <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-extrabold tracking-tight text-ink">
              {booking.vehicle.make} {booking.vehicle.model}
              <Plate value={booking.vehicle.registration} />
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Avatar name={inspector?.name ?? '?'} src={inspector?.photo} size={20} /> {inspector?.name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-3.5" /> {inspection.submittedAt ? `Submitted ${formatDateTime(inspection.submittedAt)}` : 'Not yet submitted'}
              </span>
              <span>
                {booking.vehicle.variant} · {booking.vehicle.year} · {formatKm(booking.vehicle.odometer)}
              </span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {st === 'approved' && (
            <Button variant="secondary" icon={<Undo2 className="size-4" />} onClick={() => setSendBackOpen(true)}>
              Send back
            </Button>
          )}
          <Button variant={st === 'approved' ? 'primary' : 'secondary'} icon={<FileText className="size-4" />} onClick={() => navigate(`/admin/reports/${inspection.id}`)}>
            {st === 'approved' ? 'Report & download' : 'Draft report'}
          </Button>
          {editable && (
            <>
              <Button variant="secondary" icon={<Undo2 className="size-4" />} onClick={() => setSendBackOpen(true)}>
                Send back
              </Button>
              <Button variant="success" icon={<CircleCheck className="size-4" />} loading={busy} onClick={approve}>
                Approve inspection
              </Button>
            </>
          )}
        </div>
      </div>

      {!editable && st !== 'approved' && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm text-muted">
          <Info className="size-4 shrink-0 text-accent-ink" />
          {st === 'sent_back'
            ? 'This inspection is with the inspector for corrections. Review actions unlock after resubmission.'
            : st === 'in_progress'
              ? `Inspection in progress (${inspection.progress}% complete). Review actions unlock after submission.`
              : st === 'assigned' ? 'Waiting for the inspector to start. Data appears here as it is captured.' : ''}
        </div>
      )}
      {st === 'approved' && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-ok/30 bg-ok-soft px-4 py-3 text-sm text-ok">
          <Lock className="size-4 shrink-0" /> Report generated {relativeTime(inspection.approvedAt)}. The inspection is locked; send it back if something needs correcting.
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <Tabs
            className="mb-4"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'checklist' as TabId, label: 'Checklist', icon: <ClipboardList className="size-4" /> },
              ...(tools.damage ? [{ id: 'damage' as TabId, label: 'Damage map', icon: <MapIcon className="size-4" />, count: bundle.damage.length }] : []),
              ...(tools.tyres ? [{ id: 'tyres' as TabId, label: 'Tyres', icon: <Disc3 className="size-4" /> }] : []),
              ...(tools.documents || tools.obd ? [{ id: 'docs' as TabId, label: tools.obd && tools.documents ? 'Docs & OBD' : tools.obd ? 'OBD' : 'Documents', icon: <Cpu className="size-4" /> }] : []),
              ...(template.photoSlots.length ? [{ id: 'photos' as TabId, label: 'Photos', icon: <Images className="size-4" />, count: bundle.photos.filter((p) => p.kind === 'mandatory').length }] : []),
              { id: 'activity' as TabId, label: 'Activity', icon: <History className="size-4" /> },
            ]}
          />
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {tab === 'checklist' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3">
                    <label className="flex items-center gap-2.5 text-sm text-muted">
                      <Switch checked={defectsOnly} onChange={setDefectsOnly} label="Show defects only" /> Show defects only
                    </label>
                    <div className="flex gap-2">
                      <Button size="xs" variant="ghost" onClick={() => setOpenSections(new Set(SECTIONS.map((x) => x.id)))}>
                        Expand all
                      </Button>
                      <Button size="xs" variant="ghost" onClick={() => setOpenSections(new Set())}>
                        Collapse all
                      </Button>
                    </div>
                  </div>
                  {SECTIONS.map((sec) => {
                    const cat = s.categories.find((c) => c.sectionId === sec.id)!
                    const items = itemsOf(sec.id)
                    const groups = groupByCategory(items.filter((i) => !defectsOnly || ['minor', 'major'].includes(bundle.items[i.id]?.status ?? '') || bundle.items[i.id]?.adminComment))
                    const isOpen = openSections.has(sec.id)
                    return (
                      <Card key={sec.id} className="overflow-hidden">
                        <button onClick={() => toggleSection(sec.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-elevated/40">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                            <SectionIcon icon={sec.icon} className="size-[18px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm leading-snug font-bold text-ink sm:truncate">{sec.title}</span>
                            <span className="block text-xs text-subtle">
                              {cat.counts.ok} OK · <span className={cn(cat.counts.minor && 'text-warn')}>{cat.counts.minor} minor</span> · <span className={cn(cat.counts.major && 'text-danger')}>{cat.counts.major} major</span>
                              {cat.counts.unanswered ? ` · ${cat.counts.unanswered} open` : ''}
                            </span>
                          </span>
                          <ScorePill score={cat.score} />
                          <ChevronDown className={cn('size-4 text-subtle transition-transform duration-200', isOpen && 'rotate-180')} />
                        </button>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
                              <div className="border-t border-line">
                                {(() => {
                                  const link =
                                    sec.kind === 'damage' && bundle.damage.length
                                      ? { tab: 'damage' as TabId, text: `${bundle.damage.length} panel damage record${bundle.damage.length > 1 ? 's' : ''} on the damage map` }
                                      : sec.kind === 'tyres' && bundle.tyres.length
                                        ? { tab: 'tyres' as TabId, text: `${bundle.tyres.length} tyre readings recorded` }
                                        : sec.kind === 'obd' && inspection.obdCodes.length
                                          ? { tab: 'docs' as TabId, text: `${inspection.obdCodes.length} fault code${inspection.obdCodes.length > 1 ? 's' : ''} recorded` }
                                          : null
                                  return link ? (
                                    <button onClick={() => setTab(link.tab)} className="flex w-full items-center justify-between gap-3 border-b border-line bg-accent-soft/40 px-4 py-2.5 text-left text-[13px] font-semibold text-accent-ink hover:bg-accent-soft">
                                      {link.text}
                                      <ArrowRight className="size-4" />
                                    </button>
                                  ) : null
                                })()}
                                {groups.length === 0 ? (
                                  <p className="px-4 py-5 text-center text-[13px] text-muted">{defectsOnly ? 'No checklist defects in this section.' : 'No applicable items.'}</p>
                                ) : (
                                  groups.map((g) => (
                                    <div key={g.category}>
                                      <div className="eyebrow border-b border-line bg-surface/50 px-4 py-1.5">{g.category}</div>
                                      <div className="divide-y divide-line">
                                        {g.items.map((item) => (
                                          <AdminItemRow key={item.id} item={item} result={bundle.items[item.id]} photos={photosOf(bundle.items[item.id]?.photoIds ?? [])} actions={actions} editable={editable} />
                                        ))}
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </Card>
                    )
                  })}
                </div>
              )}
              {tab === 'damage' && <DamageMapEditor bundle={bundle} actions={actions} readOnly={!editable} />}
              {tab === 'tyres' && <TyreEditor bundle={bundle} actions={actions} readOnly={!editable} />}
              {tab === 'docs' && (
                <div className={cn('grid gap-5', tools.documents && tools.obd && 'xl:grid-cols-2')}>
                  {tools.documents && <DocumentsPanel bundle={bundle} actions={actions} readOnly={!editable} />}
                  {tools.obd && <ObdPanel bundle={bundle} actions={actions} readOnly={!editable} />}
                </div>
              )}
              {tab === 'photos' && <MandatoryPhotos bundle={bundle} actions={actions} readOnly />}
              {tab === 'activity' && (
                <Card className="p-5">
                  <h3 className="mb-4 text-sm font-bold text-ink">Status history</h3>
                  <ol className="relative space-y-4 border-l border-line pl-5">
                    {[...bundle.history].reverse().map((h) => (
                      <li key={h.id} className="relative">
                        <span className="absolute top-1 -left-[26px] grid size-3 place-items-center rounded-full border-2 border-card bg-accent" />
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={h.to} size="sm" />
                          <span className="text-xs text-subtle">
                            {h.byName} · {formatDateTime(h.at)}
                          </span>
                        </div>
                        {h.note && <p className="mt-1 text-[13px] text-muted">{h.note}</p>}
                      </li>
                    ))}
                  </ol>
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <ScoreRing score={s.overall} size={104} stroke={8} critical={s.redFlags.length > 0} />
              <div className="min-w-0 flex-1">
                <div className="eyebrow">Overall assessment</div>
                <div className="mt-1.5">
                  <VerdictBadge verdict={s.verdict} />
                </div>
                <div className="mt-2.5 flex gap-3 text-xs">
                  <span>
                    <span className="tnum font-bold text-warn">{s.minor}</span> <span className="text-muted">minor</span>
                  </span>
                  <span>
                    <span className="tnum font-bold text-danger">{s.major}</span> <span className="text-muted">major</span>
                  </span>
                  <span>
                    <span className="tnum font-bold text-ink">{bundle.damage.length}</span> <span className="text-muted">panels</span>
                  </span>
                </div>
              </div>
            </div>
            {s.redFlags.length > 0 && (
              <div className="mt-4 space-y-1.5">
                {s.redFlags.map((f) => (
                  <div key={f} className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-[13px] font-semibold text-danger">
                    <ShieldAlert className="size-4 shrink-0" /> {RED_FLAG_INDEX[f].label}
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 border-t border-line pt-3">
              {s.categories.map((c) => (
                <CategoryBar key={c.sectionId} title={SECTIONS.find((x) => x.id === c.sectionId)?.shortTitle ?? c.title} score={c.score} compact />
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <RemarksEditor
              template={template}
              remarks={remarks}
              overridden={!!inspection.remarksOverride && editable}
              editable={editable}
              onChange={(next) => void actions.setInspection({ remarksOverride: next })}
              onReset={() => void actions.setInspection({ remarksOverride: null })}
            />
          </Card>

          <Card className="space-y-4 p-5">
            {inspection.inspectorSummary && (
              <div>
                <div className="eyebrow mb-1.5">Inspector summary</div>
                <p className="text-[13px] leading-relaxed text-ink">{inspection.inspectorSummary}</p>
              </div>
            )}
            <div>
              <div className="eyebrow mb-1.5">Admin review notes</div>
              <Textarea
                rows={3}
                disabled={!editable}
                value={adminSummary}
                onChange={(e) => {
                  setAdminSummary(e.target.value)
                  saveSummary(e.target.value)
                }}
                placeholder="Overall reviewer comment — printed on the report"
              />
            </div>
            {itemComments.length > 0 && editable && (
              <div className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs text-danger">
                <MessageSquareWarning className="mt-0.5 size-4 shrink-0" />
                {itemComments.length} item comment{itemComments.length > 1 ? 's' : ''} will be shown to the inspector if you send this back.
              </div>
            )}
            {editable && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button variant="secondary" icon={<Undo2 className="size-4" />} onClick={() => setSendBackOpen(true)}>
                  Send back
                </Button>
                <Button variant="success" icon={<CircleCheck className="size-4" />} loading={busy} onClick={approve}>
                  Approve
                </Button>
              </div>
            )}
          </Card>
        </aside>
      </div>

      <Dialog
        open={sendBackOpen}
        onClose={() => setSendBackOpen(false)}
        title="Send back to inspector"
        description="Explain exactly what needs to be corrected. The inspector sees this on their job."
        icon={<Undo2 className="size-5" />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSendBackOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={sendBackText.trim().length < 5} loading={busy} onClick={sendBack} icon={<Undo2 className="size-4" />}>
              Send back
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-[13px] font-medium text-muted">
              Comment for the inspector <span className="text-danger">*</span>
            </div>
            <Textarea rows={4} value={sendBackText} onChange={(e) => setSendBackText(e.target.value)} placeholder="e.g. Retake the engine number photo and confirm the rear-right door paint reading." autoFocus />
            {sendBackText.trim().length > 0 && sendBackText.trim().length < 5 && <p className="mt-1 text-xs text-danger">Please add a little more detail.</p>}
          </div>
          <div>
            <div className="mb-2 text-[13px] font-medium text-muted">Affected sections</div>
            <div className="flex flex-wrap gap-2">
              {SECTIONS.map((sec) => {
                const auto = sectionsWithComments.includes(sec.id)
                const active = sendBackSections.includes(sec.id) || auto
                return (
                  <Chip key={sec.id} active={active} tone="danger" onClick={() => !auto && setSendBackSections((p) => (p.includes(sec.id) ? p.filter((x) => x !== sec.id) : [...p, sec.id]))}>
                    {sec.shortTitle}
                  </Chip>
                )
              })}
            </div>
            {sectionsWithComments.length > 0 && <p className="mt-2 text-xs text-subtle">Sections with item comments are included automatically.</p>}
          </div>
          {itemComments.length > 0 && (
            <div className="rounded-xl border border-line bg-surface p-3">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-ink">
                Item comments <Badge size="sm">{itemComments.length}</Badge>
              </div>
              <ul className="space-y-1 text-xs text-muted">
                {itemComments.map((r) => (
                  <li key={r.id}>• {r.adminComment}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  )
}
