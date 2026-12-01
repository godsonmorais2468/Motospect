import { AnimatePresence, motion } from 'framer-motion'
import { Camera, Check, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ProgressBar } from '@/components/ui/Progress'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { templateOf } from '@/services/templateService'
import type { InspectionBundle, Photograph, PhotoSlot } from '@/types'
import { cn } from '@/utils/format'
import { usePhotoCapture } from './usePhotoCapture'
import { Lightbox, PhotoView } from './PhotoView'

function SlotCard({ slot, photo, bundle, actions, onView, readOnly }: { slot: PhotoSlot; photo?: Photograph; bundle: InspectionBundle; actions: InspectionActions; onView: () => void; readOnly?: boolean }) {
  const replacing = photo?.id
  const { openCamera, modal } = usePhotoCapture({ inspectionId: bundle.inspection.id, kind: 'mandatory', slotId: slot.id, caption: slot.label }, async () => {
    if (replacing) await actions.removePhoto(replacing)
  })
  return (
    <motion.div layout className={cn('overflow-hidden rounded-2xl border bg-card', photo ? 'border-ok/40' : 'border-line')}>
      <button type="button" onClick={photo ? onView : readOnly ? undefined : openCamera} className="relative block aspect-[4/3] w-full">
        {photo ? (
          <PhotoView photo={photo} className="size-full" />
        ) : (
          <div className="grid size-full place-items-center bg-[repeating-linear-gradient(135deg,var(--c-elevated)_0_10px,var(--c-surface)_10px_20px)]">
            <div className="flex flex-col items-center gap-1.5 text-subtle"><Camera className="size-6" /></div>
          </div>
        )}
        <AnimatePresence>
          {photo && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }} className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-ok text-white shadow-lg">
              <Check className="size-4" strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <div className="p-3">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <span className="truncate">{slot.label}</span>
          {!slot.required && <span className="shrink-0 rounded-full bg-elevated px-1.5 py-px text-[10px] font-semibold text-subtle">Optional</span>}
        </div>
        <div className="mt-0.5 line-clamp-2 min-h-8 text-xs leading-snug text-muted">{slot.hint}</div>
        {!readOnly && (
          <button
            type="button"
            onClick={openCamera}
            className={cn('mt-2.5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-[13px] font-bold active:scale-95', photo ? 'border border-line-strong text-ink' : 'bg-accent text-white')}
          >
            {photo ? <RotateCcw className="size-3.5" /> : <Camera className="size-3.5" />}
            {photo ? 'Retake' : 'Capture'}
          </button>
        )}
      </div>
      {modal}
    </motion.div>
  )
}

export function MandatoryPhotos({ bundle, actions, readOnly }: { bundle: InspectionBundle; actions: InspectionActions; readOnly?: boolean }) {
  const [viewing, setViewing] = useState<number | null>(null)
  const bySlot = useMemo(() => {
    const m = new Map<string, Photograph>()
    for (const p of bundle.photos) if (p.kind === 'mandatory' && p.slotId) m.set(p.slotId, p)
    return m
  }, [bundle.photos])
  const PHOTO_SLOTS = templateOf(bundle.inspection).photoSlots
  const required = PHOTO_SLOTS.filter((s) => s.required)
  const captured = PHOTO_SLOTS.filter((s) => bySlot.has(s.id))
  const requiredDone = required.filter((s) => bySlot.has(s.id)).length
  const groups = [...new Set(PHOTO_SLOTS.map((s) => s.group))]
  const capturedPhotos = captured.map((s) => bySlot.get(s.id)!)

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-ink">Required photographs</span>
          <span className="tnum font-bold text-ink">
            {requiredDone}
            <span className="text-subtle">/{required.length}</span>
          </span>
        </div>
        <ProgressBar value={required.length ? (requiredDone / required.length) * 100 : 100} tone={requiredDone === required.length ? 'ok' : 'accent'} className="mt-2.5" height="h-2" />
        <p className="mt-2 text-xs text-muted">Photos are taken with the camera, stamped with inspection ID, date and your name, and saved instantly.</p>
      </div>
      {groups.map((g) => (
        <section key={g}>
          <h3 className="eyebrow mb-2.5 px-1">{g}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {PHOTO_SLOTS.filter((s) => s.group === g).map((slot) => (
              <SlotCard key={slot.id} slot={slot} photo={bySlot.get(slot.id)} bundle={bundle} actions={actions} readOnly={readOnly} onView={() => setViewing(capturedPhotos.findIndex((p) => p.slotId === slot.id))} />
            ))}
          </div>
        </section>
      ))}
      <Lightbox photos={capturedPhotos} index={viewing} onClose={() => setViewing(null)} onIndex={setViewing} />
    </div>
  )
}
