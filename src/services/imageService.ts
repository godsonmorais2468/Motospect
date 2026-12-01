import { REPORT_COLOURS } from '@/data/defaultSettings'

export interface CapturedImage {
  blob: Blob
  width: number
  height: number
}

/** What is burnt into every inspection photograph. */
export interface PhotoStamp {
  appName: string
  inspector: string
  inspectionId: string
  registration: string
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      // 'from-image' applies EXIF orientation so portrait phone shots stay upright.
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      /* fall through to <img> decoding */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Small data-URL for logos and avatars stored inside settings / inspector records. */
export async function imageToDataUrl(file: Blob, maxDim = 320): Promise<string> {
  const source = await decode(file)
  const sw = 'naturalWidth' in source ? source.naturalWidth : source.width
  const sh = 'naturalHeight' in source ? source.naturalHeight : source.height
  const scale = Math.min(1, maxDim / Math.max(sw, sh))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(sw * scale)
  canvas.height = Math.round(sh * scale)
  canvas.getContext('2d')!.drawImage(source as CanvasImageSource, 0, 0, canvas.width, canvas.height)
  if ('close' in source) source.close()
  return canvas.toDataURL(file.type === 'image/png' || file.type === 'image/svg+xml' ? 'image/png' : 'image/jpeg', 0.85)
}

export function canUseLiveCamera() {
  return Boolean(window.isSecureContext && navigator.mediaDevices?.getUserMedia)
}

export const stampDate = (d: Date) =>
  `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`

const FONT = "'Plus Jakarta Sans Variable', system-ui, sans-serif"

/** Draws the watermark and the information band into the pixels, so they cannot be separated from the photo. */
export function drawStamp(ctx: CanvasRenderingContext2D, width: number, height: number, stamp: PhotoStamp, at: Date) {
  const unit = Math.max(11, Math.min(width, height * 1.4) / 40)
  const pad = unit

  // diagonal watermark across the middle
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate(-Math.atan2(height, width))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 ${Math.round(width / 11)}px ${FONT}`
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.strokeStyle = 'rgba(0,0,0,0.1)'
  ctx.lineWidth = 1
  const mark = `${stamp.appName} • ${stamp.inspectionId}`
  const span = Math.hypot(width, height) * 0.7
  ctx.fillText(mark, 0, 0, span)
  ctx.strokeText(mark, 0, 0, span)
  ctx.restore()

  // information band
  const band = unit * 3.9
  ctx.save()
  ctx.fillStyle = 'rgba(12,13,15,0.74)'
  ctx.fillRect(0, height - band, width, band)
  ctx.fillStyle = REPORT_COLOURS.accent
  ctx.fillRect(0, height - band, width, Math.max(2, unit * 0.18))
  const half = width / 2 - pad * 1.5
  const line1 = height - band + unit * 1.7
  const line2 = height - unit * 0.85
  const text = (value: string, x: number, y: number, weight: number, size: number, colour: string) => {
    ctx.font = `${weight} ${Math.round(unit * size)}px ${FONT}`
    ctx.fillStyle = colour
    ctx.fillText(value, x, y, half)
  }
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  text(stamp.appName, pad, line1, 800, 1.15, '#fff')
  text(`Inspector: ${stamp.inspector}`, pad, line2, 600, 0.92, 'rgba(255,255,255,0.86)')
  ctx.textAlign = 'right'
  text(`ID ${stamp.inspectionId} · ${stamp.registration}`, width - pad, line1, 800, 1.05, '#fff')
  text(stampDate(at), width - pad, line2, 600, 0.92, 'rgba(255,255,255,0.86)')
  ctx.restore()
}

/** Grabs a frame from the live camera, stamps it and returns it as a JPEG. */
export async function captureVideoFrame(video: HTMLVideoElement, stamp: PhotoStamp, maxDim = 1600, quality = 0.8): Promise<CapturedImage> {
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight))
  const width = Math.round(video.videoWidth * scale)
  const height = Math.round(video.videoHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Canvas is not supported on this device')
  ctx.drawImage(video, 0, 0, width, height)
  drawStamp(ctx, width, height, stamp, new Date())
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Capture failed'))), 'image/jpeg', quality))
  return { blob, width, height }
}
