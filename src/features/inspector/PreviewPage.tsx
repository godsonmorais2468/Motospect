import { ChevronLeft, ChevronRight, CircleCheck, FileCheck2, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button, IconButton } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { EmptyState, Skeleton } from '@/components/ui/Misc'
import { useInspectionActions } from '@/features/inspections/useInspectionActions'
import { ReportPages } from '@/features/reports/ReportViewer'
import { SAMPLE_NOTICE, SAMPLE_REPORT } from '@/features/reports/sample/sampleReport'
import { useReportFile } from '@/features/reports/useReportFile'
import { useInspectionBundle, useSettings } from '@/hooks/useData'
import { useDebouncedCallback } from '@/hooks/useUtils'
import { validateInspection } from '@/services/validationService'
import { generateReport } from '@/services/workflowService'
import { confirmDialog, toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import { SaveIndicator } from './components'

/** Step between filling and publishing: see the real pages, fix what is missing, generate. */
export default function PreviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const settings = useSettings()
  const bundle = useInspectionBundle(id)
  const actions = useInspectionActions(bundle)
  const [summary, setSummary] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { report, error } = useReportFile(bundle, settings)
  const saved = bundle?.inspection.inspectorSummary

  useEffect(() => {
    if (saved !== undefined) setSummary((s) => s ?? saved)
  }, [saved])
  const saveSummary = useDebouncedCallback((v: string) => void actions.setInspection({ inspectorSummary: v }), 600)
  const validation = useMemo(() => (bundle ? validateInspection(bundle) : null), [bundle])

  if (bundle === undefined)
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-[70vh] rounded-xl" />
      </div>
    )
  if (bundle === null || bundle.inspection.inspectorId !== session?.inspectorId)
    return <EmptyState icon={<TriangleAlert className="size-6" />} title="Inspection not available" action={<Link to="/inspector/jobs"><Button>Back to home</Button></Link>} />
  const status = bundle.inspection.status
  if (status === 'approved' && !busy) return <Navigate to={`/inspector/jobs/${bundle.inspection.id}/report`} replace />

  const v = validation!
  const locked = status === 'submitted'
  const wizard = `/inspector/jobs/${bundle.inspection.id}/inspection`

  const generate = async () => {
    const ok = await confirmDialog({
      title: 'Generate the final report?',
      description: `${bundle.booking.vehicle.registration} is locked once the report is generated.`,
      confirmLabel: 'Generate report',
    })
    if (!ok) return
    setBusy(true)
    try {
      await generateReport(bundle, { name: session!.name, role: 'inspector' }, (summary ?? '').trim())
      navigate(`/inspector/jobs/${bundle.inspection.id}/report`, { replace: true, state: { fresh: true } })
    } catch (e) {
      toast.error('Report not generated', (e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh pb-32">
      <header className="sticky top-0 z-30 border-b border-line bg-card/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 lg:px-6">
          <IconButton label="Back to inspection" onClick={() => navigate(wizard)}>
            <ChevronLeft className="size-5" />
          </IconButton>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-extrabold text-ink">Preview report</div>
            <div className="truncate text-xs font-semibold text-subtle">
              {bundle.booking.vehicle.registration} · {bundle.inspection.reportId}
              {report ? ` · ${report.doc.pages.length} pages` : ''}
            </div>
          </div>
          {!locked && <SaveIndicator />}
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-5 px-4 pt-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:px-6">
        <aside className="space-y-4 lg:sticky lg:top-20">
          {v.issues.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-ok/40 bg-ok-soft p-4 text-sm font-bold text-ok">
              <CircleCheck className="size-5 shrink-0" /> Everything is filled. Ready to generate.
            </div>
          ) : (
            <section className="card overflow-hidden">
              <h2 className="flex items-center gap-2 border-b border-line bg-warn-soft px-4 py-3 text-sm font-extrabold text-warn">
                <TriangleAlert className="size-4" /> {v.issues.length} to complete
              </h2>
              <div className="scroll-thin max-h-[34vh] divide-y divide-line overflow-y-auto">
                {v.issues.map((i) => (
                  <Link key={i.id} to={`${wizard}?step=${i.stepId}${i.itemId ? `&item=${i.itemId}` : ''}`} className="flex items-center gap-3 px-4 py-2.5 text-[13px] hover:bg-elevated">
                    <span className="min-w-0 flex-1 text-ink">{i.message}</span>
                    <span className="inline-flex items-center font-bold text-accent-ink">
                      Fix <ChevronRight className="size-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section className="card p-4">
            <h2 className="mb-2 text-sm font-extrabold text-ink">Summary on the cover page</h2>
            <Textarea
              rows={5}
              disabled={locked}
              value={summary ?? ''}
              onChange={(e) => {
                setSummary(e.target.value)
                saveSummary(e.target.value)
              }}
              placeholder="e.g. Well kept vehicle with minor cosmetic wear. Rear tyres near replacement."
            />
          </section>
          <p className="px-1 text-xs text-subtle">The pages shown are exactly what will be in the PDF.{SAMPLE_REPORT ? '' : ' The DRAFT mark disappears when you generate.'}</p>
        </aside>

        <div className="min-w-0">
          {SAMPLE_REPORT && <p className="mb-4 rounded-2xl bg-warn-soft px-4 py-2.5 text-[13px] font-semibold text-warn">{SAMPLE_NOTICE}</p>}
          <ReportPages report={report} error={error} />
        </div>
      </div>

      {!locked && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 px-4 pt-3">
          <div className="mx-auto flex max-w-6xl gap-2">
            <Button size="xl" variant="secondary" onClick={() => navigate(wizard)}>
              Edit
            </Button>
            <Button size="xl" block disabled={!v.canSubmit} loading={busy} onClick={generate} icon={<FileCheck2 className="size-5" />}>
              {v.canSubmit ? 'Generate report' : `Complete ${v.issues.length} item${v.issues.length > 1 ? 's' : ''} first`}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
