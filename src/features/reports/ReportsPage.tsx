import { motion } from 'framer-motion'
import { CalendarDays, FileCheck2, FileText, Gauge as GaugeIcon, Search, SearchX, ShieldCheck, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Field'
import { EmptyState, Skeleton } from '@/components/ui/Misc'
import { Tabs } from '@/components/ui/Tabs'
import { VehicleThumb } from '@/components/workspace/VehicleThumb'
import { VERDICT_META } from '@/data/catalog'
import { rolePaths, useCoverPhotos, useScopedSummaries } from '@/hooks/useWorkspace'
import { scoreTone } from '@/services/scoringService'
import { useAuthStore } from '@/store/authStore'
import { Gauge } from '@/components/vehicle/Gauge'
import { NumberPlate } from '@/components/vehicle/NumberPlate'
import type { InspectionSummary, Verdict } from '@/types'
import { cn, formatDate, formatScore } from '@/utils/format'

const SCORE_COLOUR = { ok: '#128a5a', warn: '#e08a12', danger: '#d94848', neutral: '#6b7899' } as const
const SCORE_TEXT = { ok: 'text-ok', warn: 'text-warn', danger: 'text-danger', neutral: 'text-subtle' } as const

function ReportCard({ s, index, onOpen, photo }: { s: InspectionSummary; index: number; onOpen: () => void; photo: Parameters<typeof VehicleThumb>[0]['photo'] }) {
  const verdict = s.inspection.score?.verdict
  const score = s.inspection.score?.overall ?? null
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.35 }}
      className="card card-hover group flex min-w-0 overflow-hidden text-left max-sm:items-stretch max-sm:rounded-[10px_22px_10px_22px] sm:flex-col"
    >
      <div className="relative max-sm:w-28 max-sm:shrink-0">
        <VehicleThumb summary={s} photo={photo} className="h-full w-full rounded-none sm:h-36" iconClassName="size-12" />
        <span className={cn('tnum absolute bottom-2 left-2 rounded-full bg-white/95 px-2 py-0.5 text-xs font-bold shadow-card sm:hidden', SCORE_TEXT[scoreTone(score)])}>{formatScore(score)}</span>
        <span className="absolute top-3 left-3 inline-flex max-sm:hidden items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-accent shadow-card">
          <FileCheck2 className="size-3.5" /> {s.inspection.template.categoryName} report
        </span>
        <span className="absolute -bottom-6 right-3 rounded-full bg-white p-1.5 shadow-card max-sm:hidden">
          <Gauge share={(score ?? 0) / 10} colour={SCORE_COLOUR[scoreTone(score)]} className="w-[68px]">
            <span className={cn('tnum text-[13px] font-bold', SCORE_TEXT[scoreTone(score)])}>{formatScore(score)}</span>
          </Gauge>
        </span>
      </div>
      <div className="road h-2.5 max-sm:hidden" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
        <div className="text-[15px] leading-snug font-bold text-ink group-hover:text-accent sm:truncate">
          {s.booking.vehicle.make} {s.booking.vehicle.model}
        </div>
        <div className="mt-1.5 flex min-w-0 items-center gap-2">
          <NumberPlate value={s.booking.vehicle.registration} className="shrink-0" />
          <span className="tnum truncate text-xs text-subtle max-sm:hidden">{s.inspection.reportId}</span>
        </div>
        {verdict && (
          <Badge tone={VERDICT_META[verdict].tone} size="sm" className="mt-2 w-fit sm:mt-3" dot>
            {VERDICT_META[verdict].label}
          </Badge>
        )}
        <div className="mt-2 flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-xs text-muted sm:mt-3 sm:block sm:space-y-1 sm:border-t sm:border-line sm:pt-3 sm:text-[12.5px]">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <CalendarDays className="size-3.5 text-accent" /> {formatDate(s.inspection.approvedAt)}
          </div>
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <UserRound className="size-3.5 shrink-0 text-accent" /> <span className="truncate">{s.booking.customer.name}</span>
          </div>
        </div>
        <span className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent-soft text-[13px] font-semibold text-accent transition-colors group-hover:bg-accent group-hover:text-white max-sm:hidden">
          <FileText className="size-4" /> View &amp; download
        </span>
      </div>
    </motion.button>
  )
}

