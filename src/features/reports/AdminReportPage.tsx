import { TriangleAlert } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useInspectionBundle } from '@/hooks/useData'
import { ReportScreen } from './ReportScreen'

export default function AdminReportPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const bundle = useInspectionBundle(id)
  const draft = bundle && bundle.inspection.status !== 'approved'
  return (
    <ReportScreen
      bundle={bundle}
      onBack={() => navigate(-1)}
      backLabel="Back"
      notice={
        draft ? (
          <div className="flex items-center gap-3 rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn">
            <TriangleAlert className="size-4 shrink-0" />
            This inspection is not finished. The PDF is marked DRAFT until the inspector generates the report.
          </div>
        ) : null
      }
    />
  )
}
