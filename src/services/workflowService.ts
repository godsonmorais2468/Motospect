import { categoryRepo, inspectionRepo, settingsRepo } from '@/database/repositories'
import type { InspectionBundle, InspectionStatus, Remark, Role, SectionId } from '@/types'
import { nowIso, uid } from '@/utils/format'
import { scoringInputFor } from './reportService'
import { computeScore, toSnapshot } from './scoringService'
import { snapshotOf } from './templateService'
import { validateInspection } from './validationService'

export interface Actor {
  name: string
  role: Role
}

const ALLOWED: Record<InspectionStatus, InspectionStatus[]> = {
  assigned: ['in_progress'],
  in_progress: ['submitted', 'approved'],
  submitted: ['approved', 'sent_back'],
  sent_back: ['in_progress'],
  approved: ['sent_back'],
}

export function canTransition(from: InspectionStatus, to: InspectionStatus) {
  return ALLOWED[from].includes(to)
}

async function transition(bundle: InspectionBundle, to: InspectionStatus, actor: Actor, note?: string, patch = {}) {
  const from = bundle.inspection.status
  if (!canTransition(from, to)) throw new Error(`Cannot move inspection from ${from} to ${to}`)
  const at = nowIso()
  await inspectionRepo.setStatus(bundle.inspection.id, to, patch)
  await inspectionRepo.addHistory({ id: uid('hist_'), inspectionId: bundle.inspection.id, from, to, byName: actor.name, byRole: actor.role, at, note })
  return at
}

export async function scoreBundle(bundle: InspectionBundle) {
  const settings = await settingsRepo.get()
  return computeScore(scoringInputFor(bundle, settings))
}

export async function startInspection(bundle: InspectionBundle, actor: Actor) {
  const { status } = bundle.inspection
  if (status !== 'assigned' && status !== 'sent_back') return
  // A job that has not started yet picks up the latest version of its category checklist.
  let template = bundle.inspection.template
  if (status === 'assigned') {
    const category = await categoryRepo.get(bundle.booking.categoryId ?? template?.categoryId)
    if (category) template = snapshotOf(category)
  }
  await transition(bundle, 'in_progress', actor, status === 'sent_back' ? 'Corrections started' : 'Inspection started', {
    startedAt: bundle.inspection.startedAt ?? nowIso(),
    template,
  })
}

export async function submitInspection(bundle: InspectionBundle, actor: Actor, summary: string) {
  const validation = validateInspection(bundle)
  if (!validation.canSubmit) throw new Error(`${validation.issues.length} validation issue(s) must be resolved before submitting`)
  const score = toSnapshot(await scoreBundle(bundle))
  const resubmission = bundle.inspection.submissionCount > 0
  if (bundle.inspection.status === 'assigned' || bundle.inspection.status === 'sent_back') {
    await startInspection(bundle, actor)
    bundle = { ...bundle, inspection: { ...bundle.inspection, status: 'in_progress' } }
  }
  await transition(bundle, 'submitted', actor, resubmission ? 'Corrections resubmitted for review' : 'Submitted for review', {
    submittedAt: nowIso(),
    submissionCount: bundle.inspection.submissionCount + 1,
    inspectorSummary: summary,
    score,
    progress: 100,
  })
  if (resubmission) {
    // Reviewer item comments belong to the previous round: archive them so the next review starts clean.
    const at = nowIso()
    for (const r of Object.values(bundle.items)) {
      if (!r.adminComment) continue
      await inspectionRepo.addComment({
        id: uid('cmt_'),
        inspectionId: bundle.inspection.id,
        target: 'item',
        itemId: r.itemId,
        text: r.adminComment,
        authorName: 'Reviewer',
        round: bundle.inspection.submissionCount,
        createdAt: at,
      })
      await inspectionRepo.upsertItem(bundle.inspection.id, r.itemId, { adminComment: undefined })
    }
  }
}

/** The inspector finishes the job: the score is frozen and the report is published at once. */
export async function generateReport(bundle: InspectionBundle, actor: Actor, summary: string) {
  const validation = validateInspection(bundle)
  if (!validation.canSubmit) throw new Error(`${validation.issues.length} item(s) must be completed before the report can be generated`)
  const score = toSnapshot(await scoreBundle(bundle))
  if (bundle.inspection.status === 'assigned' || bundle.inspection.status === 'sent_back') {
    await startInspection(bundle, actor)
    bundle = { ...bundle, inspection: { ...bundle.inspection, status: 'in_progress' } }
  }
  const at = nowIso()
  await transition(bundle, 'approved', actor, 'Report generated', {
    submittedAt: at,
    approvedAt: at,
    submissionCount: bundle.inspection.submissionCount + 1,
    inspectorSummary: summary,
    score,
    progress: 100,
    remarksOverride: null,
    sentBackComment: undefined,
    sentBackSections: [],
  })
  await inspectionRepo.publishReport({ id: bundle.inspection.id, reportId: bundle.inspection.reportId, publishedAt: at, publishedBy: actor.name, version: (bundle.report?.version ?? 0) + 1 })
}

export async function sendBackInspection(bundle: InspectionBundle, actor: Actor, comment: string, sections: SectionId[]) {
  if (!comment.trim()) throw new Error('A comment is required when sending an inspection back')
  const at = await transition(bundle, 'sent_back', actor, comment.trim(), {
    sentBackAt: nowIso(),
    sentBackComment: comment.trim(),
    sentBackSections: sections,
  })
  await inspectionRepo.addComment({
    id: uid('cmt_'),
    inspectionId: bundle.inspection.id,
    target: 'general',
    text: comment.trim(),
    authorName: actor.name,
    round: bundle.inspection.submissionCount,
    createdAt: at,
  })
}

export async function approveInspection(bundle: InspectionBundle, actor: Actor, remarks: Remark[] | null, adminSummary: string) {
  const score = toSnapshot(await scoreBundle(bundle))
  const at = await transition(bundle, 'approved', actor, 'Inspection approved and report published', {
    approvedAt: nowIso(),
    score,
    remarksOverride: remarks,
    adminSummary,
    sentBackComment: undefined,
    sentBackSections: [],
  })
  await inspectionRepo.publishReport({
    id: bundle.inspection.id,
    reportId: bundle.inspection.reportId,
    publishedAt: at,
    publishedBy: actor.name,
    version: (bundle.report?.version ?? 0) + 1,
  })
}
