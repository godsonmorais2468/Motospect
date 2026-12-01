import { Camera } from 'lucide-react'
import type { Photograph } from '@/types'
import { cn } from '@/utils/format'
import { usePhotoCapture, type PhotoTarget } from './usePhotoCapture'

export function PhotoCaptureButtons({ target, onAdded, size = 'md', className }: { target: PhotoTarget; onAdded: (p: Photograph) => void | Promise<void>; size?: 'md' | 'lg'; className?: string }) {
  const { openCamera, modal } = usePhotoCapture(target, onAdded)
  return (
    <div className={cn('flex gap-2', className)}>
      <button
        type="button"
        onClick={openCamera}
        className={cn('inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-white transition active:scale-[0.97]', size === 'lg' ? 'h-12 text-sm' : 'h-11 text-[13px]')}
      >
        <Camera className="size-4" />
        Capture photo
      </button>
      {modal}
    </div>
  )
}
