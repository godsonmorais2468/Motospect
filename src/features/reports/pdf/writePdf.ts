import { PAGE_H, PAGE_W, WIN_ANSI, textWidth, type Op, type ReportDoc } from './doc'

/**
 * A small PDF 1.4 writer: vector shapes, the built-in Helvetica fonts (selectable text) and
 * JPEG photographs embedded as they are. No library needed.
 */

const f = (n: number) => (Math.round(n * 100) / 100).toString()

const rgb = (hex: string) => [1, 3, 5].map((i) => f(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ')

function pdfString(value: string) {
  let out = ''
  for (const ch of value) {
    const code = WIN_ANSI[ch] ?? ch.charCodeAt(0)
    if (ch === '(' || ch === ')' || ch === '\\') out += `\\${ch}`
    else if (code >= 32 && code <= 126) out += ch
    else out += `\\${(code <= 255 ? code : 63).toString(8).padStart(3, '0')}`
  }
  return `(${out})`
}

/** Rounded rectangle path; y is already in PDF coordinates (bottom left). */
function roundRect(x: number, y: number, w: number, h: number, r: number) {
  if (!r) return `${f(x)} ${f(y)} ${f(w)} ${f(h)} re`
  const k = r * 0.5523
  const X = x + w
  const Y = y + h
  return [
    `${f(x + r)} ${f(y)} m`,
    `${f(X - r)} ${f(y)} l ${f(X - r + k)} ${f(y)} ${f(X)} ${f(y + r - k)} ${f(X)} ${f(y + r)} c`,
    `${f(X)} ${f(Y - r)} l ${f(X)} ${f(Y - r + k)} ${f(X - r + k)} ${f(Y)} ${f(X - r)} ${f(Y)} c`,
    `${f(x + r)} ${f(Y)} l ${f(x + r - k)} ${f(Y)} ${f(x)} ${f(Y - r + k)} ${f(x)} ${f(Y - r)} c`,
    `${f(x)} ${f(y + r)} l ${f(x)} ${f(y + r - k)} ${f(x + r - k)} ${f(y)} ${f(x + r)} ${f(y)} c h`,
  ].join(' ')
}

function content(ops: Op[], imageName: (key: string) => string, alpha: (a: number) => string) {
  const out: string[] = []
  const Y = (y: number) => PAGE_H - y
  for (const op of ops) {
    if (op.k === 'rect') {
      const path = roundRect(op.x, Y(op.y + op.h), op.w, op.h, Math.min(op.r ?? 0, op.w / 2, op.h / 2))
      if (op.fill) out.push(`${rgb(op.fill)} rg ${path} f`)
      if (op.stroke) out.push(`${rgb(op.stroke)} RG ${f(op.lw ?? 0.7)} w ${path} S`)
    } else if (op.k === 'line') {
      out.push(`${rgb(op.color)} RG ${f(op.lw)} w ${f(op.x1)} ${f(Y(op.y1))} m ${f(op.x2)} ${f(Y(op.y2))} l S`)
    } else if (op.k === 'circle') {
      out.push(`${rgb(op.fill)} rg ${roundRect(op.x - op.r, Y(op.y + op.r), op.r * 2, op.r * 2, op.r)} f`)
    } else if (op.k === 'arc') {
      // angles run clockwise from twelve o'clock; drawn as short straight segments
      const steps = Math.max(2, Math.ceil((op.to - op.from) / 3))
      const points = Array.from({ length: steps + 1 }, (_, i) => {
        const a = ((op.from + ((op.to - op.from) * i) / steps) * Math.PI) / 180
        return `${f(op.x + op.r * Math.sin(a))} ${f(Y(op.y - op.r * Math.cos(a)))} ${i ? 'l' : 'm'}`
      })
      out.push(`q 1 J 1 j ${rgb(op.color)} RG ${f(op.lw)} w ${points.join(' ')} S Q`)
    } else if (op.k === 'image') {
      out.push(`q ${f(op.w)} 0 0 ${f(op.h)} ${f(op.x)} ${f(Y(op.y + op.h))} cm /${imageName(op.img)} Do Q`)
    } else {
      const width = textWidth(op.s, op.size, op.bold)
      const shift = op.align === 'right' ? width : op.align === 'center' ? width / 2 : 0
      const a = (-(op.rotate ?? 0) * Math.PI) / 180
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      const x = op.x - shift * cos
      const y = Y(op.y) - shift * sin
      out.push(
        `q ${op.opacity !== undefined ? `/${alpha(op.opacity)} gs ` : ''}${rgb(op.color)} rg BT /${op.bold ? 'F2' : 'F1'} ${f(op.size)} Tf ${f(cos)} ${f(sin)} ${f(-sin)} ${f(cos)} ${f(x)} ${f(y)} Tm ${pdfString(op.s)} Tj ET Q`,
      )
    }
  }
  return out.join('\n')
}

export function writePdf(doc: ReportDoc): Blob {
  const encoder = new TextEncoder() // every string written here is plain ASCII
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data
    chunks.push(bytes)
    length += bytes.length
  }
  let next = 1
  const reserve = () => next++
  const object = (id: number, dict: string, stream?: Uint8Array) => {
    offsets[id] = length
    push(`${id} 0 obj\n${dict}\n`)
    if (stream) {
      push('stream\n')
      push(stream)
      push('\nendstream\n')
    }
    push('endobj\n')
  }

  const catalog = reserve()
  const pagesId = reserve()
  const regular = reserve()
  const bold = reserve()
  const info = reserve()

  push('%PDF-1.4\n')
  push(new Uint8Array([37, 226, 227, 207, 211, 10])) // marks the file as binary

  const names = new Map<string, { name: string; id: number }>()
  for (const [key, image] of doc.images) {
    const id = reserve()
    names.set(key, { name: `Im${names.size + 1}`, id })
    if (image.jpeg) {
      object(id, `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.jpeg.length} >>`, image.jpeg)
      continue
    }
    // transparent icon: colour plane plus a soft mask
    const mask = reserve()
    object(mask, `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${image.alpha!.length} >>`, image.alpha!)
    object(id, `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask ${mask} 0 R /Length ${image.rgb!.length} >>`, image.rgb!)
  }

  const states = new Map<number, { name: string; id: number }>()
  const alpha = (a: number) => {
    let s = states.get(a)
    if (!s) states.set(a, (s = { name: `G${states.size + 1}`, id: reserve() }))
    return s.name
  }

  const pageIds: number[] = []
  const streams = doc.pages.map((ops) => encoder.encode(content(ops, (k) => names.get(k)!.name, alpha)))
  for (const s of states) object(s[1].id, `<< /Type /ExtGState /ca ${f(s[0])} /CA ${f(s[0])} >>`)

  const resources = `<< /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> /XObject << ${[...names.values()].map((n) => `/${n.name} ${n.id} 0 R`).join(' ')} >> /ExtGState << ${[...states.values()].map((s) => `/${s.name} ${s.id} 0 R`).join(' ')} >> >>`
  for (const stream of streams) {
    const page = reserve()
    const body = reserve()
    pageIds.push(page)
    object(page, `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources ${resources} /Contents ${body} 0 R >>`)
    object(body, `<< /Length ${stream.length} >>`, stream)
  }

  object(catalog, `<< /Type /Catalog /Pages ${pagesId} 0 R >>`)
  object(pagesId, `<< /Type /Pages /Kids [${pageIds.map((p) => `${p} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)
  object(regular, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  object(bold, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  object(info, `<< /Title ${pdfString(doc.title)} /Producer (Vehicle inspection report) >>`)

  const xref = length
  push(`xref\n0 ${next}\n0000000000 65535 f \n`)
  for (let id = 1; id < next; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  push(`trailer\n<< /Size ${next} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}
