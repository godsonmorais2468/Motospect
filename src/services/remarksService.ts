import { PANEL_INDEX, RED_FLAG_INDEX, TYRE_POSITIONS } from '@/data/catalog'
import type { ChecklistTemplate, DamageType, DefectType, Remark, RemarkSeverity } from '@/types'
import { tyreCondition, type ScoringInput } from './scoringService'
import { applicableItems, headOfKind, headsOf, isCheck } from './templateService'

const ACRONYM = /^[A-Z0-9()/.-]{2,}$/

/** "Front bumper" → "front bumper", keeps acronyms such as ORVM, SRS, AC. */
export function subjectOf(label: string) {
  return label
    .split(' ')
    .map((w) => (ACRONYM.test(w) || /^[A-Z]-/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1)))
    .join(' ')
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

const sentence = (s: string) => {
  const t = s.trim()
  if (!t) return ''
  return /[.!?]$/.test(t) ? cap(t) : `${cap(t)}.`
}

const DEFECT_PHRASE: Record<DefectType, (s: string) => string> = {
  scratch: (s) => `scratches observed on ${s}`,
  dent: (s) => `dent observed on ${s}`,
  rust: (s) => `corrosion found on ${s}`,
  crack: (s) => `crack found on ${s}`,
  wear: (s) => `excessive wear on ${s}`,
  leakage: (s) => `leakage detected at ${s}`,
  noise: (s) => `abnormal noise from ${s}`,
  repaint: (s) => `repainting detected on ${s}`,
  loose: (s) => `${s} found loose`,
  missing: (s) => `${s} missing`,
  other: (s) => `issue noted with ${s}`,
}

const DAMAGE_PHRASE: Record<DamageType, string> = {
  scratch: 'Scratches observed on',
  dent: 'Dent observed on',
  repaint: 'Repainting detected on',
  putty: 'Body filler (putty) detected on',
  replaced: 'Panel replacement detected on',
  rust: 'Corrosion found on',
  crack: 'Crack found on',
}

const SEVERITY_ORDER: Record<RemarkSeverity, number> = { critical: 0, major: 1, minor: 2 }

function noteSuffix(note: string, base: string) {
  const n = note.trim()
  if (!n) return ''
  if (base.toLowerCase().includes(n.toLowerCase())) return ''
  return ` — ${lowerFirst(n).replace(/\.$/, '')}`
}

/** Lower-cases the first letter unless the first word is an acronym (PUC, ABS, VIN…). */
function lowerFirst(s: string) {
  const first = s.split(/\s/)[0]
  return /^[A-Z0-9]{2,}/.test(first) ? s : s.charAt(0).toLowerCase() + s.slice(1)
}

const DEFECT_STEM: Record<DefectType, RegExp> = {
  scratch: /scratch/i,
  dent: /dent/i,
  rust: /rust|corros/i,
  crack: /crack/i,
  wear: /wear/i,
  leakage: /leak/i,
  noise: /noise/i,
  repaint: /paint/i,
  loose: /loose/i,
  missing: /missing/i,
  other: /^$/,
}

/** Builds the defect phrase, avoiding "leakage detected at engine oil leakage" style repetition. */
function defectPhrase(defect: DefectType, subject: string, status: 'minor' | 'major') {
  if (DEFECT_STEM[defect].test(subject)) return `${subject} ${status === 'major' ? 'confirmed' : 'observed'}`
  return DEFECT_PHRASE[defect](subject)
}

