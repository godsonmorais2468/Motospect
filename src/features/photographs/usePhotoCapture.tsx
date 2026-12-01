import { useState } from 'react'
import { db } from '@/database/db'
import { photoRepo, settingsRepo } from '@/database/repositories'
import type { CapturedImage, PhotoStamp } from '@/services/imageService'
import { toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import { trackSave } from '@/store/inspectionStore'
import type { Photograph, PhotoKind } from '@/types'
import { CameraModal } from './CameraModal'

export interface PhotoTarget {
  inspectionId: string
  kind: PhotoKind
  slotId?: string
  refId?: string
  caption: string
}

async function stampFor(inspectionId: string, inspector: string): Promise<PhotoStamp> {
  const [settings, inspection] = await Promise.all([settingsRepo.get(), db.inspections.get(inspectionId)])
  if (!inspection) throw new Error('This inspection no longer exists')
  const booking = await db.bookings.get(inspection.bookingId)
  return { appName: settings.company.name, inspector, inspectionId: inspection.reportId, registration: booking?.vehicle.registration ?? '' }
}

/** Camera capture. Photos are stamped and stored in IndexedDB; they cannot come from files. */
export function usePhotoCapture(target: PhotoTarget, onAdded: (p: Photograph) => void | Promise<void>) {
  const session = useAuthStore((s) => s.session)
  const [stamp, setStamp] = useState<PhotoStamp | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)

  const store = async (img: CapturedImage) => {
    const photo = await trackSave(() => photoRepo.add({ ...target, blob: img.blob, width: img.width, height: img.height }))
    await onAdded(photo)
  }

  const openCamera = () => {
    setCameraOpen(true)
    stampFor(target.inspectionId, session?.name ?? 'Inspector')
      .then(setStamp)
      .catch((e: Error) => toast.error('Camera unavailable', e.message))
  }

  const modal = <CameraModal open={cameraOpen} onClose={() => setCameraOpen(false)} onCapture={store} title={target.caption} stamp={stamp} />
  return { openCamera, modal }
}
