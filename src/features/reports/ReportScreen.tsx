import { ArrowLeft, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, IconButton } from '@/components/ui/Button'
import { EmptyState, Skeleton } from '@/components/ui/Misc'
import { useSettings } from '@/hooks/useData'
import type { AppSettings, InspectionBundle } from '@/types'
import { ReportButtons, ReportPages } from './ReportViewer'
import { SAMPLE_NOTICE, SAMPLE_REPORT } from './sample/sampleReport'
import { useReportFile } from './useReportFile'

/** The finished report: exact page preview with download and share. Used by admin, inspector and the link page. */
export function ReportScreen({ bundle, onBack, notice, backLabel = 'Back' }: { bundle: InspectionBundle | null | undefined; onBack?: () => void; notice?: ReactNode; backLabel?: string }) {
  const settings: AppSettings = useSettings()
  const { report, error } = useReportFile(bundle, settings)

  if (bundle === undefined) return <Skeleton className="mx-auto h-[80vh] max-w-[820px] rounded-xl" />
  if (bundle === null)
    return <EmptyState icon={<TriangleAlert className="size-6" />} title="Report not found" action={onBack && <Button onClick={onBack}>{backLabel}</Button>} />

  const v = bundle.booking.vehicle
  const shareText = SAMPLE_REPORT
    ? `${settings.company.name} SAMPLE inspection report, for demonstration only`
    : `${settings.company.name} inspection report ${bundle.inspection.reportId} · ${v.make} ${v.model} (${v.registration})`
  const published = bundle.inspection.status === 'approved'

  return (
    <div className="pb-28 sm:pb-8">
      <div className="mx-auto mb-5 flex max-w-[820px] items-center gap-3">
        {onBack && (
          <IconButton label={backLabel} variant="secondary" onClick={onBack}>
            <ArrowLeft className="size-4" />
          </IconButton>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-lg font-extrabold tracking-tight text-ink">
            {v.make} {v.model}
          </div>
          <div className="truncate text-xs font-semibold text-subtle">
            {bundle.inspection.reportId} · {published ? 'Report ready' : 'Draft preview'}
            {report ? ` · ${report.doc.pages.length} pages · ${(report.file.size / 1024 / 1024).toFixed(1)} MB` : ''}
          </div>
        </div>
        <div className="hidden sm:block">
          <ReportButtons report={report} shareText={shareText} />
        </div>
      </div>
      {notice && <div className="mx-auto mb-4 max-w-[820px]">{notice}</div>}
      {SAMPLE_REPORT && <p className="mx-auto mb-4 max-w-[820px] rounded-2xl bg-warn-soft px-4 py-2.5 text-[13px] font-semibold text-warn">{SAMPLE_NOTICE}</p>}
      <ReportPages report={report} error={error} />
      <div className="safe-bottom fixed inset-x-0 bottom-[var(--dock-h,0px)] z-30 border-t border-line bg-card px-4 pt-3 after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-card sm:hidden">
        <ReportButtons report={report} shareText={shareText} size="lg" block />
      </div>
    </div>
  )
}
