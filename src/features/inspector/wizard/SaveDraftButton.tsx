import { Save } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { toast } from '@/store/appStore'
import { useInspectionStore } from '@/store/inspectionStore'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Every answer is already saved as it is typed. This waits for the last of those writes,
 * records the progress and confirms, so the inspector can leave knowing nothing is lost.
 */
export function SaveDraftButton({ onSave }: { onSave: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    ;(document.activeElement as HTMLElement | null)?.blur()
    await sleep(650) // typed text is written after a short pause
    for (let i = 0; i < 40 && useInspectionStore.getState().pending > 0; i++) await sleep(100)
    try {
      await onSave()
      toast.success('Draft saved', 'Continue any time from Inspections.')
    } catch {
      /* the save helper already reported the error */
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant="secondary" size="sm" icon={<Save className="size-4" />} loading={busy} onClick={save}>
      Save draft
    </Button>
  )
}
