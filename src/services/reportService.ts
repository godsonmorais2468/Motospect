import { TYRE_POSITIONS } from '@/data/catalog'
import type { AppSettings, InspectionBundle, Photograph, Remark } from '@/types'
import { generateRemarks } from './remarksService'
import { computeScore, tyreCondition, tyreLife, type ScoringInput } from './scoringService'
import { groupByCategory, hasKind, headsOf, itemsForHead, templateOf } from './templateService'

export function scoringInputFor(bundle: InspectionBundle, settings: AppSettings): ScoringInput {
  return {
    template: templateOf(bundle.inspection),
    fuel: bundle.booking.vehicle.fuel,
    transmission: bundle.booking.vehicle.transmission,
    items: bundle.items,
    damage: bundle.damage,
    tyres: bundle.tyres,
    obdScanDone: bundle.inspection.obdScanDone,
    obdCodes: bundle.inspection.obdCodes,
    thresholds: settings.thresholds,
  }
}

export function effectiveRemarks(bundle: InspectionBundle, settings: AppSettings): Remark[] {
  return bundle.inspection.remarksOverride ?? generateRemarks(scoringInputFor(bundle, settings))
}

export function buildReportModel(bundle: InspectionBundle, settings: AppSettings) {
  const input = scoringInputFor(bundle, settings)
  const template = input.template
  const score = computeScore(input)
  const remarks = effectiveRemarks(bundle, settings)
  const { fuel, transmission } = bundle.booking.vehicle
  const photoById = new Map(bundle.photos.map((p) => [p.id, p]))

  const sections = headsOf(template).map((section) => ({
    section,
    category: score.categories.find((c) => c.sectionId === section.id)!,
    groups: groupByCategory(itemsForHead(template, section.id, fuel, transmission)).map((g) => ({
      category: g.category,
      rows: g.items.map((item) => {
        const result = bundle.items[item.id]
        return {
          item,
          result,
          photos: (result?.photoIds ?? []).map((id) => photoById.get(id)).filter(Boolean) as Photograph[],
        }
      }),
    })),
  }))

  const tyres = TYRE_POSITIONS.map((pos) => {
    const t = bundle.tyres.find((x) => x.position === pos.id)
    return {
      position: pos,
      record: t,
      condition: t ? tyreCondition(t, settings.thresholds) : null,
      life: t ? tyreLife(t.treadMm, settings.thresholds) : null,
    }
  })

  const slots = template.photoSlots
  const galleryGroups = [...new Set(slots.map((s) => s.group))].map((group) => ({
    group,
    photos: slots
      .filter((s) => s.group === group)
      .map((slot) => ({ slot, photo: bundle.photos.find((p) => p.kind === 'mandatory' && p.slotId === slot.id) }))
      .filter((x) => x.slot.required || x.photo),
  }))

  const tools = {
    documents: hasKind(template, 'documents'),
    damage: hasKind(template, 'damage'),
    tyres: hasKind(template, 'tyres'),
    obd: hasKind(template, 'obd'),
  }

  return { template, score, remarks, sections, tyres, galleryGroups: galleryGroups.filter((g) => g.photos.length), tools }
}

export function reportUrl(inspectionId: string) {
  return `${window.location.origin}/reports/${inspectionId}`
}
