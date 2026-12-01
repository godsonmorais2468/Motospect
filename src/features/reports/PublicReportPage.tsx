import { FileClock } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { Brand } from '@/components/ui/Brand'
import { EmptyState } from '@/components/ui/Misc'
import { useInspectionBundle } from '@/hooks/useData'
import { ReportScreen } from './ReportScreen'

export default function PublicReportPage() {
  const { id } = useParams()
  const bundle = useInspectionBundle(id)
  const unavailable = bundle === null || (bundle && bundle.inspection.status !== 'approved')

  return (
    <div className="theme-light min-h-dvh" data-theme-root="theme-light">
      <div className="mx-auto max-w-[900px] px-3 py-5 sm:px-6 sm:py-8">
        <Brand className="mx-auto mb-5 max-w-[820px]" />
        {unavailable ? (
          <div className="card">
            <EmptyState icon={<FileClock className="size-6" />} title="Report not available" description="It has not been generated yet, or it was created on a different device. Reports are stored in the browser that made them." />
          </div>
        ) : (
          <ReportScreen bundle={bundle} />
        )}
      </div>
    </div>
  )
}