export function generateRemarks(input: ScoringInput): Remark[] {
  const remarks: Remark[] = []
  const seen = new Set<string>()
  const push = (r: Remark) => {
    const key = `${r.sectionId}|${r.text.toLowerCase()}`
    if (seen.has(key)) return
    seen.add(key)
    remarks.push(r)
  }

  const tpl = input.template
  for (const item of applicableItems(tpl, input.fuel, input.transmission).filter(isCheck)) {
    const r = input.items[item.id]
    if (!r || (r.status !== 'minor' && r.status !== 'major')) continue
    const subject = subjectOf(item.label)
    const isRedFlag = item.redFlag && r.status === 'major' && input.thresholds.redFlags[item.redFlag]
    let text: string
    if (isRedFlag) {
      text = `${RED_FLAG_INDEX[item.redFlag!].label} indicated (${subject})${noteSuffix(r.note, subject)}`
    } else if (r.defects.length) {
      const phrases = [...new Set(r.defects.slice(0, 2).map((d) => defectPhrase(d, subject, r.status as 'minor' | 'major')))]
      const base = phrases.join('; ')
      text = `${base}${noteSuffix(r.note, base)}`
    } else if (r.note.trim()) {
      text = `${item.label}: ${r.note.trim().replace(/\.$/, '')}`
    } else {
      text = `${r.status === 'major' ? 'Significant' : 'Minor'} issue noted with ${subject}`
    }
    push({
      id: `item:${item.id}`,
      sectionId: item.section,
      severity: isRedFlag ? 'critical' : r.status,
      text: sentence(text),
      source: isRedFlag ? 'redflag' : 'item',
    })
  }

  const damageHead = headOfKind(tpl, 'damage')?.id
  const tyreHead = headOfKind(tpl, 'tyres')?.id
  const obdHead = headOfKind(tpl, 'obd')?.id

  if (damageHead) for (const d of input.damage) {
    const panel = PANEL_INDEX[d.panel]?.label.toLowerCase() ?? d.panel
    const reading = d.paintMicrons ? ` (paint ${d.paintMicrons} µm)` : ''
    const base = `${DAMAGE_PHRASE[d.type]} ${panel}${reading}`
    push({ id: `damage:${d.id}`, sectionId: damageHead, severity: d.severity, text: sentence(`${base}${noteSuffix(d.note, base)}`), source: 'damage' })
  }

  if (tyreHead) for (const t of input.tyres) {
    const c = tyreCondition(t, input.thresholds)
    if (!c || c === 'good') continue
    const pos = TYRE_POSITIONS.find((p) => p.id === t.position)?.label.toLowerCase() ?? t.position
    const tread = t.treadMm !== null ? ` — tread ${t.treadMm.toFixed(1)} mm` : ''
    let text: string
    if (t.visual === 'bulge' || t.visual === 'sidewall_cut') text = `Sidewall ${t.visual === 'bulge' ? 'bulge' : 'cut'} on ${pos} tyre — replace before use`
    else if (c === 'replace') text = `${cap(pos)} tyre requires replacement${tread}`
    else if (t.visual === 'cracks') text = `Sidewall ageing cracks on ${pos} tyre${tread}`
    else if (t.visual === 'uneven_wear') text = `Uneven wear on ${pos} tyre, wheel alignment check advised${tread}`
    else text = `${cap(pos)} tyre wear approaching limit${tread}`
    push({ id: `tyre:${t.position}`, sectionId: tyreHead, severity: c === 'replace' ? 'major' : 'minor', text: sentence(text), source: 'tyre' })
  }

  if (obdHead && input.obdScanDone) {
    for (const code of input.obdCodes) {
      const label = code.status === 'active' ? 'Active' : code.status === 'pending' ? 'Pending' : 'Stored history'
      push({
        id: `obd:${code.id}`,
        sectionId: obdHead,
        severity: code.status === 'active' ? 'major' : 'minor',
        text: sentence(`${label} fault code ${code.code}${code.description ? ` — ${code.description.charAt(0).toLowerCase()}${code.description.slice(1)}` : ''}`),
        source: 'obd',
      })
    }
  }

  const sectionOrder = Object.fromEntries(headsOf(tpl).map((s, i) => [s.id, i]))
  return remarks.sort((a, b) => (sectionOrder[a.sectionId] ?? 99) - (sectionOrder[b.sectionId] ?? 99) || SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
}

/** Groups remarks by head; manual remarks whose head no longer exists land in "General". */
export function groupRemarks(remarks: Remark[], template: ChecklistTemplate) {
  const heads = headsOf(template)
  const known = new Set(heads.map((h) => h.id))
  const groups = heads.map((s) => ({ section: { id: s.id, title: s.title }, remarks: remarks.filter((r) => r.sectionId === s.id) }))
  const orphans = remarks.filter((r) => !known.has(r.sectionId))
  if (orphans.length) groups.push({ section: { id: '__general', title: 'General' }, remarks: orphans })
  return groups.filter((g) => g.remarks.length)
}
