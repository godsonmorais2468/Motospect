import { AnimatePresence, motion } from 'framer-motion'
import { Check, TriangleAlert } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Misc'
import { ReportScreen } from '@/features/reports/ReportScreen'
import { useInspectionBundle } from '@/hooks/useData'
import { useAuthStore } from '@/store/authStore'

export default function InspectorReportPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const bundle = useInspectionBundle(id)
  const fresh = Boolean((useLocation().state as { fresh?: boolean } | null)?.fresh)

  if (bundle && bundle.inspection.inspectorId !== session?.inspectorId)
    return <EmptyState icon={<TriangleAlert className="size-6" />} title="Report not available" action={<Link to="/inspector/jobs"><Button>Back to home</Button></Link>} />

  return (
    <div className="mx-auto max-w-[900px] px-4 pt-4">
      <ReportScreen
        bundle={bundle}
        onBack={() => navigate('/inspector/reports')}
        backLabel="Back to reports"
        notice={
          <AnimatePresence>
            {fresh && (
              <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex items-center gap-3 rounded-xl bg-ok px-4 py-3 text-sm font-bold text-white">
                <motion.span initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.15 }} className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-ok">
                  <Check className="size-5" strokeWidth={3.5} />
                </motion.span>
                Report generated. Share it with the customer or download a copy.
              </motion.div>
            )}
          </AnimatePresence>
        }
      />
    </div>
  )
}
