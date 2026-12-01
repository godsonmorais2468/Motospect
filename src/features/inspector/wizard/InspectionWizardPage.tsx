import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ClipboardCheck, LayoutList, Lock, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { SectionIcon } from '@/components/ui/Brand'
import { Button, IconButton } from '@/components/ui/Button'
import { EmptyState, Skeleton } from '@/components/ui/Misc'
import { BottomSheet } from '@/components/ui/Overlay'
import { haptic } from '@/utils/device'
import { ProgressBar, ProgressRing } from '@/components/ui/Progress'
import { DamageMapEditor } from '@/features/damage-map/DamageMapEditor'
import { useInspectionActions } from '@/features/inspections/useInspectionActions'
import { MandatoryPhotos } from '@/features/photographs/MandatoryPhotos'
import { TyreEditor } from '@/features/tyres/TyreEditor'
import { useInspectionBundle } from '@/hooks/useData'
import { useDebouncedCallback } from '@/hooks/useUtils'
import { stepsOf, templateOf } from '@/services/templateService'
import { stepProgress, validateInspection, type StepId } from '@/services/validationService'
import { startInspection } from '@/services/workflowService'
import { toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import { useInspectionStore } from '@/store/inspectionStore'
import { cn } from '@/utils/format'
import { Plate, SaveIndicator, SentBackBanner } from '../components'
import { SaveDraftButton } from './SaveDraftButton'
import { ChecklistSection } from './ChecklistSection'
import { ExtraBlocks } from './ExtraBlocks'
import { DocumentsPanel } from './DocumentsPanel'
import { ObdPanel } from './ObdPanel'


export default function InspectionWizardPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const session = useAuthStore((s) => s.session)
  const bundle = useInspectionBundle(id)
  const actions = useInspectionActions(bundle)
  const pending = useInspectionStore((s) => s.pending)
  const [dir, setDir] = useState(1)
  const [highlighted, setHighlighted] = useState<Set<StepId>>(new Set())
  const [sectionsOpen, setSectionsOpen] = useState(false)
  const started = useRef(false)
  const pillsRef = useRef<HTMLDivElement>(null)

  const template = bundle ? templateOf(bundle.inspection) : null
  const STEPS = useMemo(() => (template ? stepsOf(template) : []), [template])
  const loaded = Boolean(bundle)
  const stepId = (params.get('step') as StepId) || STEPS[0]?.id
  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.id === stepId))
  const step = STEPS[stepIndex]
  const focusItem = params.get('item')

  const validation = useMemo(() => (bundle ? validateInspection(bundle) : null), [bundle])
  const status = bundle?.inspection.status
  const readOnly = status === 'submitted' || status === 'approved'
  const mine = bundle && session?.inspectorId === bundle.inspection.inspectorId

  useEffect(() => {
    if (!bundle || started.current || !session || !mine) return
    if (bundle.inspection.status === 'assigned' || bundle.inspection.status === 'sent_back') {
      started.current = true
      void startInspection(bundle, { name: session.name, role: 'inspector' })
    }
  }, [bundle, session, mine])

  const persistProgress = useDebouncedCallback((p: number) => void actions.setInspection({ progress: p }), 1200)
  useEffect(() => {
    if (!validation || !bundle || readOnly) return
    if (validation.percent !== bundle.inspection.progress) persistProgress(validation.percent)
  }, [validation, bundle, readOnly, persistProgress])

  useEffect(() => {
    if (focusItem) setHighlighted((h) => new Set(h).add(stepId))
  }, [focusItem, stepId])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    const el = pillsRef.current?.querySelector<HTMLElement>(`[data-step="${stepId}"]`)
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [stepId, loaded])

  useEffect(() => {
    if (!pending) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [pending])

  if (bundle === undefined)
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-10" />
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    )
  if (bundle === null || !mine || !step)
    return <EmptyState icon={<TriangleAlert className="size-6" />} title="Inspection not available" description="This job does not exist or is assigned to another inspector." action={<Link to="/inspector/jobs"><Button>Back to jobs</Button></Link>} className="min-h-dvh" />

  const go = (i: number) => {
    const target = STEPS[Math.max(0, Math.min(STEPS.length - 1, i))]
    haptic()
    setDir(i > stepIndex ? 1 : -1)
    setSectionsOpen(false)
    setParams({ step: target.id }, { replace: true })
  }

  const next = () => {
    const issues = validation ? stepProgress(validation, step.id).issues.length : 0
    if (issues && !readOnly) {
      setHighlighted((h) => new Set(h).add(step.id))
      toast.warning(`${issues} item${issues > 1 ? 's' : ''} still open in ${step.short}`, 'Continue now — the preview screen lists everything left.')
    }
    if (stepIndex === STEPS.length - 1) navigate(`/inspector/jobs/${bundle.inspection.id}/review`)
    else go(stepIndex + 1)
  }

  const sp = stepProgress(validation!, step.id)
  const wide = step.kind === 'damage' || step.kind === 'tyres' || step.kind === 'photos'

  return (
    <div className="min-h-dvh pb-28">
      <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-xl">
        <div className={cn('mx-auto flex items-center gap-2 px-3 pt-2.5 pb-2 lg:px-6', wide ? 'max-w-5xl' : 'max-w-2xl', 'lg:max-w-6xl')}>
          <IconButton label="Back to job" onClick={() => navigate(`/inspector/jobs/${bundle.inspection.id}`)}>
            <ChevronLeft className="size-5" />
          </IconButton>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Plate value={bundle.booking.vehicle.registration} size="sm" />
            </div>
            <div className="mt-0.5 truncate text-xs font-medium text-muted">
              {bundle.booking.vehicle.make} {bundle.booking.vehicle.model} · {bundle.inspection.reportId}
            </div>
          </div>
          {readOnly ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-xs font-semibold text-muted">
              <Lock className="size-3.5" /> Locked
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <SaveIndicator className="max-sm:hidden" />
              <SaveDraftButton onSave={() => actions.setInspection({ progress: validation!.percent })} />
            </div>
          )}
        </div>
        <div className={cn('mx-auto px-4 pb-2 lg:px-6 lg:pb-3', wide ? 'max-w-5xl' : 'max-w-2xl', 'lg:max-w-6xl')}>
          <div className="mb-1 flex justify-between text-[11px] font-semibold text-subtle">
            <span>Overall progress</span>
            <span className="tnum text-ink">{validation!.percent}%</span>
          </div>
          <ProgressBar value={validation!.percent} tone={validation!.percent === 100 ? 'ok' : 'accent'} />
        </div>
        <div ref={pillsRef} className={cn('no-scrollbar mx-auto flex gap-1.5 overflow-x-auto px-3 pb-2.5 lg:hidden', wide ? 'max-w-5xl' : 'max-w-2xl')}>
          {STEPS.map((s, i) => {
            const p = stepProgress(validation!, s.id)
            const active = s.id === step.id
            const done = p.percent === 100 && p.issues.length === 0
            return (
              <button
                key={s.id}
                data-step={s.id}
                onClick={() => go(i)}
                className={cn(
                  'relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border pr-3 pl-1.5 text-xs font-semibold transition-colors',
                  active ? 'border-accent bg-accent text-white' : done ? 'border-ok/40 bg-ok-soft text-ok' : 'border-line bg-card text-muted',
                )}
              >
                <span className={cn('tnum grid size-6 place-items-center rounded-full text-[10px] font-bold', active ? 'bg-white/20' : done ? 'bg-ok text-white' : 'bg-elevated')}>{i + 1}</span>
                {s.short}
                {!active && !done && p.percent > 0 && <span className="tnum text-[10px] opacity-70">{p.percent}%</span>}
              </button>
            )
          })}
        </div>
      </header>

      <div className={cn('mx-auto px-4 pt-5 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-6 lg:px-6 lg:pt-6', wide ? 'max-w-5xl' : 'max-w-2xl', 'lg:max-w-6xl')}>
        <aside className="hidden lg:block">
          <div className="chrome grain sticky top-32 overflow-hidden rounded-xl p-3 shadow-[0_30px_60px_-30px_rgba(12,13,24,0.8)]">
            <div className="flex items-center justify-between px-2 pt-1 pb-3">
              <span className="text-xs font-bold tracking-[0.14em] text-chrome-muted uppercase">Steps</span>
              <span className="tnum rounded-full bg-pop px-2 py-0.5 text-[11px] font-extrabold text-pop-ink">{validation!.percent}%</span>
            </div>
            <nav className="scroll-thin max-h-[calc(100dvh-220px)] space-y-1 overflow-y-auto">
              {STEPS.map((s, i) => {
                const p = stepProgress(validation!, s.id)
                const done = p.percent === 100 && p.issues.length === 0
                const active = s.id === step.id
                return (
                  <button key={s.id} onClick={() => go(i)} className={cn('relative flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors', active ? 'text-ink' : 'text-chrome-muted hover:bg-elevated hover:text-ink')}>
                    {active && <motion.span layoutId="wizard-rail" className="glass absolute inset-0 rounded-2xl" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                    <span className={cn('relative grid size-9 shrink-0 place-items-center rounded-xl', done ? 'bg-pop text-pop-ink' : active ? 'brand-gradient text-white' : 'bg-elevated')}>
                      {done ? <Check className="size-4" strokeWidth={3} /> : <SectionIcon icon={s.icon} className="size-4" />}
                    </span>
                    <span className="relative min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold">{s.short}</span>
                      <span className="block text-[11px] opacity-70">{p.issues.length && !readOnly ? `${p.issues.length} open` : `${p.percent}% · step ${i + 1}`}</span>
                    </span>
                  </button>
                )
              })}
            </nav>
          </div>
        </aside>
        <div className="min-w-0">
        {bundle.inspection.status !== 'approved' && <div className="mb-4 empty:hidden">{<SentBackBanner inspection={bundle.inspection} comments={bundle.comments} compact />}</div>}
        {readOnly && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-card p-4 text-sm text-muted">
            <Lock className="size-5 shrink-0 text-subtle" /> This inspection is finished and locked.
          </div>
        )}

        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={step.id}
            custom={dir}
            initial={{ opacity: 0, x: dir * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -28 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="mb-5 flex items-center gap-4">
              <ProgressRing value={sp.percent} size={58} stroke={5} tone={sp.percent === 100 && !sp.issues.length ? 'ok' : 'accent'}>
                <SectionIcon icon={step.icon} className="size-5 text-accent-ink" />
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-subtle">
                  Step {stepIndex + 1} of {STEPS.length} · {sp.done}/{sp.total} complete
                </div>
                <h1 className="text-[19px] leading-tight font-extrabold tracking-tight text-ink sm:truncate sm:text-[22px]">{step.title}</h1>
                <p className="line-clamp-2 text-[13px] leading-snug text-muted sm:line-clamp-1">{step.description}</p>
              </div>
            </div>

            {highlighted.has(step.id) && sp.issues.length > 0 && !readOnly && (
              <div className="mb-4 rounded-2xl border border-warn/40 bg-warn-soft px-4 py-3 text-[13px] text-warn">
                <span className="font-bold">{sp.issues.length} open item{sp.issues.length > 1 ? 's' : ''}:</span> {sp.issues.slice(0, 3).map((i) => i.message.split(' — ')[0]).join(', ')}
                {sp.issues.length > 3 ? '…' : ''}
              </div>
            )}

            <div className="space-y-6">
              {step.kind === 'documents' && <DocumentsPanel bundle={bundle} actions={actions} readOnly={readOnly} />}
              {step.kind === 'damage' && <DamageMapEditor bundle={bundle} actions={actions} readOnly={readOnly} />}
              {step.kind === 'tyres' && <TyreEditor bundle={bundle} actions={actions} readOnly={readOnly} />}
              {step.kind === 'obd' && <ObdPanel bundle={bundle} actions={actions} readOnly={readOnly} />}
              {step.kind === 'photos' ? (
                <MandatoryPhotos bundle={bundle} actions={actions} readOnly={readOnly} />
              ) : (
                <div className={cn(wide && 'mx-auto max-w-2xl')}>
                  <ChecklistSection heading={step.kind !== 'checklist' ? 'Checklist' : undefined} sectionId={step.id} bundle={bundle} actions={actions} highlight={highlighted.has(step.id)} focusItemId={focusItem} readOnly={readOnly} />
                  <div className="mt-6">
                    <ExtraBlocks sectionId={step.id} bundle={bundle} actions={actions} readOnly={readOnly} />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
        </div>
      </div>

      <footer className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/90 pt-3 backdrop-blur-xl">
        <div className={cn('mx-auto flex items-center gap-2 px-4 lg:px-6 lg:pl-[330px]', wide ? 'max-w-5xl' : 'max-w-2xl', 'lg:max-w-6xl')}>
          <Button
            variant="secondary"
            size="xl"
            className="relative w-14 shrink-0 px-0"
            onClick={() => {
              haptic()
              setSectionsOpen(true)
            }}
            aria-label="All sections"
          >
            <LayoutList className="size-5" />
            {validation!.issues.length > 0 && !readOnly && <span className="absolute top-2 right-2 size-2 rounded-full bg-warn ring-2 ring-surface" />}
          </Button>
          <Button variant="secondary" size="xl" className="w-14 shrink-0 px-0" disabled={stepIndex === 0} onClick={() => go(stepIndex - 1)} aria-label="Previous section">
            <ArrowLeft className="size-5" />
          </Button>
          <Button
            size="xl"
            block
            className="min-w-0"
            onClick={() => {
              haptic()
              next()
            }}
            iconRight={stepIndex === STEPS.length - 1 ? <ClipboardCheck className="size-5 shrink-0" /> : <ArrowRight className="size-5 shrink-0" />}
          >
            <span className="truncate">
              {stepIndex === STEPS.length - 1 ? (
                'Preview report'
              ) : (
                <>
                  <span className="max-sm:hidden">Next: </span>
                  {STEPS[stepIndex + 1].short}
                </>
              )}
            </span>
          </Button>
        </div>
      </footer>

      <BottomSheet
        open={sectionsOpen}
        onClose={() => setSectionsOpen(false)}
        title="Inspection sections"
        subtitle={`${validation!.percent}% complete · ${validation!.issues.length} open item${validation!.issues.length === 1 ? '' : 's'}`}
        footer={
          <Button size="lg" block variant={validation!.canSubmit ? 'success' : 'secondary'} icon={<ClipboardCheck className="size-4" />} onClick={() => navigate(`/inspector/jobs/${bundle.inspection.id}/review`)}>
            Preview report
          </Button>
        }
      >
        <div className="space-y-1.5">
          {STEPS.map((s, i) => {
            const p = stepProgress(validation!, s.id)
            const done = p.percent === 100 && p.issues.length === 0
            const active = s.id === step.id
            return (
              <button
                key={s.id}
                onClick={() => go(i)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors active:scale-[0.99]',
                  active ? 'border-accent bg-accent-soft' : 'border-line bg-card',
                )}
              >
                <ProgressRing value={p.percent} size={40} stroke={4} tone={done ? 'ok' : active ? 'accent' : 'neutral'}>
                  {done ? <Check className="size-4 text-ok" strokeWidth={3} /> : <SectionIcon icon={s.icon} className={cn('size-4', active ? 'text-accent-ink' : 'text-muted')} />}
                </ProgressRing>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-semibold text-subtle">Step {i + 1}</span>
                  <span className="block text-sm leading-snug font-bold text-ink sm:truncate">{s.title}</span>
                </span>
                {p.issues.length > 0 && !readOnly ? (
                  <span className="tnum rounded-lg bg-warn-soft px-2 py-1 text-xs font-bold text-warn">{p.issues.length} open</span>
                ) : (
                  <span className="tnum text-xs font-semibold text-subtle">{p.percent}%</span>
                )}
              </button>
            )
          })}
        </div>
      </BottomSheet>
    </div>
  )
}
