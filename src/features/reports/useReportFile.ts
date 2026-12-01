import { useEffect, useState } from 'react'
import { toast } from '@/store/appStore'
import type { AppSettings, InspectionBundle } from '@/types'
import { buildReport } from './pdf/buildReport'
import type { ReportDoc } from './pdf/doc'
import { writePdf } from './pdf/writePdf'
import { SAMPLE_REPORT, sampleReport } from './sample/sampleReport'

export interface BuiltReport {
  doc: ReportDoc
  file: File
}

async function build(bundle: InspectionBundle, settings: AppSettings): Promise<BuiltReport> {
  const sample = SAMPLE_REPORT ? await sampleReport(settings) : null
  const source = sample?.bundle ?? bundle
  const doc = await buildReport(source, settings, { sample: SAMPLE_REPORT, chapterPhotos: sample?.chapterPhotos })
  const reg = source.booking.vehicle.registration.replace(/\s+/g, '')
  const name = SAMPLE_REPORT ? `${source.inspection.reportId}_SAMPLE_inspection-report.pdf` : `${source.inspection.reportId}_${reg}_inspection-report.pdf`
  return { doc, file: new File([writePdf(doc)], name, { type: 'application/pdf' }) }
}

/**
 * Builds the report as soon as the page opens. The file is ready before any button is pressed,
 * which phones require for the share sheet (it must open directly from the tap).
 */
export function useReportFile(bundle: InspectionBundle | null | undefined, settings: AppSettings) {
  const [report, setReport] = useState<BuiltReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  // The bundle object changes on every database read; rebuild only when the content did.
  const signature = bundle
    ? [bundle.inspection.id, bundle.inspection.updatedAt, bundle.inspection.status, bundle.photos.length, bundle.damage.length, bundle.tyres.length, bundle.report?.version, settings.updatedAt].join('|')
    : ''

  useEffect(() => {
    if (!bundle) return
    let alive = true
    setError(null)
    build(bundle, settings)
      .then((built) => alive && setReport(built))
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  return { report, error }
}

export function downloadReport(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** Opens the phone or desktop share sheet with the PDF itself; downloads it where that is not possible. */
export async function shareReport(file: File, text: string) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name, text })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  downloadReport(file)
  toast.info('PDF downloaded', 'This browser cannot share files directly. Attach the PDF in WhatsApp or email.')
}
