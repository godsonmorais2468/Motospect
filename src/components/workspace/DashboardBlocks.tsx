import { useCarPaint } from '@/store/themeStore'
import { motion } from 'framer-motion'
import { ArrowRight, CalendarCheck2, CalendarDays, MapPin, Play, Zap, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { InspectionSummary, Photograph } from '@/types'
import { cn, formatDate, formatTime, isToday } from '@/utils/format'
import { NumberPlate } from '@/components/vehicle/NumberPlate'
import { VehicleThumb } from './VehicleThumb'

/** Section card with an icon title and an optional "View all" link. */
export function Panel({ icon: Icon, title, action, children, className, bodyClassName }: { icon: LucideIcon; title: ReactNode; action?: { label: string; to: string }; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn('card flex flex-col', className)}>
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
        <span className="tyre mr-1 grid size-8 shrink-0 place-items-center rounded-full bg-navy text-white">
          <Icon className="size-4" strokeWidth={2.2} />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[17px] font-bold text-ink">{title}</h2>
        {action && (
          <Link to={action.to} className="group inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-accent hover:text-accent-2">
            {action.label} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      <div className={cn('flex-1 px-4 pb-4 sm:px-6 sm:pb-5', bodyClassName)}>{children}</div>
    </section>
  )
}

/** Campaign-style banner with the brand car on the right. */
export function HeroBanner({ to, cta }: { to: string; cta: string }) {
  const paint = useCarPaint()
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative isolate overflow-hidden sm:min-h-[300px] rounded-[18px] bg-gradient-to-br from-brand-50 via-brand-100 to-brand-200 shadow-card"
    >
      <img
        style={{ filter: paint }}
        src="/brand/hero.webp"
        alt="Motospect inspected vehicle"
        className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover object-[58%_62%] max-sm:static max-sm:h-32 max-sm:[mask-image:linear-gradient(to_top,transparent,#000_35%)] sm:w-[58%] sm:[mask-image:linear-gradient(to_right,transparent,#000_22%)]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_0%_50%,color-mix(in_srgb,var(--b-50)_95%,transparent),transparent_70%)]" />
      <div className="flex flex-col justify-center p-4 max-sm:pt-0 sm:h-full sm:w-[56%] sm:max-w-[500px] sm:p-9">
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/90 max-sm:hidden px-3 py-1.5 text-xs font-semibold text-accent shadow-card">
          <span className="size-2 rounded-full bg-accent" /> Motospect
        </span>
        <h2 className="text-[21px] leading-[1.15] sm:mt-4 font-bold tracking-[-0.03em] text-ink sm:text-[32px] 2xl:text-[36px]">Professional Vehicle Inspection Made Simple</h2>
        <p className="mt-3 max-w-[400px] text-[15px] leading-relaxed text-muted max-sm:hidden">Inspect, verify and generate professional reports with ease and accuracy.</p>
        <Link
          to={to}
          className="group mt-4 inline-flex h-11 items-center justify-center gap-2.5 rounded-xl max-sm:w-full sm:mt-6 sm:h-12 sm:w-fit bg-accent pr-5 pl-4 text-[15px] font-semibold text-white shadow-[0_12px_26px_-12px_color-mix(in_srgb,var(--brand-primary)_80%,transparent)] transition-[background-color,transform] hover:bg-accent-2 active:scale-[0.98]"
        >
          <Play className="size-4 fill-current" /> {cta}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </motion.section>
  )
}

/** The appointment to deal with next. */
export function NextInspectionCard({ job, photo, viewAll, onOpen }: { job: InspectionSummary | undefined; photo?: Photograph; viewAll: string; onOpen: (s: InspectionSummary) => void }) {
  return (
    <Panel icon={CalendarCheck2} title="Next Inspection" action={{ label: 'View All', to: viewAll }} className="h-full" bodyClassName="flex flex-col">
      {job ? (
        <>
          <div className="flex items-center gap-4">
            <VehicleThumb summary={job} photo={photo} className="h-20 w-28 rounded-2xl sm:h-24 sm:w-32" iconClassName="size-10" />
            <div className="min-w-0">
              <div className="truncate text-[17px] font-bold text-ink">
                {job.booking.vehicle.make} {job.booking.vehicle.model}
              </div>
              <NumberPlate value={job.booking.vehicle.registration} size="md" className="mt-1.5" />
              {job.inspection.status === 'sent_back' && <span className="mt-1.5 inline-block rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger">Needs corrections</span>}
              {job.inspection.status === 'in_progress' && <span className="mt-1.5 inline-block rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-semibold text-info">{job.inspection.progress}% filled</span>}
            </div>
          </div>
          <div className="mt-3 space-y-2 text-sm text-ink sm:mt-4">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="size-4 shrink-0 text-accent" />
              {isToday(job.booking.appointmentDate) ? 'Today' : formatDate(job.booking.appointmentDate, { weekday: 'short', day: 'numeric', month: 'short' })}, {formatTime(job.booking.appointmentTime)}
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="size-4 shrink-0 text-accent" />
              <span className="truncate">{job.booking.customer.location}</span>
            </div>
          </div>
          <button
            onClick={() => onOpen(job)}
            className="group mt-auto inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-accent text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-white max-md:mt-5"
          >
            View Details <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </>
      ) : (
        <div className="grid flex-1 place-items-center py-6 text-center">
          <div>
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-ok-soft text-ok">
              <CalendarCheck2 className="size-6" />
            </span>
            <div className="mt-3 font-semibold text-ink">No upcoming inspections</div>
            <p className="text-[13px] text-subtle">New assignments appear here automatically.</p>
          </div>
        </div>
      )}
    </Panel>
  )
}

export interface QuickAction {
  label: string
  hint: string
  icon: LucideIcon
  to: string
  tone: 'blue' | 'purple' | 'green' | 'orange'
}

const QUICK_TONES: Record<QuickAction['tone'], string> = {
  blue: 'bg-accent text-white',
  purple: 'bg-violet-soft text-violet',
  green: 'bg-ok-soft text-ok',
  orange: 'bg-warn-soft text-[#e1561d]',
}

export function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <Panel icon={Zap} title="Quick Actions" className="h-full">
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-2 sm:gap-3">
        {actions.map((a) => (
          <Link key={a.label} to={a.to} className="group relative flex min-w-0 flex-col items-center rounded-[10px_24px_10px_24px] border border-line bg-surface/60 px-3 py-4 text-center max-sm:border-transparent max-sm:bg-transparent max-sm:px-0.5 max-sm:py-1.5 max-sm:active:scale-95 transition-[border-color,background-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-accent/30 hover:bg-card hover:shadow-card">
            <span className={cn('tyre mt-1 grid size-11 place-items-center rounded-full shadow-[inset_0_-3px_6px_color-mix(in_srgb,var(--c-navy)_16%,transparent)] transition-transform duration-300 group-hover:scale-105', QUICK_TONES[a.tone])}>
              <a.icon className="size-5" />
            </span>
            <span className="mt-3 text-[11px] leading-tight font-semibold text-ink sm:mt-3.5 sm:text-[13px]">{a.label}</span>
            <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-subtle max-sm:hidden">{a.hint}</span>
            <ArrowRight className="absolute top-3 right-3 size-3.5 text-subtle opacity-0 transition-opacity group-hover:opacity-100 max-sm:hidden" />
          </Link>
        ))}
      </div>
    </Panel>
  )
}

/** Deep blue brand card with the car in its night studio. */
export function PromoPanel({ to }: { to: string }) {
  const paint = useCarPaint()
  return (
    <section className="promo-blue relative isolate flex flex-col overflow-hidden rounded-[18px] p-4 shadow-card sm:min-h-[300px] sm:p-6">
      <img src="/brand/promo.webp" alt="" style={{ filter: paint }} className="absolute right-0 bottom-0 -z-10 h-[78%] w-[118%] max-w-none object-cover object-[30%_60%] opacity-90 mix-blend-screen max-sm:h-full max-sm:w-[80%] max-sm:opacity-50 [mask-image:linear-gradient(to_top,#000_55%,transparent)]" />
      <h2 className="text-[19px] leading-tight sm:text-[24px] font-bold tracking-[-0.02em] text-white">
        Smart Inspections.
        <br />
        Better Decisions.
      </h2>
      <p className="mt-2 max-w-[220px] text-[13px] text-white/75 sm:text-sm">Advanced inspection tools for a safer tomorrow.</p>
      <Link to={to} className="group mt-4 inline-flex h-10 w-fit items-center gap-2 rounded-xl bg-white/12 px-4 text-[13px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm transition-colors hover:bg-white/20">
        Learn More <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  )
}
