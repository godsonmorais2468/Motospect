import { PANELS } from '@/data/catalog'
import type {
  AppSettings,
  CategoryScore,
  ChecklistTemplate,
  DamageRecord,
  FuelType,
  HeadKind,
  InspectionItemResult,
  ItemStatus,
  ObdCode,
  RedFlagKey,
  ScoreSnapshot,
  TransmissionType,
  TyreCondition,
  TyreRecord,
  Verdict,
} from '@/types'
import { headsOf, isCheck, itemsForHead } from './templateService'

export type Thresholds = AppSettings['thresholds']

export interface ScoringInput {
  template: ChecklistTemplate
  fuel: FuelType
  transmission: TransmissionType
  items: Record<string, InspectionItemResult>
  damage: DamageRecord[]
  tyres: TyreRecord[]
  obdScanDone: boolean | null
  obdCodes: ObdCode[]
  thresholds: Thresholds
}

export interface ScoreResult {
  categories: CategoryScore[]
  overall: number | null
  verdict: Verdict | null
  redFlags: RedFlagKey[]
  minor: number
  major: number
}

const LEGAL_MIN_TREAD = 1.6

/* ---------- Tyres ---------- */

export function tyreCondition(t: Pick<TyreRecord, 'treadMm' | 'visual'>, th: Thresholds): TyreCondition | null {
  if (t.visual === 'sidewall_cut' || t.visual === 'bulge') return 'replace'
  if (t.treadMm === null || t.treadMm === undefined) return t.visual && t.visual !== 'good' ? 'attention' : null
  if (t.treadMm < th.tread.replaceBelow) return 'replace'
  if (t.treadMm < th.tread.attentionBelow) return 'attention'
  if (t.visual === 'uneven_wear' || t.visual === 'cracks') return 'attention'
  return 'good'
}

export function tyreLife(treadMm: number | null, th: Thresholds) {
  if (treadMm === null || treadMm === undefined) return null
  const pct = ((treadMm - LEGAL_MIN_TREAD) / (th.tread.newMm - LEGAL_MIN_TREAD)) * 100
  return Math.round(Math.min(100, Math.max(0, pct)))
}

/* ---------- Paint ---------- */

export type PaintClass = 'original' | 'repaint' | 'putty'

export function paintClass(microns: number | null | undefined, th: Thresholds): PaintClass | null {
  if (microns === null || microns === undefined || Number.isNaN(microns)) return null
  if (microns <= th.paint.originalMax) return 'original'
  if (microns <= th.paint.repaintMax) return 'repaint'
  return 'putty'
}

export const PAINT_CLASS_LABEL: Record<PaintClass, string> = {
  original: 'Factory paint',
  repaint: 'Repainted',
  putty: 'Putty / filler',
}

/* ---------- Scoring ---------- */

type Scored = { status: Exclude<ItemStatus, 'na'> | 'na' | null; weight: number }

function statusValue(status: Exclude<ItemStatus, 'na'>, th: Thresholds) {
  return status === 'ok' ? th.scoring.ok : status === 'minor' ? th.scoring.minor : th.scoring.major
}

/** Damage map, tyre gauge and OBD results score inside the head that hosts that tool. */
function virtualItems(kind: HeadKind, input: ScoringInput): Scored[] {
  const { thresholds: th } = input
  if (kind === 'damage') {
    return PANELS.map((p) => {
      const recs = input.damage.filter((d) => d.panel === p.id)
      const status = recs.some((r) => r.severity === 'major') ? 'major' : recs.length ? 'minor' : 'ok'
      return { status, weight: 2 } as Scored
    })
  }
  if (kind === 'tyres') {
    return input.tyres.map((t) => {
      const c = tyreCondition(t, th)
      const status = c === null ? null : c === 'good' ? 'ok' : c === 'attention' ? 'minor' : 'major'
      return { status, weight: t.position === 'spare' ? 1 : 3 } as Scored
    })
  }
  if (kind === 'obd') {
    if (!input.obdScanDone) return []
    const active = input.obdCodes.some((c) => c.status === 'active')
    const other = input.obdCodes.length > 0
    return [{ status: active ? 'major' : other ? 'minor' : 'ok', weight: 4 }]
  }
  return []
}

export function computeScore(input: ScoringInput): ScoreResult {
  const th = input.thresholds
  let minor = 0
  let major = 0
  const redFlags = new Set<RedFlagKey>()

  const categories: CategoryScore[] = headsOf(input.template).map((section) => {
    const templateItems = itemsForHead(input.template, section.id, input.fuel, input.transmission).filter(isCheck)
    const scored: Scored[] = templateItems.map((item) => {
      const r = input.items[item.id]
      const status = r?.status ?? null
      if (item.redFlag && status === 'major' && th.redFlags[item.redFlag]) redFlags.add(item.redFlag)
      return { status, weight: item.weight }
    })
    scored.push(...virtualItems(section.kind, input))

    const counts = { ok: 0, minor: 0, major: 0, na: 0, unanswered: 0 }
    let num = 0
    let den = 0
    for (const s of scored) {
      if (s.status === null) {
        counts.unanswered++
        continue
      }
      counts[s.status]++
      if (s.status === 'na') continue
      num += statusValue(s.status, th) * s.weight
      den += s.weight
    }
    minor += counts.minor
    major += counts.major
    const score = den > 0 ? Math.round((num / den) * 10) / 10 : null
    return { sectionId: section.id, title: section.title, score, weight: section.weight, counts }
  })

  let wNum = 0
  let wDen = 0
  for (const c of categories) {
    if (c.score === null) continue
    wNum += c.score * c.weight
    wDen += c.weight
  }
  const overall = wDen > 0 ? Math.round((wNum / wDen) * 10) / 10 : null
  const flags = [...redFlags]
  return { categories, overall, verdict: verdictFor(overall, flags, th, major), redFlags: flags, minor, major }
}

export function verdictFor(overall: number | null, redFlags: RedFlagKey[], th: Thresholds, majorCount = 0): Verdict | null {
  if (redFlags.length) return 'not_recommended'
  if (overall === null) return null
  if (overall >= th.scoring.recommendedMin) return majorCount > th.scoring.maxMajorForRecommended ? 'repairs' : 'recommended'
  if (overall >= th.scoring.repairsMin) return 'repairs'
  return 'not_recommended'
}

export function toSnapshot(result: ScoreResult): ScoreSnapshot {
  return {
    overall: result.overall,
    verdict: result.verdict,
    categories: result.categories.map((c) => ({ sectionId: c.sectionId, score: c.score })),
    redFlags: result.redFlags,
    minor: result.minor,
    major: result.major,
    computedAt: new Date().toISOString(),
  }
}

export function scoreTone(score: number | null | undefined) {
  if (score === null || score === undefined) return 'neutral' as const
  if (score >= 8) return 'ok' as const
  if (score >= 6) return 'warn' as const
  return 'danger' as const
}
