import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, RotateCcw, SwitchCamera, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useBodyScrollLock } from '@/hooks/useUtils'
import { canUseLiveCamera, captureVideoFrame, stampDate, type CapturedImage, type PhotoStamp } from '@/services/imageService'
import { toast } from '@/store/appStore'

/** Viewfinder overlay showing the details that are burnt into the captured picture. */
function StampPreview({ stamp }: { stamp: PhotoStamp }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 border-t-2 border-[#2675F5] bg-black/70 px-4 py-2 text-[12px] leading-tight text-white">
      <div className="min-w-0">
        <div className="truncate font-extrabold">{stamp.appName}</div>
        <div className="truncate text-white/80">Inspector: {stamp.inspector}</div>
      </div>
      <div className="min-w-0 text-right">
        <div className="truncate font-extrabold">ID {stamp.inspectionId}</div>
        <div className="tnum truncate text-white/80">{stampDate(now)}</div>
      </div>
    </div>
  )
}

/** Live camera only: inspection evidence cannot be uploaded from files or the gallery. */
export function CameraModal({
  open,
  onClose,
  onCapture,
  title,
  stamp,
}: {
  open: boolean
  onClose: () => void
  onCapture: (img: CapturedImage) => Promise<void>
  title: string
  stamp: PhotoStamp | null
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [attempt, setAttempt] = useState(0)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useBodyScrollLock(open)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setReady(false)
  }, [])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setError(null)
    if (!canUseLiveCamera()) {
      setError('The camera needs a secure address. Open the app over https (or on this computer at localhost) and try again.')
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop())
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play().then(() => setReady(true))
        }
      })
      .catch((e: Error) =>
        setError(
          e.name === 'NotAllowedError'
            ? 'Camera access is blocked. Allow the camera for this site in the browser, then try again.'
            : 'No camera is available on this device. Inspection photos can only be captured, not uploaded.',
        ),
      )
    return () => {
      cancelled = true
      stop()
    }
  }, [open, facing, attempt, stop])

  const shoot = async () => {
    if (!videoRef.current || !ready || !stamp) return
    setBusy(true)
    setFlash(true)
    setTimeout(() => setFlash(false), 160)
    try {
      await onCapture(await captureVideoFrame(videoRef.current, stamp))
      onClose()
    } catch (e) {
      toast.error('Capture failed', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[130] flex flex-col bg-black text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
            <button onClick={onClose} className="grid size-11 place-items-center rounded-xl bg-white/10" aria-label="Close camera">
              <X className="size-5" />
            </button>
            <div className="min-w-0 px-3 text-center text-sm font-semibold">{title}</div>
            <button onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))} className="grid size-11 place-items-center rounded-xl bg-white/10" aria-label="Switch camera">
              <SwitchCamera className="size-5" />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <video ref={videoRef} playsInline muted className="size-full object-contain" />
            {!ready && !error && <Loader2 className="absolute size-8 animate-spin text-white/70" />}
            {error && (
              <div className="absolute flex max-w-sm flex-col items-center gap-4 px-6 text-center">
                <p className="text-sm text-white/85">{error}</p>
                <button onClick={() => setAttempt((a) => a + 1)} className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-black active:scale-[0.97]">
                  <RotateCcw className="size-4" /> Try again
                </button>
              </div>
            )}
            {ready && stamp && <StampPreview stamp={stamp} />}
            <AnimatePresence>{flash && <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0.8 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />}</AnimatePresence>
          </div>
          <div className="flex items-center justify-center px-4 pt-5 pb-[max(24px,env(safe-area-inset-bottom))]">
            <button
              onClick={shoot}
              disabled={!ready || busy || !stamp}
              aria-label="Take photo"
              className="grid size-[76px] place-items-center rounded-full border-4 border-white/90 transition-transform active:scale-90 disabled:opacity-40"
            >
              <span className="grid size-[60px] place-items-center rounded-full bg-white text-black">{busy && <Loader2 className="size-6 animate-spin" />}</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
