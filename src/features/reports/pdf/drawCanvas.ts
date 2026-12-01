import { PAGE_H, PAGE_W, type Op } from './doc'

/** Paints one report page on a canvas, `scale` device pixels per point. */
export function drawPage(canvas: HTMLCanvasElement, ops: Op[], images: Map<string, ImageBitmap>, scale: number) {
  canvas.width = Math.round(PAGE_W * scale)
  canvas.height = Math.round(PAGE_H * scale)
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  const path = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
    else ctx.rect(x, y, w, h)
  }
  for (const op of ops) {
    if (op.k === 'rect') {
      path(op.x, op.y, op.w, op.h, op.r ?? 0)
      if (op.fill) {
        ctx.fillStyle = op.fill
        ctx.fill()
      }
      if (op.stroke) {
        ctx.strokeStyle = op.stroke
        ctx.lineWidth = op.lw ?? 0.7
        ctx.stroke()
      }
    } else if (op.k === 'line') {
      ctx.strokeStyle = op.color
      ctx.lineWidth = op.lw
      ctx.beginPath()
      ctx.moveTo(op.x1, op.y1)
      ctx.lineTo(op.x2, op.y2)
      ctx.stroke()
    } else if (op.k === 'circle') {
      ctx.fillStyle = op.fill
      ctx.beginPath()
      ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
      ctx.fill()
    } else if (op.k === 'arc') {
      ctx.save()
      ctx.strokeStyle = op.color
      ctx.lineWidth = op.lw
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(op.x, op.y, op.r, ((op.from - 90) * Math.PI) / 180, ((op.to - 90) * Math.PI) / 180)
      ctx.stroke()
      ctx.restore()
    } else if (op.k === 'image') {
      const img = images.get(op.img)
      if (img) ctx.drawImage(img, op.x, op.y, op.w, op.h)
    } else {
      ctx.save()
      ctx.font = `${op.bold ? 'bold ' : ''}${op.size}px Helvetica, Arial, 'Liberation Sans', sans-serif`
      ctx.fillStyle = op.color
      ctx.globalAlpha = op.opacity ?? 1
      ctx.textAlign = op.align
      ctx.textBaseline = 'alphabetic'
      ctx.translate(op.x, op.y)
      if (op.rotate) ctx.rotate((op.rotate * Math.PI) / 180)
      ctx.fillText(op.s, 0, 0, op.max ? op.max * 1.02 : undefined)
      ctx.restore()
    }
  }
}
