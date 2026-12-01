import { CalendarRange, CircleAlert, Clock3, Eye, FilePlus2, FileText, History, LayoutTemplate, Plus, Car } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Skeleton } from '@/components/ui/Misc'
import { HeroBanner, NextInspectionCard, Panel, PromoPanel, QuickActions, type QuickAction } from '@/components/workspace/DashboardBlocks'
import { InspectionTable } from '@/components/workspace/InspectionTable'
import { StatCards } from '@/components/workspace/StatCards'
import { appointmentKey, dailySeries, nextInspection, rolePaths, statusCounts, useCoverPhotos, useRecentActivity, useScopedSummaries } from '@/hooks/useWorkspace'
import { useAuthStore } from '@/store/authStore'
import type { InspectionSummary } from '@/types'

/** Home for both roles: counts, the next appointment and recent work, all from stored inspections. */
export default function DashboardPage() {
  const navigate = useNavigate()
  const role = useAuthStore((s) => s.session?.role ?? 'inspector')
  const admin = role === 'admin'
  const paths = rolePaths(role)
  const list = useScopedSummaries()
  const ids = useMemo(() => list?.map((s) => s.inspection.id), [list])
  const activity = useRecentActivity(ids)
  const counts = statusCounts(list)

  const next = useMemo(() => (list ? nextInspection(list) : undefined), [list])
  const recent = useMemo(
    () => [...(list ?? [])].sort((a, b) => (b.inspection.updatedAt ?? '').localeCompare(a.inspection.updatedAt ?? '') || appointmentKey(b).localeCompare(appointmentKey(a))).slice(0, 5),
    [list],
  )
  const photoIds = useMemo(() => [...recent.map((s) => s.inspection.id), ...(next ? [next.inspection.id] : [])], [recent, next])
  const photos = useCoverPhotos(photoIds)

  const open = (s: InspectionSummary) => navigate(paths.open(s))
  const filtered = (status: string) => `${paths.inspections}?status=${status}`

  const quick: QuickAction[] = [
    admin
      ? { label: 'New Booking', hint: 'Book and assign an inspection', icon: Plus, to: paths.newInspection, tone: 'blue' }
      : { label: 'New Inspection', hint: 'Pick a template and start', icon: Plus, to: paths.newInspection, tone: 'blue' },
    { label: 'Generate Report', hint: admin ? 'Download or share reports' : 'Finish and download reports', icon: FileText, to: paths.reports, tone: 'purple' },
    { label: 'View Schedule', hint: 'Upcoming appointments', icon: CalendarRange, to: `${paths.inspections}?status=assigned`, tone: 'green' },
    { label: 'Manage Templates', hint: admin ? 'Sections and checkpoints' : 'Inspection templates', icon: LayoutTemplate, to: paths.templates, tone: 'orange' },
  ]

  if (!list)
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-[300px] rounded-[18px]" />
          <Skeleton className="h-[300px] rounded-[18px]" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[104px] rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    )

  return (
    <div className="space-y-3 sm:space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <HeroBanner to={paths.newInspection} cta={admin ? 'Book New Inspection' : 'Start New Inspection'} />
        <NextInspectionCard job={next} photo={next ? photos?.get(next.inspection.id) : undefined} viewAll={`${paths.inspections}?status=assigned`} onOpen={open} />
      </div>

      <StatCards
        items={[
          { id: 'assigned', label: 'Assigned', value: counts.assigned, tone: 'blue', icon: Car, trend: dailySeries(activity, 'assigned'), onClick: () => navigate(filtered('assigned')) },
          { id: 'in_progress', label: 'In Progress', value: counts.in_progress, tone: 'green', icon: Clock3, trend: dailySeries(activity, 'in_progress'), onClick: () => navigate(filtered('in_progress')) },
          {
            id: 'sent_back',
            label: 'Sent Back',
            value: counts.sent_back,
            tone: 'orange',
            icon: CircleAlert,
            hint: admin && counts.submitted ? `${counts.submitted} awaiting review` : undefined,
            trend: dailySeries(activity, 'sent_back'),
            onClick: () => navigate(filtered('sent_back')),
          },
          { id: 'reports', label: 'Reports', value: counts.approved, tone: 'purple', icon: FileText, trend: dailySeries(activity, 'approved'), onClick: () => navigate(paths.reports) },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 sm:gap-5 lg:grid-cols-2 2xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_minmax(0,0.85fr)]">
        <Panel icon={History} title="Recent Inspections" action={{ label: 'View All', to: paths.inspections }} className="lg:col-span-2 2xl:col-span-1" bodyClassName="px-3 pb-3 sm:px-3">
          {recent.length ? (
            <InspectionTable
              rows={recent}
              photos={photos}
              onOpen={open}
              audience={role}
              dense
              actions={(s) => [
                { label: 'Open', icon: <Eye className="size-4" />, onSelect: () => open(s) },
                ...(s.inspection.status === 'approved' ? [{ label: 'Report & download', icon: <FileText className="size-4" />, onSelect: () => navigate(paths.report(s)) }] : []),
              ]}
            />
          ) : (
            <p className="px-3 py-10 text-center text-sm text-subtle">No inspections yet.</p>
          )}
        </Panel>
        <QuickActions actions={quick} />
        <PromoPanel to={admin ? paths.templates : paths.newInspection} />
      </div>
      {admin && counts.submitted > 0 && (
        <button
          onClick={() => navigate(filtered('submitted'))}
          className="flex w-full items-center gap-3 rounded-2xl bg-warn-soft px-5 py-3.5 text-left text-sm text-warn transition-colors hover:bg-[#ffe6d6]"
        >
          <FilePlus2 className="size-5 shrink-0" />
          <span className="flex-1">
            <span className="font-semibold">{counts.submitted} inspection{counts.submitted > 1 ? 's' : ''} awaiting your review.</span> Open them to approve or send back.
          </span>
        </button>
      )}
    </div>
  )
}
