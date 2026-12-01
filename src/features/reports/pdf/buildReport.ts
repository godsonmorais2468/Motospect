import { DAMAGE_TYPES, DEFECTS, ITEM_STATUS_META, MEASUREMENT_UNITS, PANEL_INDEX, RED_FLAG_INDEX, VERDICT_META } from '@/data/catalog'
import { db } from '@/database/db'
import { REPORT_COLOURS } from '@/data/defaultSettings'
import { CONDITION_META } from '@/features/tyres/tyreUtils'
import { buildReportModel } from '@/services/reportService'
import { scoreTone } from '@/services/scoringService'
import { fieldType, isCheck } from '@/services/templateService'
import type { AppSettings, ExtraBlock, InspectionBundle, ItemStatus, Photograph, TemplateItem } from '@/types'
import { capitalize, formatDate, formatDateTime, formatKm, formatTime } from '@/utils/format'
import {
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Car,
  CarFront,
  Cog,
  Factory,
  Fingerprint,
  Fuel,
  Gauge,
  IdCard,
  Landmark,
  Leaf,
  MapPin,
  Palette,
  Phone,
  Receipt,
  ShieldCheck,
  Tag,
  User,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { iconFor } from '@/components/ui/icons'
import { PAGE_H, PAGE_W, PageBuilder, fit, textWidth, wrap, type ReportDoc, type ReportImage } from './doc'
import { rasterIcon } from './icons'

/*
 * The report is Motospect's own "vehicle health passport": a navy spine down every page, a
 * speedometer for the overall score, an instrument strip for the vehicle, a dotted-leader
 * record of its papers, traffic lights for checkpoints and a numbered findings route.
 */
const SPINE = 24
const L = 54
const RIGHT = PAGE_W - 32
const CW = RIGHT - L
const BOTTOM = PAGE_H - 46

const C = {
  ink: '#131a2e',
  muted: '#515a70',
  subtle: '#868ea3',
  line: '#dfe5f1',
  paper: '#f4f7fd',
  soft: '#e9eef8',
  graphite: '#101b3c',
  groove: '#2a3762',
  mist: '#9fb4e4',
  white: '#ffffff',
  ok: '#12845a',
  warn: '#b86e00',
  danger: '#c62f2f',
  neutral: '#868ea3',
}

const STATUS_COLOUR: Record<ItemStatus, string> = { ok: C.ok, minor: C.warn, major: C.danger, na: C.neutral }
const TONE_COLOUR = { ok: C.ok, warn: C.warn, danger: C.danger, neutral: C.neutral } as const
const toneOf = (t: string) => (TONE_COLOUR as Record<string, string>)[t] ?? C.muted

/* ---------------- images ---------------- */

async function toJpeg(blob: Blob, maxDim: number): Promise<ReportImage> {
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image encoding failed'))), 'image/jpeg', 0.8))
  return { jpeg: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height }
}

/* Photos never change once taken, so each is re-encoded only once per session. */
const jpegCache = new Map<string, ReportImage>()

async function loadImages(photos: Photograph[], logo: string | null) {
  const images = new Map<string, ReportImage>()
  for (const photo of photos) {
    const cached = jpegCache.get(photo.id)
    if (cached) {
      images.set(photo.id, cached)
      continue
    }
    const blob = photo.blob ?? (await db.photographs.get(photo.id))?.blob
    if (!blob) continue // seeded demo photos have no picture
    try {
      const image = await toJpeg(blob, 1100)
      jpegCache.set(photo.id, image)
      images.set(photo.id, image)
    } catch {
      /* an unreadable photo is shown as a placeholder */
    }
  }
  if (logo) {
    try {
      images.set('logo', await toJpeg(await (await fetch(logo)).blob(), 320))
    } catch {
      /* fall back to the drawn mark */
    }
  }
  return images
}

/* ---------------- report ---------------- */

export interface ReportOptions {
  /** Marks every page as a sample, so a made-up report is never taken for a real one. */
  sample?: boolean
  /** Photographs printed under a chapter's heading, by checklist head id or chapter name. */
  chapterPhotos?: Record<string, { id: string; caption: string }[]>
}

export async function buildReport(bundle: InspectionBundle, settings: AppSettings, { sample = false, chapterPhotos = {} }: ReportOptions = {}): Promise<ReportDoc> {
  const { inspection, booking, inspector, damage } = bundle
  const v = booking.vehicle
  const docs = inspection.documents
  const model = buildReportModel(bundle, settings)
  const { score, remarks, sections, tyres, galleryGroups, template, tools } = model
  const published = inspection.status === 'approved' && Boolean(inspection.score)
  const overall = published ? inspection.score!.overall : score.overall
  const verdict = published ? inspection.score!.verdict : score.verdict
  const redFlags = published ? inspection.score!.redFlags : score.redFlags
  const accent = REPORT_COLOURS.primary
  const company = settings.company.name
  const inspectedAt = inspection.submittedAt ?? inspection.startedAt
  const extras = inspection.extras ?? []

  const images = await loadImages(bundle.photos, settings.branding.reportLogo ?? settings.company.logo)

  const ICONS: Record<string, LucideIcon> = {
    odometer: Gauge, fuel: Fuel, transmission: Cog, year: CalendarDays, colour: Palette, owners: Users,
    date: CalendarClock, location: MapPin, inspector: UserCheck, customer: User,
    registration: IdCard, make: Car, model: CarFront, variant: Tag, vin: Fingerprint, engine: Cog, rto: Building2, registered: CalendarCheck,
    manufactured: Factory, insurance: ShieldCheck, hypothecation: Landmark, roadTax: Receipt, puc: Leaf, contact: Phone, appointment: CalendarClock,
  }
  const heads = template.heads.map((h) => h.icon ?? 'ClipboardCheck')
  const wanted: [string, LucideIcon, string][] = [
    ...Object.entries(ICONS).map(([k, I]) => [k, I, accent] as [string, LucideIcon, string]),
    ...(['odometer', 'fuel', 'transmission', 'year', 'colour', 'owners'] as const).map((k) => [`${k}-light`, ICONS[k], '#8fb3f5'] as [string, LucideIcon, string]),
    ...heads.map((h) => [`head-${h}`, iconFor(h), accent] as [string, LucideIcon, string]),
  ]
  await Promise.all(
    wanted.map(async ([key, Icon, colour]) => {
      try {
        images.set(`icon:${key}`, await rasterIcon(key.replace(/-.*/, '') + Icon.displayName, Icon, colour))
      } catch {
        /* an icon that cannot be drawn is left out */
      }
    }),
  )
  const photoById = new Map(bundle.photos.map((p) => [p.id, p]))
  const p = new PageBuilder()

  /* ---------- shared pieces ---------- */

  /** The size at which a value fits its space: long names are set smaller before they are cut. */
  const sized = (value: string, size: number, width: number, min: number) => Math.max(min, Math.min(size, (size * width) / textWidth(value, size, true)))

  /** A small icon drawn at its top-left corner; quietly skipped if it could not be prepared. */
  const icon = (key: string, x: number, y: number, size: number) => {
    if (images.has(`icon:${key}`)) p.image(`icon:${key}`, x, y, size, size)
  }

  const logo = (x: number, y: number, size: number) => {
    const custom = images.get('logo')
    if (custom) {
      const s = Math.min(size / custom.width, size / custom.height)
      p.rect(x, y, size, size, { fill: C.white, r: 6 })
      p.image('logo', x + (size - custom.width * s) / 2, y + (size - custom.height * s) / 2, custom.width * s, custom.height * s)
      return
    }
    // the Motospect mark: a car seen from the front inside a magnifying glass
    const u = size / 64
    p.rect(x, y, size, size, { fill: accent, r: 16 * u })
    const at = (px: number, py: number) => [x + px * u, y + py * u] as const
    const dot = (px: number, py: number, r: number, colour = C.white) => p.circle(...at(px, py), r * u, colour)
    const stroke = (pts: [number, number][], w: number, colour = C.white) =>
      pts.slice(1).forEach((pt, i) => {
        p.line(...at(...pts[i]), ...at(...pt), colour, w * u)
        // round joints and ends
        dot(...pts[i], w / 2, colour)
        dot(...pt, w / 2, colour)
      })
    const box = (px: number, py: number, w: number, h: number, r: number) => p.rect(...at(px, py), w * u, h * u, { fill: C.white, r: r * u })
    stroke([[41.5, 41.5], [52, 52]], 7.5)
    p.arc(...at(28, 28), 18.5 * u, -180, 180, C.white, 4 * u)
    stroke([[20.5, 27], [23.1, 21.4], [25.6, 19.8], [30.4, 19.8], [32.9, 21.4], [35.5, 27]], 2.6)
    box(17.5, 26, 21, 9.5, 3.4)
    box(19.8, 33.5, 4, 4.6, 1.4)
    box(32.2, 33.5, 4, 4.6, 1.4)
    dot(21.8, 30.6, 1.7, accent)
    dot(34.2, 30.6, 1.7, accent)
    stroke([[25.6, 31.4], [30.4, 31.4]], 1.7, accent)
  }

  /** The registration as a number plate whose right edge is at `right`. */
  const plate = (right: number, y: number, height: number, size: number) => {
    const band = size * 1.35
    const width = textWidth(v.registration, size, true) + band + size * 1.8
    const x = right - width
    p.rect(x, y, width, height, { fill: C.white, stroke: C.graphite, lw: 1.2, r: 4 })
    p.rect(x + 2.5, y + 2.5, band, height - 5, { fill: accent, r: 2 })
    p.text('IND', x + 2.5 + band / 2, y + height / 2 + size * 0.16, { size: size * 0.45, bold: true, color: C.white, align: 'center' })
    p.text(v.registration, x + band + (width - band) / 2 + 1, y + height / 2 + size * 0.36, { size, bold: true, align: 'center' })
  }

  /** Ten blocks like a fuel gauge, filled up to the score. */
  const meter = (x: number, y: number, value: number | null, colour: string, block = 5, height = 7) => {
    for (let i = 0; i < 10; i++) p.rect(x + i * (block + 1.4), y, block, height, { fill: value !== null && i < Math.round(value) ? colour : C.soft, r: 1.2 })
  }
  const meterWidth = (block: number) => block * 10 + 1.4 * 9

  /** Three lamps; the lit one gives the result, so it also reads when printed in grey. */
  const lamps = (x: number, y: number, status: ItemStatus | null) => {
    p.rect(x, y, 27, 11, { fill: C.graphite, r: 5.5 })
    ;(
      [
        ['major', '#ff5a5f'],
        ['minor', '#ffb020'],
        ['ok', '#2fd08a'],
      ] as const
    ).forEach(([key, lit], i) => p.circle(x + 6 + i * 7.5, y + 5.5, status === key ? 3.1 : 2.2, status === key ? lit : status === 'na' ? '#8a93ad' : '#3a4670'))
  }

  const runningHeader = () => {
    p.text(company, L, 32, { size: 10, bold: true, color: C.graphite })
    p.text('Vehicle health passport', L + textWidth(company, 10, true) + 8, 32, { size: 8, color: C.subtle })
    plate(RIGHT, 19, 19, 9)
    p.line(L, 45, RIGHT, 45, C.line, 0.8)
    p.y = 60
  }
  const newPage = () => {
    p.newPage()
    runningHeader()
  }
  const ensure = (height: number) => {
    if (p.y + height <= BOTTOM) return false
    newPage()
    return true
  }

  let sectionNo = 0
  const chapter = (title: string, subtitle: string, { iconKey, value, photos }: { iconKey?: string; value?: number | null; photos?: string } = {}) => {
    const shown = (photos && chapterPhotos[photos]) || []
    // the heading never stays behind at the foot of a page, away from its pictures
    ensure(shown.length ? 100 + ((CW - 9) / 2) * 0.75 : 100)
    sectionNo++
    const y = p.y
    p.text(String(sectionNo).padStart(2, '0'), L, y + 28, { size: 29, bold: true, color: '#a9c1f4' })
    const x = L + 46
    p.text(title, x, y + 16, { size: 14, bold: true, color: C.graphite, max: CW - 190 })
    if (iconKey) icon(iconKey, x, y + 22, 9)
    p.text(subtitle, x + (iconKey ? 13 : 0), y + 29.5, { size: 7.5, color: C.muted, max: CW - 200 })
    if (value !== undefined && value !== null) {
      const colour = toneOf(scoreTone(value))
      p.text(value.toFixed(1), RIGHT - 17, y + 24, { size: 17, bold: true, color: colour, align: 'right' })
      p.text('/10', RIGHT, y + 24, { size: 7.5, color: C.subtle, align: 'right' })
      meter(RIGHT - 58 - meterWidth(6), y + 13, value, colour, 6, 11)
    }
    p.line(L, y + 39, RIGHT, y + 39, C.graphite, 1.2)
    p.line(L, y + 39, L + 36, y + 39, accent, 3.5)
    p.y = y + 52
    if (shown.length) photoGrid(shown, shown.length > 2 ? 3 : 2)
  }

  const subheading = (title: string) => {
    ensure(46)
    const label = title.toUpperCase()
    p.rect(L, p.y + 1.5, 7, 7, { fill: accent, r: 2 })
    p.text(label, L + 12, p.y + 8, { size: 8, bold: true, color: C.graphite, max: CW - 12 })
    const end = L + 20 + textWidth(label, 8, true)
    if (end < RIGHT) p.line(end, p.y + 5, RIGHT, p.y + 5, C.line, 0.8)
    p.y += 20
  }

  const paragraph = (value: string, { size = 9, color = C.ink, x = L, width = CW, gap = 8 } = {}) => {
    for (const line of wrap(value, size, width)) {
      ensure(size * 1.5)
      p.text(line, x, p.y + size, { size, color })
      p.y += size * 1.45
    }
    p.y += gap
  }

  const note = (title: string, value: string) => {
    const lines = wrap(value || 'Not filled', 9, CW - 26)
    const height = lines.length * 13 + 28
    ensure(Math.min(height, BOTTOM - 70))
    if (p.y + height <= BOTTOM) {
      p.rect(L, p.y, CW, height, { fill: C.paper, r: 6 })
      p.rect(L, p.y, 3, height, { fill: accent })
      p.text(title.toUpperCase(), L + 14, p.y + 15, { size: 7.5, bold: true, color: C.subtle, max: CW - 26 })
      lines.forEach((line, i) => p.text(line, L + 14, p.y + 30 + i * 13, { size: 9 }))
      p.y += height + 8
    } else {
      subheading(title)
      paragraph(value)
    }
  }

  /** A picture centred inside a box, never cropped, so the stamp stays visible. */
  const picture = (id: string | undefined, x: number, y: number, w: number, h: number, backdrop = C.soft) => {
    const shown = id ? images.get(id) : undefined
    p.rect(x, y, w, h, { fill: shown ? backdrop : C.soft, r: 3 })
    const img = id ? images.get(id) : undefined
    if (!id || !img) {
      p.text(id && photoById.get(id)?.demo ? 'Demo image' : 'No photograph', x + w / 2, y + h / 2 + 3, { size: 8, color: C.subtle, align: 'center' })
      return
    }
    const s = Math.min(w / img.width, h / img.height)
    p.image(id, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s)
  }

  let figure = 0
  /** Starts a titled block of photographs, keeping the title with the first row. */
  const photoTitle = (title: string, columns = 3) => {
    ensure(20 + ((CW - 9 * (columns - 1)) / columns) * 0.75 + 24)
    subheading(title)
  }
  const photoGrid = (list: { id: string; caption: string }[], columns = 3) => {
    const gap = 9
    const w = (CW - gap * (columns - 1)) / columns
    const h = w * 0.75
    for (let i = 0; i < list.length; i += columns) {
      ensure(h + 24)
      list.slice(i, i + columns).forEach((item, c) => {
        const x = L + c * (w + gap)
        picture(item.id, x, p.y, w, h)
        p.rect(x + 4, p.y + 4, 22, 12, { fill: C.graphite, r: 3 })
        p.text(`F${String(++figure).padStart(2, '0')}`, x + 15, p.y + 12.5, { size: 6.5, bold: true, color: C.white, align: 'center' })
        p.rect(x, p.y + h + 4, 2, 9, { fill: accent })
        p.text(item.caption, x + 6, p.y + h + 11, { size: 7.5, color: C.muted, max: w - 6 })
      })
      p.y += h + 22
    }
  }

  const table = (headings: string[], widths: number[], rows: { cells: string[]; colour?: (i: number) => string | undefined }[]) => {
    const head = () => {
      let x = L
      headings.forEach((h, i) => {
        p.text(h.toUpperCase(), x + 6, p.y + 10, { size: 7, bold: true, color: accent, max: widths[i] - 10 })
        x += widths[i]
      })
      p.y += 16
      p.line(L, p.y, RIGHT, p.y, C.graphite, 1)
    }
    ensure(46)
    head()
    rows.forEach((row, r) => {
      const cells = row.cells.map((cell, i) => wrap(cell || '—', 8.5, widths[i] - 12))
      const height = Math.max(...cells.map((c) => c.length)) * 11.5 + 8
      if (ensure(height)) head()
      if (r % 2 === 0) p.rect(L, p.y, CW, height, { fill: C.paper })
      let x = L
      cells.forEach((lines, i) => {
        const colour = row.colour?.(i)
        lines.forEach((line, n) => p.text(line, x + 6, p.y + 13 + n * 11.5, { size: 8.5, color: colour ?? C.ink, bold: Boolean(colour) }))
        x += widths[i]
      })
      p.y += height
    })
    p.y += 14
  }

  /* ---------- 1 · cover ---------- */

  p.newPage()
  logo(L, 28, 34)
  p.text(company, L + 43, 45, { size: 16, bold: true, color: C.graphite, max: 230 })
  p.text(settings.company.tagline, L + 43, 58, { size: 7.5, color: C.subtle, max: 230 })
  p.text('REPORT NUMBER', RIGHT, 38, { size: 6.5, bold: true, color: C.subtle, align: 'right' })
  p.text(inspection.reportId, RIGHT, 56, { size: 15, bold: true, color: C.graphite, align: 'right' })
  p.line(L, 76, RIGHT, 76, C.graphite, 1.6)
  p.line(L, 79.5, RIGHT, 79.5, C.graphite, 0.5)

  p.text(`${template.categoryName.toUpperCase()} HEALTH PASSPORT`, L, 101, { size: 8, bold: true, color: accent, max: 300 })
  const name = `${v.make} ${v.model}`
  p.text(name, L, 133, { size: sized(name, 28, CW - 175, 17), bold: true, color: C.graphite, max: CW - 175 })
  p.text([v.variant, v.year, capitalize(v.fuel), capitalize(v.transmission)].filter(Boolean).join('  /  '), L, 151, { size: 10, color: C.muted, max: CW - 175 })
  plate(RIGHT, 108, 34, 15)

  // score on the left as a speedometer, the vehicle on the right
  const slots = template.photoSlots
  const mandatory = bundle.photos.filter((x) => x.kind === 'mandatory')
  const hero = mandatory.find((x) => x.slotId === 'front_left') ?? mandatory.find((x) => x.slotId === 'front') ?? mandatory.find((x) => x.slotId === slots[0]?.id) ?? bundle.photos[0]
  const top = 172
  const side = 148
  const photoX = L + side + 14
  const photoW = RIGHT - photoX
  const photoH = (photoW - 8) * 0.75 + 8
  p.rect(photoX, top, photoW, photoH, { fill: C.graphite, r: 10 })
  picture(hero?.id, photoX + 4, top + 4, photoW - 8, photoH - 8, C.graphite)

  const verdictColour = verdict ? toneOf(VERDICT_META[verdict].tone) : C.neutral
  const scoreColour = redFlags.length ? C.danger : toneOf(scoreTone(overall))
  const cx = L + side / 2
  const cy = top + 66
  p.rect(L, top, side, photoH, { fill: C.paper, r: 10 })
  p.arc(cx, cy, 52, -120, 120, '#d5def0', 10)
  if (overall) p.arc(cx, cy, 52, -120, -120 + overall * 24, scoreColour, 10)
  for (let i = 0; i <= 10; i++) {
    const a = ((-120 + i * 24) * Math.PI) / 180
    const inner = i % 5 === 0 ? 36 : 40
    p.line(cx + inner * Math.sin(a), cy - inner * Math.cos(a), cx + 43 * Math.sin(a), cy - 43 * Math.cos(a), C.subtle, i % 5 === 0 ? 1.3 : 0.7)
  }
  const needle = ((-120 + (overall ?? 0) * 24) * Math.PI) / 180
  p.line(cx, cy, cx + 34 * Math.sin(needle), cy - 34 * Math.cos(needle), C.graphite, 2.4)
  p.circle(cx, cy, 5.5, C.graphite)
  p.circle(cx, cy, 2, C.white)
  p.text(overall === null ? '—' : overall.toFixed(1), cx, cy + 41, { size: 25, bold: true, color: C.graphite, align: 'center' })
  p.text('HEALTH SCORE OUT OF 10', cx, cy + 53, { size: 6, bold: true, color: C.subtle, align: 'center' })

  const verdictLines = wrap(verdict ? VERDICT_META[verdict].label : 'Not rated', 11, side - 28, true).slice(0, 2)
  p.rect(L + 8, top + 128, side - 16, 40, { fill: verdictColour, r: 8 })
  verdictLines.forEach((line, i) => p.text(line, cx, top + 152 - (verdictLines.length - 1) * 6.5 + i * 13, { size: 11, bold: true, color: C.white, align: 'center' }))

  const totals = score.categories.reduce((a, c) => ({ ok: a.ok + c.counts.ok, minor: a.minor + c.counts.minor, major: a.major + c.counts.major, na: a.na + c.counts.na }), { ok: 0, minor: 0, major: 0, na: 0 })
  ;(
    [
      ['Good', totals.ok, 'ok'],
      ['Minor', totals.minor, 'minor'],
      ['Major', totals.major, 'major'],
      ['Not applicable', totals.na, 'na'],
    ] as const
  ).forEach(([label, value, status], i) => {
    const y = top + 176 + i * ((photoH - 180) / 4)
    lamps(L + 10, y + 3, status)
    p.text(label, L + 44, y + 11.5, { size: 8, color: C.muted })
    p.text(String(value), L + side - 11, y + 12, { size: 10, bold: true, color: STATUS_COLOUR[status], align: 'right' })
  })

  // instrument strip
  const specs: [string, string, string][] = [
    ['Odometer', formatKm(v.odometer), 'odometer'],
    ['Fuel', capitalize(v.fuel), 'fuel'],
    ['Gearbox', capitalize(v.transmission), 'transmission'],
    ['Model year', String(v.year || '—'), 'year'],
    ['Colour', docs.color || v.color || '—', 'colour'],
    ['Owners', docs.ownerCount != null ? String(docs.ownerCount) : '—', 'owners'],
  ]
  const stripY = top + photoH + 12
  const cell = CW / specs.length
  p.rect(L, stripY, CW, 62, { fill: C.graphite, r: 10 })
  specs.forEach(([label, value, key], i) => {
    const mid = L + i * cell + cell / 2
    if (i) p.line(L + i * cell, stripY + 12, L + i * cell, stripY + 50, C.groove, 0.8)
    icon(`${key}-light`, mid - 8, stripY + 9, 16)
    p.text(label.toUpperCase(), mid, stripY + 36, { size: 5.8, bold: true, color: C.mist, align: 'center', max: cell - 8 })
    p.text(value, mid, stripY + 50, { size: sized(value, 9.5, cell - 8, 6.5), bold: true, color: C.white, align: 'center', max: cell - 8 })
  })

  const facts: [string, string, string][] = [
    ['Inspected on', formatDateTime(inspectedAt), 'date'],
    ['Location', booking.customer.location, 'location'],
    ['Inspected by', inspector?.name ?? '—', 'inspector'],
    ['Prepared for', booking.customer.name, 'customer'],
  ]
  const factY = stripY + 76
  const factW = CW / 4
  facts.forEach(([label, value, key], i) => {
    const x = L + i * factW
    icon(key, x, factY + 3, 12)
    p.text(label.toUpperCase(), x + 17, factY + 6, { size: 6, bold: true, color: C.subtle })
    p.text(value || '—', x + 17, factY + 18, { size: sized(value || '—', 8.5, factW - 21, 6.5), bold: true, max: factW - 21 })
  })
  p.line(L, factY + 29, RIGHT, factY + 29, C.line, 0.8)

  // system health: one gauge per section, held at the foot of the page
  const perRow = 3
  const healthRows = Math.max(1, Math.ceil(score.categories.length / perRow))
  const rowH = Math.min(19, 95 / healthRows)
  const healthY = PAGE_H - 52 - healthRows * rowH - 16

  p.y = factY + 40
  if (redFlags.length) {
    const height = 20 + redFlags.length * 12
    p.rect(L, p.y, CW, height, { fill: '#fdecec', stroke: C.danger, r: 5 })
    p.text('CRITICAL WARNINGS', L + 10, p.y + 13, { size: 7.5, bold: true, color: C.danger })
    redFlags.forEach((flag, i) => p.text(`${RED_FLAG_INDEX[flag].label}: ${RED_FLAG_INDEX[flag].description}`, L + 10, p.y + 26 + i * 12, { size: 8, max: CW - 20 }))
    p.y += height + 10
  }
  const summary = [inspection.adminSummary, inspection.inspectorSummary].filter(Boolean).join(' ')
  const summaryLines = wrap(summary || 'No summary was written for this inspection.', 9.5, CW - 14)
  const room = Math.max(1, Math.floor((healthY - 12 - p.y - 14) / 13.5))
  const used = summaryLines.slice(0, room)
  p.rect(L, p.y, 3, 14 + used.length * 13.5, { fill: accent })
  p.text("INSPECTOR'S OPINION", L + 12, p.y + 8, { size: 7, bold: true, color: accent })
  used.forEach((line, i) => p.text(i === room - 1 && summaryLines.length > room ? `${line} …` : line, L + 12, p.y + 23 + i * 13.5, { size: 9.5, max: CW - 14 }))

  p.text('SYSTEM HEALTH', L, healthY + 6, { size: 8, bold: true, color: C.graphite })
  p.text('Score out of 10 for each part of the vehicle', RIGHT, healthY + 6, { size: 7, color: C.subtle, align: 'right' })
  p.line(L, healthY + 11, RIGHT, healthY + 11, C.graphite, 1)
  const gaugeW = (CW - 2 * 16) / perRow
  score.categories.forEach((category, i) => {
    const x = L + (i % perRow) * (gaugeW + 16)
    const y = healthY + 17 + Math.floor(i / perRow) * rowH
    const colour = toneOf(scoreTone(category.score))
    const short = template.heads.find((h) => h.id === category.sectionId)?.shortTitle ?? category.title
    p.text(short, x, y + 8, { size: 7.5, color: C.ink, max: gaugeW - meterWidth(4) - 26 })
    meter(x + gaugeW - meterWidth(4) - 21, y + 2, category.score, colour, 4, 7)
    p.text(category.score === null ? '—' : category.score.toFixed(1), x + gaugeW, y + 8.5, { size: 8, bold: true, color: colour, align: 'right' })
  })

  /* ---------- 2 · record and findings ---------- */

  newPage()
  chapter('Vehicle record', 'Identity, registration and booking details', { photos: 'record' })
  const insurance = docs.insuranceType ? `${docs.insuranceType}${docs.insuranceExpiry ? ` · ${formatDate(docs.insuranceExpiry)}` : ''}` : ''
  type Entry = [string, string | number | null | undefined, string]
  const identity: Entry[] = [
    ['Registration', v.registration, 'registration'],
    ['Make', v.make, 'make'],
    ['Model', v.model, 'model'],
    ['Variant', v.variant, 'variant'],
    ['VIN / chassis', docs.vin, 'vin'],
    ['Engine number', docs.engineNumber, 'engine'],
    ['Manufactured', docs.manufacturingDate, 'manufactured'],
  ]
  const legal: Entry[] = [
    ['RTO', docs.rto, 'rto'],
    ['Registered on', docs.registrationDate ? formatDate(docs.registrationDate) : '', 'registered'],
    ['Insurance', insurance, 'insurance'],
    ['Road tax', docs.roadTaxValidity, 'roadTax'],
    ['PUC valid until', docs.pucExpiry ? formatDate(docs.pucExpiry) : '', 'puc'],
    ['Hypothecation', docs.hypothecation === undefined ? '' : docs.hypothecation ? `Yes · ${docs.financer || 'financer not stated'}` : 'No', 'hypothecation'],
  ]
  const visit: Entry[] = [
    ['Customer', booking.customer.name, 'customer'],
    ['Contact', booking.customer.phone, 'contact'],
    ['Appointment', `${formatDate(booking.appointmentDate)}, ${formatTime(booking.appointmentTime)}`, 'appointment'],
    ['Location', booking.customer.location, 'location'],
  ]
  const half = (CW - 22) / 2
  /** One ruled page of the record: label, dotted leader, value. Returns where it ends. */
  const ledger = (title: string, entries: Entry[], x: number, y: number) => {
    const rows = tools.documents ? entries : entries.filter(([, value]) => value)
    if (!rows.length) return y
    p.text(title.toUpperCase(), x, y + 8, { size: 7.5, bold: true, color: accent })
    p.line(x, y + 13, x + half, y + 13, accent, 1)
    rows.forEach(([label, value, key], i) => {
      const base = y + 28 + i * 17
      icon(key, x, base - 8, 9.5)
      p.text(label, x + 14, base, { size: 8, color: C.muted })
      const from = x + 14 + textWidth(label, 8) + 4
      const shown = fit(String(value || '—'), 8.5, x + half - from - 14, true)
      const to = x + half - textWidth(shown, 8.5, true) - 4
      const dots = Math.floor((to - from) / textWidth('. ', 8))
      if (dots > 0) p.text('. '.repeat(dots).trim(), from, base, { size: 8, color: '#bcc6da' })
      p.text(shown, x + half, base, { size: 8.5, bold: true, align: 'right' })
    })
    return y + 28 + rows.length * 17
  }
  const start = p.y
  const left = ledger('Identity', identity, L, start)
  const right = ledger('Booking', visit, L + half + 22, ledger('Registration and legal', legal, L + half + 22, start))
  p.y = Math.max(left, right) + 4

  ensure(30)
  p.rect(L, p.y, CW, 24, { fill: C.paper, r: 6 })
  p.text('READING THE CHECKS', L + 10, p.y + 15, { size: 7, bold: true, color: C.graphite })
  ;(
    [
      ['ok', 'Good'],
      ['minor', 'Minor attention'],
      ['major', 'Major attention'],
      ['na', 'Not applicable'],
    ] as const
  ).forEach(([status, label], i) => {
    const x = L + 112 + i * 100
    lamps(x, p.y + 6.5, status)
    p.text(label, x + 32, p.y + 15, { size: 7.5, color: C.muted })
  })
  p.y += 38

  chapter('Findings', remarks.length ? `${remarks.length} observation${remarks.length === 1 ? '' : 's'}, in order of the checklist` : 'Nothing to report', { photos: 'findings' })
  if (!remarks.length) paragraph('No defects were recorded during this inspection.', { color: C.ok })
  remarks.forEach((remark, n) => {
    const lines = wrap(remark.text, 9, CW - 78)
    const height = Math.max(22, lines.length * 12.5 + 10)
    const broke = ensure(height)
    const colour = remark.severity === 'minor' ? C.warn : C.danger
    // the route line joins each stop to the one before
    if (n && !broke) p.line(L + 8, p.y - 6, L + 8, p.y, '#c4cee2', 1.4)
    if (n < remarks.length - 1) p.line(L + 8, p.y + 16, L + 8, Math.min(BOTTOM, p.y + height - 6), '#c4cee2', 1.4)
    p.circle(L + 8, p.y + 8, 8, colour)
    p.text(String(n + 1), L + 8, p.y + 10.8, { size: 7.5, bold: true, color: C.white, align: 'center' })
    p.text(remark.severity.toUpperCase(), L + 24, p.y + 11, { size: 6.5, bold: true, color: colour })
    lines.forEach((line, i) => p.text(line, L + 70, p.y + 11 + i * 12.5, { size: 9 }))
    p.y += height
  })
  p.y += 12

  /* ---------- 3 · sections ---------- */

  const colW = (CW - 18) / 2
  const observation = (item: TemplateItem) => {
    const r = bundle.items[item.id]
    const unit = MEASUREMENT_UNITS[item.measurementType]
    return [
      r?.defects.map((d) => DEFECTS.find((x) => x.id === d)?.label).join(', '),
      r?.note,
      r?.measurement !== null && r?.measurement !== undefined && unit ? `${r.measurement} ${unit.unit}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
  }

  const checkRows = (items: TemplateItem[]) => {
    const measure = (item: TemplateItem) => {
      const label = wrap(item.label, 8.5, colW - 76)
      const obs = observation(item) ? wrap(observation(item), 7.5, colW - 38) : []
      return { item, label, obs, height: label.length * 11 + obs.length * 9.5 + 10 }
    }
    for (let i = 0; i < items.length; i += 2) {
      const pair = items.slice(i, i + 2).map(measure)
      const height = Math.max(...pair.map((x) => x.height))
      ensure(height)
      pair.forEach(({ item, label, obs }, c) => {
        const x = L + c * (colW + 18)
        const status = bundle.items[item.id]?.status ?? null
        const flagged = status === 'minor' || status === 'major'
        if (flagged) p.rect(x - 3, p.y, colW + 6, height - 1.5, { fill: status === 'major' ? '#fdeeee' : '#fff5e2', r: 4 })
        lamps(x, p.y + 2.5, status)
        label.forEach((line, n) => p.text(line, x + 34, p.y + 11 + n * 11, { size: 8.5 }))
        if (status !== 'ok') {
          const word = status ? (status === 'na' ? 'N/A' : ITEM_STATUS_META[status].label) : 'Not checked'
          p.text(word, x + colW, p.y + 10.5, { size: 7, bold: true, color: status ? STATUS_COLOUR[status] : C.subtle, align: 'right', max: 42 })
        }
        obs.forEach((line, n) => p.text(line, x + 34, p.y + label.length * 11 + 10 + n * 9.5, { size: 7.5, color: C.muted }))
        if (!flagged) p.line(x + 34, p.y + height - 1, x + colW, p.y + height - 1, C.line, 0.5)
      })
      p.y += height + 2
    }
  }

  const extraBlock = (block: ExtraBlock) => {
    if (block.type === 'heading') subheading(block.title || 'Heading')
    else if (block.type === 'text') note(block.title || 'Note', block.text)
    else if (block.photoIds.length) {
      photoTitle(block.title || 'Photographs')
      photoGrid(block.photoIds.map((id, i) => ({ id, caption: `${block.title || 'Photo'}${block.photoIds.length > 1 ? ` ${i + 1}` : ''}` })))
    }
  }

  for (const { section, category, groups } of sections) {
    const c = category.counts
    chapter(section.title, `${c.ok} good   ·   ${c.minor + c.major} need attention`, { iconKey: `head-${section.icon ?? 'ClipboardCheck'}`, value: category.score, photos: section.id })
    const photos: { id: string; caption: string }[] = []
    for (const group of groups) {
      if (group.category && (groups.length > 1 || group.category !== section.title)) subheading(group.category)
      let pending: TemplateItem[] = []
      const flush = () => {
        if (pending.length) checkRows(pending)
        pending = []
      }
      for (const { item, result, photos: own } of group.rows) {
        if (isCheck(item)) {
          pending.push(item)
          const status = result?.status
          own.forEach((photo) => photos.push({ id: photo.id, caption: `${item.label}${status ? `: ${ITEM_STATUS_META[status].label}` : ''}` }))
          continue
        }
        flush()
        if (fieldType(item) === 'heading') subheading(item.label)
        else if (fieldType(item) === 'text') note(item.label, result?.note ?? '')
        else if (own.length) {
          photoTitle(item.label)
          photoGrid(own.map((photo, i) => ({ id: photo.id, caption: `${item.label}${own.length > 1 ? ` ${i + 1}` : ''}` })))
        } else note(item.label, 'No photograph captured')
      }
      flush()
    }
    if (section.kind === 'damage') {
      subheading('Body damage records')
      if (!damage.length) paragraph('All exterior panels recorded without damage.', { color: C.ok })
      else
        table(
          ['Panel', 'Finding', 'Severity', 'Paint', 'Note'],
          [112, 86, 58, 50, CW - 306],
          damage.map((d) => ({
            cells: [PANEL_INDEX[d.panel].label, DAMAGE_TYPES.find((t) => t.id === d.type)?.label ?? d.type, capitalize(d.severity), d.paintMicrons ? `${d.paintMicrons} µm` : '', d.note],
            colour: (i: number) => (i === 2 ? (d.severity === 'major' ? C.danger : C.warn) : undefined),
          })),
        )
      damage.forEach((d) => d.photoIds.forEach((id) => photos.push({ id, caption: `${PANEL_INDEX[d.panel].label}: ${DAMAGE_TYPES.find((t) => t.id === d.type)?.label}` })))
    }
    if (section.kind === 'tyres') {
      subheading('Tyre readings')
      table(
        ['Position', 'Brand and size', 'DOT', 'Tread', 'Pressure', 'Condition'],
        [84, 145, 46, 52, 56, CW - 383],
        tyres.map((t) => ({
          cells: [
            t.position.label,
            t.record ? `${t.record.brand} ${t.record.size}` : 'Not recorded',
            t.record?.dot ?? '',
            t.record?.treadMm != null ? `${t.record.treadMm.toFixed(1)} mm` : '',
            t.record?.pressurePsi != null ? `${t.record.pressurePsi} psi` : '',
            t.condition ? `${CONDITION_META[t.condition].label}${t.life !== null ? ` ${t.life}%` : ''}` : '',
          ],
          colour: (i: number) => (i === 5 && t.condition ? toneOf(CONDITION_META[t.condition].tone) : undefined),
        })),
      )
      tyres.forEach((t) => t.record?.photoId && photos.push({ id: t.record.photoId, caption: `${t.position.label} tyre` }))
    }
    if (section.kind === 'obd') {
      subheading('Diagnostic scan')
      if (inspection.obdScanDone === null) paragraph('Diagnostic scan not recorded.')
      else if (!inspection.obdScanDone) paragraph('A diagnostic scan was not performed during this inspection.')
      else if (!inspection.obdCodes.length) paragraph('Scan completed: no active, pending or stored fault codes.', { color: C.ok })
      else
        table(
          ['Code', 'Description', 'Status'],
          [74, CW - 150, 76],
          inspection.obdCodes.map((code) => ({ cells: [code.code, code.description, capitalize(code.status)] })),
        )
    }
    if (photos.length) {
      p.y += 6
      // the sample is about its pictures, so they are printed larger
      photoGrid(photos, sample && photos.length < 3 ? 2 : 3)
    }
    extras.filter((e) => e.sectionId === section.id).forEach(extraBlock)
    p.y += 12
  }

  /* ---------- 4 · gallery ---------- */

  const gallery = galleryGroups.map((g) => ({ group: g.group, list: g.photos.filter((x) => x.photo).map((x) => ({ id: x.photo!.id, caption: x.slot.label })) })).filter((g) => g.list.length)
  if (gallery.length) {
    newPage()
    const count = gallery.reduce((a, g) => a + g.list.length, 0)
    chapter('Photo evidence', sample ? `${count} sample photographs` : `${count} photograph${count === 1 ? '' : 's'} taken on site`)
    for (const g of gallery) {
      photoTitle(g.group)
      photoGrid(g.list)
    }
  }

  /* ---------- 5 · declaration ---------- */

  ensure(270)
  chapter('Declaration and terms', 'What this passport covers', { photos: 'declaration' })
  paragraph(settings.report.disclaimer, { size: 9 })
  settings.report.terms
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean)
    .forEach((term, i) => {
      ensure(24)
      p.text(String(i + 1).padStart(2, '0'), L, p.y + 8, { size: 7.5, bold: true, color: accent })
      paragraph(term, { size: 8, color: C.muted, x: L + 18, width: CW - 18, gap: 3 })
    })
  ensure(106)
  p.y += 18
  const sign = (CW - 130) / 2
  const signature = (x: number, label: string, main: string, detail: string) => {
    p.text(main, x, p.y + 36, { size: 12, bold: true, color: C.graphite, max: sign })
    p.line(x, p.y + 44, x + sign, p.y + 44, C.graphite, 0.8)
    p.text(label, x, p.y + 56, { size: 6.5, bold: true, color: C.subtle })
    p.text(detail, x, p.y + 68, { size: 8, color: C.muted, max: sign })
  }
  signature(L, 'INSPECTED BY', inspector?.name ?? '—', [inspector?.employeeId, inspector?.phone].filter(Boolean).join('  ·  '))
  signature(
    L + sign + 20,
    sample ? 'SAMPLE COPY' : published ? 'REPORT GENERATED' : 'DRAFT COPY',
    published ? formatDateTime(bundle.report?.publishedAt ?? inspection.approvedAt) : 'Not yet generated',
    `${inspection.reportId}${bundle.report ? `  ·  version ${bundle.report.version}` : ''}`,
  )
  // the seal
  const sealX = RIGHT - 42
  const sealY = p.y + 40
  const seal = published && !sample ? accent : C.danger
  p.arc(sealX, sealY, 40, 0, 359.9, seal, 2.4)
  p.arc(sealX, sealY, 34, 0, 359.9, seal, 0.7)
  p.text(company.toUpperCase(), sealX, sealY - 12, { size: 7, bold: true, color: seal, align: 'center', max: 58 })
  p.text(sample ? 'SAMPLE' : published ? 'VERIFIED' : 'DRAFT', sealX, sealY + 4, { size: 11.5, bold: true, color: seal, align: 'center' })
  p.text(formatDate(published ? (bundle.report?.publishedAt ?? inspection.approvedAt) : inspectedAt), sealX, sealY + 17, { size: 6, color: seal, align: 'center' })
  p.y += 90

  /* ---------- spine, footer and draft mark ---------- */

  p.pages.forEach((ops, i) => {
    p.ops = ops
    if (sample) {
      p.text('SAMPLE', PAGE_W / 2, PAGE_H / 2 + 60, { size: 130, bold: true, color: C.danger, align: 'center', rotate: -32, opacity: 0.08 })
      p.text('SAMPLE REPORT  ·  MADE-UP DETAILS  ·  NOT A REAL INSPECTION', RIGHT, 12, { size: 6.5, bold: true, color: C.danger, align: 'right' })
    } else if (!published) p.text('DRAFT', PAGE_W / 2, PAGE_H / 2 + 60, { size: 130, bold: true, color: C.danger, align: 'center', rotate: -32, opacity: 0.09 })
    p.rect(0, 0, SPINE, PAGE_H, { fill: C.graphite })
    p.rect(SPINE, 0, 2.5, PAGE_H, { fill: accent })
    p.text(`${company.toUpperCase()}   /   ${v.registration}   /   ${inspection.reportId}`, 15, PAGE_H / 2, { size: 7.5, bold: true, color: C.mist, align: 'center', rotate: -90 })
    p.rect(4, PAGE_H - 34, 16, 16, { fill: accent, r: 4 })
    p.text(String(i + 1), 12, PAGE_H - 23, { size: 8, bold: true, color: C.white, align: 'center' })
    p.line(L, PAGE_H - 34, RIGHT, PAGE_H - 34, C.line, 0.7)
    p.text(`${company}  ·  ${settings.company.phone}  ·  ${settings.company.email}`, L, PAGE_H - 20, { size: 7, color: C.subtle, max: 330 })
    p.text(`Page ${i + 1} of ${p.pages.length}`, RIGHT, PAGE_H - 20, { size: 7.5, bold: true, color: C.muted, align: 'right' })
  })

  return { title: `${inspection.reportId} ${v.registration} inspection report`, pages: p.pages, images }
}
