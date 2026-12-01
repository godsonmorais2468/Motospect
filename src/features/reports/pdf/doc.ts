/**
 * A report is a list of pages, each a list of drawing operations in points with the origin at
 * the top left. The same list is painted on screen (preview) and written into the PDF, so
 * what the inspector previews is exactly what is downloaded.
 */

export const PAGE_W = 595.28
export const PAGE_H = 841.89

export type Align = 'left' | 'center' | 'right'

export type Op =
  | { k: 'rect'; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; lw?: number; r?: number }
  | { k: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; lw: number }
  | { k: 'arc'; x: number; y: number; r: number; from: number; to: number; color: string; lw: number }
  | { k: 'circle'; x: number; y: number; r: number; fill: string }
  | { k: 'text'; x: number; y: number; s: string; size: number; bold: boolean; color: string; align: Align; rotate?: number; opacity?: number; max?: number }
  | { k: 'image'; x: number; y: number; w: number; h: number; img: string }

export interface ReportImage {
  /** photographs, embedded as they are */
  jpeg?: Uint8Array
  /** icons: zlib-compressed colour and alpha planes, plus a PNG of the same for the preview */
  rgb?: Uint8Array
  alpha?: Uint8Array
  png?: Blob
  width: number
  height: number
}

export interface ReportDoc {
  title: string
  pages: Op[][]
  images: Map<string, ReportImage>
}

/* Helvetica advance widths for characters 32–126, in 1/1000 em. */
const REGULAR =
  '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'
    .split(' ')
    .map(Number)
const BOLD =
  '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'
    .split(' ')
    .map(Number)

/* Typographic characters the standard PDF fonts have, with their WinAnsi code. */
export const WIN_ANSI: Record<string, number> = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 }

/** Keeps only characters the standard fonts can show. */
export function clean(value: string) {
  return value
    .replace(/₹\s?/g, 'Rs. ')
    .replace(/[≤]/g, '<=')
    .replace(/[≥]/g, '>=')
    .replace(/μ/g, 'µ')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/[^\x20-\x7e\xa0-\xff€…‘’“”•–—™]/g, '?')
}

export function textWidth(value: string, size: number, bold = false) {
  const table = bold ? BOLD : REGULAR
  let w = 0
  for (const ch of value) {
    const code = ch.charCodeAt(0)
    w += code >= 32 && code <= 126 ? table[code - 32] : ch === '—' ? 1000 : ch === '·' ? 278 : 556
  }
  return (w * size) / 1000
}

/** Greedy word wrap; words longer than the line are split. */
export function wrap(value: string, size: number, width: number, bold = false): string[] {
  const lines: string[] = []
  for (const paragraph of value.split('\n')) {
    let line = ''
    for (let word of clean(paragraph).split(' ').filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (textWidth(next, size, bold) <= width) {
        line = next
        continue
      }
      if (line) lines.push(line)
      while (textWidth(word, size, bold) > width && word.length > 1) {
        let n = word.length - 1
        while (n > 1 && textWidth(word.slice(0, n), size, bold) > width) n--
        lines.push(word.slice(0, n))
        word = word.slice(n)
      }
      line = word
    }
    if (line) lines.push(line)
  }
  return lines
}

/** Cuts a single line to fit, adding an ellipsis. */
export function fit(value: string, size: number, width: number, bold = false) {
  const s = clean(value)
  if (textWidth(s, size, bold) <= width) return s
  let n = s.length - 1
  while (n > 0 && textWidth(`${s.slice(0, n)}…`, size, bold) > width) n--
  return `${s.slice(0, n)}…`
}

export interface TextStyle {
  size?: number
  bold?: boolean
  color?: string
  align?: Align
  rotate?: number
  opacity?: number
  /** Shrink with an ellipsis to this width. */
  max?: number
}

/** Collects operations for the current page. */
export class PageBuilder {
  pages: Op[][] = []
  ops: Op[] = []
  y = 0

  newPage() {
    this.ops = []
    this.pages.push(this.ops)
  }
  rect(x: number, y: number, w: number, h: number, style: { fill?: string; stroke?: string; lw?: number; r?: number }) {
    this.ops.push({ k: 'rect', x, y, w, h, ...style })
  }
  line(x1: number, y1: number, x2: number, y2: number, color: string, lw = 0.7) {
    this.ops.push({ k: 'line', x1, y1, x2, y2, color, lw })
  }
  circle(x: number, y: number, r: number, fill: string) {
    this.ops.push({ k: 'circle', x, y, r, fill })
  }
  arc(x: number, y: number, r: number, from: number, to: number, color: string, lw: number) {
    this.ops.push({ k: 'arc', x, y, r, from, to, color, lw })
  }
  /** y is the baseline. */
  text(value: string, x: number, y: number, { size = 9, bold = false, color = '#15171a', align = 'left', rotate, opacity, max }: TextStyle = {}) {
    const s = max ? fit(value, size, max, bold) : clean(value)
    this.ops.push({ k: 'text', x, y, s, size, bold, color, align, rotate, opacity, max: textWidth(s, size, bold) })
  }
  image(img: string, x: number, y: number, w: number, h: number) {
    this.ops.push({ k: 'image', img, x, y, w, h })
  }
}