/** Finished reports as document cards, for both roles. */
export default function ReportsPage() {
  const navigate = useNavigate()
  const role = useAuthStore((s) => s.session?.role ?? 'inspector')
  const paths = rolePaths(role)
  const list = useScopedSummaries()
  const [q, setQ] = useState('')
  const [verdict, setVerdict] = useState<Verdict | 'all'>('all')

  const reports = useMemo(() => (list ?? []).filter((s) => s.inspection.status === 'approved').sort((a, b) => (b.inspection.approvedAt ?? '').localeCompare(a.inspection.approvedAt ?? '')), [list])
  const shown = useMemo(() => {
    const needle = q.toLowerCase().replace(/\s+/g, '')
    return reports.filter(
      (s) =>
        (verdict === 'all' || s.inspection.score?.verdict === verdict) &&
        (!needle || [s.booking.vehicle.registration, s.booking.vehicle.make, s.booking.vehicle.model, s.booking.customer.name, s.inspection.reportId].join('').toLowerCase().replace(/\s+/g, '').includes(needle)),
    )
  }, [reports, q, verdict])
  const photos = useCoverPhotos(useMemo(() => shown.slice(0, 48).map((s) => s.inspection.id), [shown]))
  const average = reports.length ? reports.reduce((a, s) => a + (s.inspection.score?.overall ?? 0), 0) / reports.length : null

  return (
    <div>
      <PageHeader title="Reports" subtitle="Finished inspection reports, ready to preview, download as PDF or share." />
      <div className="mb-4 grid grid-cols-3 gap-2 sm:mb-5 sm:gap-4">
        {[
          { icon: FileText, label: 'Reports', value: String(reports.length), tone: 'bg-violet-soft text-violet' },
          { icon: GaugeIcon, label: 'Average score', value: average === null ? '—' : average.toFixed(1), tone: 'bg-accent-soft text-accent' },
          { icon: ShieldCheck, label: 'Recommended', value: String(reports.filter((s) => s.inspection.score?.verdict === 'recommended').length), tone: 'bg-ok-soft text-ok' },
        ].map((k) => (
          <div key={k.label} className="card flex min-w-0 flex-col items-center gap-1.5 px-1 py-3 text-center max-sm:rounded-[10px_20px_10px_20px] max-sm:before:hidden sm:flex-row sm:gap-4 sm:p-4 sm:text-left">
            <span className={cn('grid size-9 place-items-center rounded-full sm:size-12', k.tone)}>
              <k.icon className="size-5" />
            </span>
            <span>
              <span className="tnum block text-lg leading-tight font-bold text-ink sm:text-2xl">{k.value}</span>
              <span className="block text-[11px] leading-tight text-muted sm:text-sm">{k.label}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <Tabs
          variant="pill"
          value={verdict}
          onChange={setVerdict}
          items={[
            { id: 'all' as const, label: 'All', count: reports.length },
            ...(Object.keys(VERDICT_META) as Verdict[]).map((v) => ({ id: v, label: VERDICT_META[v].short, count: reports.filter((s) => s.inspection.score?.verdict === v).length })),
          ]}
        />
        <div className="relative md:ml-auto md:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plate, customer, report ID" className="h-11 pl-10" aria-label="Search reports" />
        </div>
      </div>
      {!list ? (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl sm:h-80" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="card">
          <EmptyState icon={<SearchX className="size-6" />} title={reports.length ? 'No reports match' : 'No reports yet'} description={reports.length ? 'Try another search.' : 'Reports appear here once an inspection is finished.'} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((s, i) => (
            <ReportCard key={s.inspection.id} s={s} index={i} photo={photos?.get(s.inspection.id)} onOpen={() => navigate(paths.report(s))} />
          ))}
        </div>
      )}
    </div>
  )
}
