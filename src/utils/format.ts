import clsx, { type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      shadow: [{ shadow: ['card', 'pop', 'glow'] }],
      'font-family': [{ font: ['display', 'sans', 'mono'] }],
    },
  },
})

/** Joins classes and resolves Tailwind conflicts so later overrides (e.g. `px-0`) win. */
export const cn = (...v: ClassValue[]) => twMerge(clsx(v))

export function uid(prefix = '') {
  const rand = crypto.getRandomValues(new Uint32Array(2))
  return `${prefix}${Date.now().toString(36)}${rand[0].toString(36)}${rand[1].toString(36).slice(0, 4)}`
}

export const nowIso = () => new Date().toISOString()

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, days: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + days)
  return x
}

export function formatDate(value?: string | Date | null, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!value) return '—'
  const d = typeof value === 'string' ? (value.length === 10 ? parseDateKey(value) : new Date(value)) : value
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', opts)
}

export function formatDateTime(value?: string | null) {
  if (!value) return '—'
  const d = new Date(value)
  return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
}

export function formatTime(hhmm?: string) {
  if (!hhmm) return '—'
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date()
  d.setHours(h, m)
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

export function relativeTime(value?: string | null) {
  if (!value) return '—'
  const diff = Date.now() - new Date(value).getTime()
  const mins = Math.round(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} h ago`
  const days = Math.round(hrs / 24)
  if (days < 30) return `${days} d ago`
  return formatDate(value)
}

export function isToday(dateKey: string) {
  return dateKey === toDateKey(new Date())
}

export function formatNumber(n?: number | null, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
}

export function formatKm(n?: number | null) {
  return n === null || n === undefined ? '—' : `${formatNumber(n)} km`
}

export function formatScore(n?: number | null) {
  return n === null || n === undefined ? '—' : n.toFixed(1)
}

/** Formats Indian registration numbers: "kl07cd7218" → "KL 07 CD 7218", "22bh1234aa" → "22 BH 1234 AA". */
export function formatRegistration(raw: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const bh = s.match(/^(\d{2})(BH)(\d{1,4})([A-Z]{0,2})$/)
  if (bh) return [bh[1], bh[2], bh[3], bh[4]].filter(Boolean).join(' ')
  const std = s.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/)
  if (std) return [std[1], std[2].padStart(2, '0'), std[3], std[4]].filter(Boolean).join(' ')
  return s.replace(/(.{2})(?=.)/, '$1 ')
}

export function isValidRegistration(raw: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(s) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(s)
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export function greeting(d = new Date()) {
  const h = d.getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function capitalize(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

export function downloadText(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function toCsv(rows: (string | number | null | undefined)[][]) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = v === null || v === undefined ? '' : String(v)
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
        })
        .join(','),
    )
    .join('\n')
}

export function mapsUrlFor(location: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`
}
