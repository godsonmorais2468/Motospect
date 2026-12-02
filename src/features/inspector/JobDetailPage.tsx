import { motion } from 'framer-motion'
import { ArrowRight, CalendarClock, ChevronLeft, Fuel, Gauge, Hash, Lock, MapPin, Navigation, Phone, Settings2, StickyNote, TriangleAlert, User } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ScorePill, StatusBadge } from '@/components/ui/Badge'
import { CategoryIcon, SectionIcon } from '@/components/ui/Brand'
import { Button, IconButton } from '@/components/ui/Button'
import { vehiclePicture } from '@/data/luxury'
import { EmptyState, Skeleton } from '@/components/ui/Misc'
import { ProgressRing } from '@/components/ui/Progress'
import { useInspectionBundle } from '@/hooks/useData'
import { HEAD_KIND_META, headsOf } from '@/services/templateService'
import { startInspection } from '@/services/workflowService'
import { toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import { capitalize, formatDate, formatDateTime, formatKm, formatTime, relativeTime } from '@/utils/format'
import { Plate, SentBackBanner } from './components'

export default function JobDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const bundle = useInspectionBundle(id)
  const [busy, setBusy] = useState(false)

  if (bundle === undefined)
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 lg:px-8">
        <Skeleton className="h-48 rounded-3xl" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    )
  if (bundle === null || bundle.inspection.inspectorId !== session?.inspectorId)
    return <EmptyState icon={<TriangleAlert className="size-6" />} title="Job not found" description="This job does not exist or is not assigned to you." action={<Link to="/inspector/jobs"><Button>Back to jobs</Button></Link>} />

  const { inspection, booking } = bundle
  const v = booking.vehicle
  const st = inspection.status
  const locked = st === 'submitted' || st === 'approved'

  const begin = async () => {
    if (st === 'approved') return navigate(`/inspector/jobs/${inspection.id}/report`)
    setBusy(true)
    try {
      if (st === 'assigned' || st === 'sent_back') await startInspection(bundle, { name: session!.name, role: 'inspector' })
      navigate(`/inspector/jobs/${inspection.id}/inspection${st === 'sent_back' && inspection.sentBackSections?.[0] ? `?step=${inspection.sentBackSections[0]}` : ''}`)
    } catch (e) {
      toast.error('Could not start inspection', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const cta = st === 'assigned' ? 'Start inspection' : st === 'sent_back' ? 'Start corrections' : st === 'in_progress' ? `Continue inspection` : st === 'approved' ? 'View report' : 'View inspection (read-only)'

  const template = inspection.template
  const heads = headsOf(template)
  const ctaButton = (
    <Button size="xl" block variant={st === 'submitted' ? 'secondary' : 'primary'} loading={busy} onClick={begin} iconRight={<ArrowRight className="size-5" />}>
      {cta}
    </Button>
  )

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-32 sm:px-6 lg:px-8 lg:pb-12">
      <div className="mb-4 flex items-center gap-2">
        <IconButton label="Back to jobs" variant="secondary" onClick={() => navigate('/inspector/jobs')}>
          <ChevronLeft className="size-5" />
        </IconButton>
        <span className="text-sm font-bold text-muted">Job details</span>
        <span className="ml-auto font-mono text-xs font-bold text-subtle">{inspection.reportId}</span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6">
        {/* Left: vehicle and what will be inspected */}
        <div className="min-w-0 space-y-5">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="chrome grain relative overflow-hidden rounded-xl p-4 sm:p-6 shadow-[0_30px_60px_-30px_rgba(12,13,24,0.8)]">
            <CategoryIcon icon={template.categoryIcon} className="pointer-events-none absolute -top-12 right-24 size-56 -rotate-12 text-ink/[0.05]" />
            {vehiclePicture(v.make, v.model) && <img src={vehiclePicture(v.make, v.model)!} alt={`${v.make} ${v.model}`} className="relative mb-4 h-44 w-full rounded-2xl object-cover max-sm:-mx-4 max-sm:-mt-4 max-sm:w-[calc(100%+2rem)] max-sm:max-w-none max-sm:rounded-none sm:h-56" />}
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0 max-sm:flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-pop px-2.5 py-1 text-[11px] font-extrabold text-pop-ink">
                  <CategoryIcon icon={template.categoryIcon} className="size-3.5" /> {template.categoryName}
                </span>
                <h1 className="mt-3 text-[23px] leading-tight font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">
                  {v.make} {v.model}
                </h1>
                <p className="text-sm text-chrome-muted">
                  {v.variant} · {v.year}
                </p>
                <div className="mt-3">
                  <Plate value={v.registration} size="lg" />
                </div>
              </div>
              <div className="shrink-0 max-sm:absolute max-sm:top-0 max-sm:right-0">
              {st === 'in_progress' || st === 'sent_back' ? (
                <ProgressRing value={inspection.progress} size={76} stroke={7} tone={st === 'sent_back' ? 'danger' : 'accent'}>
                  <span className="tnum text-base font-extrabold text-ink">{inspection.progress}%</span>
                </ProgressRing>
              ) : (
                <StatusBadge status={st} audience="inspector" />
              )}
              </div>
            </div>
            <div className="relative mt-4 grid grid-cols-3 gap-2 sm:mt-6">
              {[
                { icon: Fuel, label: 'Fuel', value: capitalize(v.fuel) },
                { icon: Settings2, label: 'Gearbox', value: capitalize(v.transmission) },
                { icon: Gauge, label: 'Odometer', value: formatKm(v.odometer) },
              ].map((x) => (
                <div key={x.label} className="glass min-w-0 rounded-2xl px-1.5 py-2.5 sm:px-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-chrome-muted uppercase sm:tracking-wider">
                    <x.icon className="size-3.5 shrink-0 max-sm:hidden" /> {x.label}
                  </div>
                  <div className="tnum mt-0.5 truncate text-[12.5px] font-extrabold text-ink sm:text-sm">{x.value}</div>
                </div>
              ))}
            </div>
          </motion.div>

          <section className="card p-4 sm:p-5">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <div className="eyebrow">Checklist</div>
                <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">What you will inspect</h2>
              </div>
              <span className="shrink-0 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent-ink max-sm:px-2 max-sm:text-[11px]">
                {template.items.filter((x) => x.type !== 'heading').length} fields · {template.photoSlots.length} photos
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {heads.map((h, i) => {
                const count = template.items.filter((x) => x.section === h.id && x.type !== 'heading').length
                return (
                  <motion.div
                    key={h.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.03 }}
                    className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 ring-1 ring-line/60"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-card text-accent shadow-sm">
                      <SectionIcon icon={h.icon} className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] leading-snug font-bold text-ink sm:truncate">{h.title}</span>
                      <span className="block text-[11px] text-subtle">
                        {count} field{count === 1 ? '' : 's'}
                        {h.kind !== 'checklist' ? ` · ${HEAD_KIND_META[h.kind].label}` : ''}
                      </span>
                    </span>
                    <span className="tnum text-[11px] font-bold text-subtle">{String(i + 1).padStart(2, '0')}</span>
                  </motion.div>
                )
              })}
            </div>
          </section>
        </div>

        {/* Right: actions, customer, appointment, history */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="hidden lg:block">{ctaButton}</div>
          <SentBackBanner inspection={inspection} comments={bundle.comments} />

          {locked && (
            <div className="card flex items-center gap-3 p-4">
              <Lock className="size-5 text-subtle" />
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-bold text-ink">{st === 'approved' ? 'Report generated' : 'Submitted — awaiting review'}</div>
                <div className="text-muted">{relativeTime(inspection.submittedAt)}</div>
              </div>
              <ScorePill score={inspection.score?.overall} />
            </div>
          )}

          <section className="card p-5">
            <div className="eyebrow mb-3">Customer</div>
            <div className="flex items-center gap-3">
              <div className="brand-gradient grid size-12 place-items-center rounded-2xl text-white">
                <User className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-extrabold text-ink">{booking.customer.name}</div>
                <div className="text-sm text-muted">{booking.customer.phone}</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href={`tel:${booking.customer.phone.replace(/\s/g, '')}`} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ok-soft text-sm font-bold text-ok transition-transform active:scale-[0.97]">
                <Phone className="size-4" /> Call
              </a>
              <a href={booking.customer.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent-soft text-sm font-bold text-accent-ink transition-transform active:scale-[0.97]">
                <Navigation className="size-4" /> Directions
              </a>
            </div>
          </section>

          <section className="card p-5">
            <div className="eyebrow mb-3">Appointment</div>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
                  <CalendarClock className="size-4" />
                </span>
                <span className="pt-1.5 font-bold text-ink">
                  {formatDate(booking.appointmentDate, { weekday: 'long', day: 'numeric', month: 'long' })} · {formatTime(booking.appointmentTime)}
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
                  <MapPin className="size-4" />
                </span>
                <span className="pt-1.5 text-ink">{booking.customer.location}</span>
              </div>
              <div className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
                  <Hash className="size-4" />
                </span>
                <span className="pt-1.5 font-mono text-ink">{inspection.reportId}</span>
              </div>
            </div>
          </section>

          {booking.notes && (
            <section className="rounded-xl bg-accent-soft p-5 ring-1 ring-accent/20">
              <div className="mb-1.5 flex items-center gap-2 text-[13px] font-bold text-accent-ink">
                <StickyNote className="size-4" /> Notes from operations
              </div>
              <p className="text-sm leading-relaxed text-ink">{booking.notes}</p>
            </section>
          )}

          <section className="card p-5">
            <div className="eyebrow mb-3">Timeline</div>
            <ol className="relative space-y-3 border-l-2 border-dashed border-line pl-4">
              {bundle.history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute top-1 -left-[23px] size-3 rounded-full border-2 border-card bg-accent shadow-[0_0_0_3px_var(--c-accent-soft)]" />
                  <div className="text-[13px] font-bold text-ink">{h.note ?? capitalize(h.to.replace('_', ' '))}</div>
                  <div className="text-xs text-subtle">
                    {h.byName} · {formatDateTime(h.at)}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-[var(--dock-h,0px)] z-30 border-t border-line bg-card px-4 pt-3 after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-card lg:hidden">
        <div className="mx-auto max-w-2xl">{ctaButton}</div>
      </div>
    </div>
  )
}
