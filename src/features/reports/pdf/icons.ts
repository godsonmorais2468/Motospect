import type { LucideIcon } from 'lucide-react'
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { ReportImage } from './doc'

/** zlib stream, which is exactly what a PDF FlateDecode filter reads. */
async function deflate(data: Uint8Array) {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))

const cache = new Map<string, Promise<ReportImage>>()

/**
 * A Lucide icon as a transparent image for the report: one flat colour with a soft alpha edge,
 * drawn large (128 px for an icon printed at about 10–20 pt) so it stays sharp when printed.
 */
export function rasterIcon(name: string, Icon: LucideIcon, colour: string, px = 128): Promise<ReportImage> {
  const key = `${name}:${colour}:${px}`
  let job = cache.get(key)
  if (!job) {
    job = draw(Icon, colour, px)
    cache.set(key, job)
  }
  return job
}

async function draw(Icon: LucideIcon, colour: string, px: number): Promise<ReportImage> {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => root.render(createElement(Icon, { size: px, color: '#000000', strokeWidth: 1.9 })))
  const svg = host.innerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"(\s+xmlns="http:\/\/www\.w3\.org\/2000\/svg")+/, 'xmlns="http://www.w3.org/2000/svg"')
  root.unmount()

  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = px
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, px, px)
  const pixels = ctx.getImageData(0, 0, px, px).data

  const [r, g, b] = hex(colour)
  const rgb = new Uint8Array(px * px * 3)
  const alpha = new Uint8Array(px * px)
  for (let i = 0; i < px * px; i++) {
    rgb[i * 3] = r
    rgb[i * 3 + 1] = g
    rgb[i * 3 + 2] = b
    alpha[i] = pixels[i * 4 + 3]
  }
  // the preview needs the same picture in the requested colour
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = colour
  ctx.fillRect(0, 0, px, px)
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Icon encoding failed'))), 'image/png'))
  return { width: px, height: px, rgb: await deflate(rgb), alpha: await deflate(alpha), png }
}
