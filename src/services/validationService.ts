import { PANEL_INDEX, TYRE_POSITIONS } from '@/data/catalog'
import type { InspectionBundle, VehicleDocuments } from '@/types'
import { PHOTOS_STEP, fieldType, headsOf, itemsForHead, templateOf } from './templateService'

/** A head id, or "photos" for the photograph step. */
export type StepId = string

export interface ValidationIssue {
  id: string
  stepId: StepId
  itemId?: string
  kind:
    | 'unanswered'
    | 'missing-note'
    | 'missing-photo'
    | 'ok-with-defect'
    | 'document'
    | 'damage-photo'
    | 'tyre'
    | 'obd'
    | 'mandatory-photo'
    | 'field'
  message: string
}

export interface StepProgress {
  stepId: StepId
  total: number
  done: number
  percent: number
  issues: ValidationIssue[]
}

export interface ValidationResult {
  steps: Record<StepId, StepProgress>
  issues: ValidationIssue[]
  percent: number
  canSubmit: boolean
}

export const REQUIRED_DOCUMENT_FIELDS: { key: keyof VehicleDocuments; label: string }[] = [
  { key: 'vin', label: 'VIN / chassis number' },
  { key: 'engineNumber', label: 'Engine number' },
  { key: 'registrationDate', label: 'Registration date' },
  { key: 'ownerCount', label: 'Number of owners' },
]

const EMPTY_STEP = (stepId: StepId): StepProgress => ({ stepId, total: 0, done: 0, percent: 100, issues: [] })

/** Progress for a step that may not exist in this template (keeps lookups safe). */
export function stepProgress(v: ValidationResult, stepId: StepId) {
  return v.steps[stepId] ?? EMPTY_STEP(stepId)
}

export function validateInspection(bundle: InspectionBundle): ValidationResult {
  const { booking, inspection, items, damage, tyres, photos } = bundle
  const template = templateOf(inspection)
  const { fuel, transmission } = booking.vehicle
  const steps = {} as Record<StepId, StepProgress>

  for (const section of headsOf(template)) {
    const issues: ValidationIssue[] = []
    let total = 0
    let done = 0
    for (const item of itemsForHead(template, section.id, fuel, transmission)) {
      const r = items[item.id]
      const type = fieldType(item)
      if (type === 'heading') continue
      if (type === 'text' || type === 'image') {
        const filled = type === 'text' ? Boolean(r?.note.trim()) : Boolean(r?.photoIds.length)
        if (item.mandatory || filled) total++
        if (filled) done++
        else if (item.mandatory)
          issues.push({ id: `${item.id}:field`, stepId: section.id, itemId: item.id, kind: 'field', message: `${item.label} — ${type === 'text' ? 'fill in this field' : 'capture a photo'}` })
        continue
      }
      const answered = Boolean(r?.status)
      if (item.mandatory || answered) total++
      if (answered) done++
      if (!answered) {
        if (item.mandatory)
          issues.push({ id: `${item.id}:unanswered`, stepId: section.id, itemId: item.id, kind: 'unanswered', message: `${item.label} — status not recorded` })
        continue
      }
      if (r.status === 'minor' || r.status === 'major') {
        if (!r.note.trim())
          issues.push({ id: `${item.id}:note`, stepId: section.id, itemId: item.id, kind: 'missing-note', message: `${item.label} — add a defect note` })
        if (!r.photoIds.length)
          issues.push({ id: `${item.id}:photo`, stepId: section.id, itemId: item.id, kind: 'missing-photo', message: `${item.label} — add a defect photo` })
      }
      if (r.status === 'ok' && (r.note.trim() || r.defects.length))
        issues.push({ id: `${item.id}:ok`, stepId: section.id, itemId: item.id, kind: 'ok-with-defect', message: `${item.label} — marked OK but has a defect note` })
    }

    if (section.kind === 'documents') {
      for (const f of REQUIRED_DOCUMENT_FIELDS) {
        total++
        const v = inspection.documents[f.key]
        if (v !== undefined && v !== null && String(v).trim() !== '') done++
        else issues.push({ id: `doc:${f.key}`, stepId: section.id, kind: 'document', message: `${f.label} is required` })
      }
    }

    if (section.kind === 'damage') {
      for (const d of damage) {
        if (!d.photoIds.length)
          issues.push({ id: `damage:${d.id}`, stepId: section.id, kind: 'damage-photo', message: `${PANEL_INDEX[d.panel].label} damage — add a photo` })
      }
    }

    if (section.kind === 'tyres') {
      for (const pos of TYRE_POSITIONS) {
        const t = tyres.find((x) => x.position === pos.id)
        const required = pos.id !== 'spare'
        const complete = Boolean(t && t.treadMm !== null && t.brand.trim())
        if (required || complete) total++
        if (complete) done++
        else if (required) issues.push({ id: `tyre:${pos.id}`, stepId: section.id, kind: 'tyre', message: `${pos.label} tyre — brand and tread depth required` })
      }
    }

    if (section.kind === 'obd') {
      total++
      if (inspection.obdScanDone !== null) done++
      else issues.push({ id: 'obd:scan', stepId: section.id, kind: 'obd', message: 'Record whether the OBD scan was completed' })
    }

    steps[section.id] = { stepId: section.id, total, done, percent: total ? Math.round((done / total) * 100) : 100, issues }
  }

  if (template.photoSlots.length) {
    const photoIssues: ValidationIssue[] = []
    let photoDone = 0
    let photoTotal = 0
    for (const slot of template.photoSlots) {
      const captured = photos.some((p) => p.kind === 'mandatory' && p.slotId === slot.id)
      if (slot.required || captured) photoTotal++
      if (captured) photoDone++
      else if (slot.required) photoIssues.push({ id: `photo:${slot.id}`, stepId: PHOTOS_STEP, kind: 'mandatory-photo', message: `${slot.label} photo missing` })
    }
    steps[PHOTOS_STEP] = {
      stepId: PHOTOS_STEP,
      total: photoTotal,
      done: photoDone,
      percent: photoTotal ? Math.round((photoDone / photoTotal) * 100) : 100,
      issues: photoIssues,
    }
  }

  const all = Object.values(steps)
  const total = all.reduce((a, s) => a + s.total, 0)
  const done = all.reduce((a, s) => a + s.done, 0)
  const issues = all.flatMap((s) => s.issues)
  return { steps, issues, percent: total ? Math.round((done / total) * 100) : 0, canSubmit: issues.length === 0 }
}
