import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePhotoUrl } from '@/hooks/useData'
import { useBodyScrollLock } from '@/hooks/useUtils'
import type { Photograph } from '@/types'
import { cn } from '@/utils/format'

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** Placeholder art for seeded demo photographs (no binary image stored). */
export function DemoPhotoArt({ caption, compact }: { caption: string; compact?: boolean }) {
  const h = hash(caption)
  const hue = [214, 196, 222, 205, 188][h % 5]
  return (
    <div
      className="relative flex size-full flex-col items-center justify-center overflow-hidden text-center"
      style={{ background: `linear-gradient(145deg, hsl(${hue} 32% 22%), hsl(${hue + 12} 38% 12%))` }}
    >
      <svg viewBox="0 0 200 120" className="absolute inset-0 size-full opacity-[0.18]" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <path d="M18 92 L18 76 Q20 66 32 62 L58 57 Q74 40 104 34 L150 31 Q170 31 186 44 L190 60 L190 92 Z" fill="none" stroke="#fff" strokeWidth="1.4" />
        <circle cx="58" cy="92" r="14" fill="none" stroke="#fff" strokeWidth="1.4" />
        <circle cx="156" cy="92" r="14" fill="none" stroke="#fff" strokeWidth="1.4" />
        <line x1="0" y1="106" x2="200" y2="106" stroke="#fff" strokeWidth=".8" />
      </svg>
      {!compact && <div className="relative px-2 text-[11px] leading-tight font-semibold text-white/85">{caption}</div>}
      <div className={cn('relative mt-1 rounded-full bg-black/30 font-semibold tracking-wide text-white/70 uppercase', compact ? 'px-1.5 py-px text-[8px]' : 'px-2 py-0.5 text-[9px]')}>Demo image</div>
    </div>
  )
}

export function PhotoView({ photo, className, compact, fit = 'cover' }: { photo: Photograph | undefined | null; className?: string; compact?: boolean; fit?: 'cover' | 'contain' }) {
  const url = usePhotoUrl(photo ?? null)
  return (
    <div className={cn('relative overflow-hidden bg-elevated', className)}>
      {!photo ? (
        <div className="grid size-full place-items-center text-subtle">
          <ImageOff className="size-5" />
        </div>
      ) : url ? (
        <motion.img
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
          src={url}
          alt={photo.caption}
          className={cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain')}
          draggable={false}
        />
      ) : photo.demo ? (
        <DemoPhotoArt caption={photo.caption} compact={compact} />
      ) : (
        <div className="skeleton size-full rounded-none" />
      )}
    </div>
  )
}

export function Lightbox({ photos, index, onClose, onIndex }: { photos: Photograph[]; index: number | null; onClose: () => void; onIndex: (i: number) => void }) {
  const open = index !== null
  useBodyScrollLock(open)
  const [dir, setDir] = useState(0)
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight' && index! < photos.length - 1) {
        setDir(1)
        onIndex(index! + 1)
      }
      if (e.key === 'ArrowLeft' && index! > 0) {
        setDir(-1)
        onIndex(index! - 1)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, index, photos.length, onClose, onIndex])
  const photo = open ? photos[index!] : null
  return createPortal(
    <AnimatePresence>
      {open && photo && (
        <motion.div className="fixed inset-0 z-[120] flex flex-col bg-[#05070d]/95 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{photo.caption}</div>
              <div className="text-xs text-white/50">
                {index! + 1} of {photos.length}
              </div>
            </div>
            <button onClick={onClose} className="grid size-10 place-items-center rounded-xl bg-white/10 hover:bg-white/15" aria-label="Close">
              <X className="size-5" />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-6 sm:px-16">
            <AnimatePresence initial={false} custom={dir} mode="popLayout">
              <motion.div
                key={photo.id}
                custom={dir}
                initial={{ opacity: 0, x: dir * 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -60 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                className="aspect-[4/3] max-h-full w-full max-w-4xl overflow-hidden rounded-2xl"
              >
                <PhotoView photo={photo} className="size-full" fit="contain" />
              </motion.div>
            </AnimatePresence>
            {index! > 0 && (
              <button
                onClick={() => {
                  setDir(-1)
                  onIndex(index! - 1)
                }}
                className="absolute left-3 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                aria-label="Previous"
              >
                <ChevronLeft className="size-5" />
              </button>
            )}
            {index! < photos.length - 1 && (
              <button
                onClick={() => {
                  setDir(1)
                  onIndex(index! + 1)
                }}
                className="absolute right-3 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                aria-label="Next"
              >
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function PhotoStrip({ photos, size = 64, onRemove, className }: { photos: Photograph[]; size?: number; onRemove?: (p: Photograph) => void; className?: string }) {
  const [index, setIndex] = useState<number | null>(null)
  if (!photos.length) return null
  return (
    <>
      <div className={cn('flex flex-wrap gap-2', className)}>
        <AnimatePresence initial={false}>
          {photos.map((p, i) => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2 }}
              className="group relative"
              style={{ width: size, height: size }}
            >
              <button onClick={() => setIndex(i)} className="block size-full overflow-hidden rounded-xl border border-line" aria-label={`Open ${p.caption}`}>
                <PhotoView photo={p} className="size-full" compact />
              </button>
              {onRemove && (
                <button
                  onClick={() => onRemove(p)}
                  className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full border-2 border-surface bg-danger text-white shadow"
                  aria-label="Remove photo"
                >
                  <X className="size-3" />
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Lightbox photos={photos} index={index} onClose={() => setIndex(null)} onIndex={setIndex} />
    </>
  )
}
