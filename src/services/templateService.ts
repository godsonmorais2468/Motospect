import { CAR_CATEGORY } from '@/data/defaultCategories'
import type {
  ChecklistTemplate,
  FuelType,
  HeadKind,
  Inspection,
  SectionId,
  TemplateItem,
  TemplateSection,
  TransmissionType,
  VehicleCategory,
  VehicleTag,
} from '@/types'

/**
 * Everything that reads a checklist goes through here. A template is the frozen
 * copy of a vehicle category stored on each inspection.
 */

export function snapshotOf(category: VehicleCategory): ChecklistTemplate {
  return {
    categoryId: category.id,
    categoryName: category.name,
    categoryIcon: category.icon,
    version: category.version,
    heads: structuredClone(category.heads),
    items: structuredClone(category.items),
    photoSlots: structuredClone(category.photoSlots),
  }
}

/** Fallback for inspections created before vehicle categories existed. */
export const LEGACY_TEMPLATE: ChecklistTemplate = snapshotOf(CAR_CATEGORY)

export function templateOf(inspection: Pick<Inspection, 'template'> | undefined | null): ChecklistTemplate {
  return inspection?.template ?? LEGACY_TEMPLATE
}

export function vehicleTags(fuel: FuelType, transmission: TransmissionType): VehicleTag[] {
  const tags: VehicleTag[] = ['all', fuel, transmission]
  if (fuel !== 'electric') tags.push('ice')
  return tags
}

export function isApplicable(item: TemplateItem, fuel: FuelType, transmission: TransmissionType) {
  const tags = vehicleTags(fuel, transmission)
  return item.applicableVehicleTypes.some((t) => tags.includes(t))
}

interface TemplateIndex {
  heads: TemplateSection[]
  headById: Map<SectionId, TemplateSection>
  itemById: Map<string, TemplateItem>
  itemsByHead: Map<SectionId, TemplateItem[]>
}

const cache = new WeakMap<ChecklistTemplate, TemplateIndex>()

function indexOf(t: ChecklistTemplate): TemplateIndex {
  let ix = cache.get(t)
  if (ix) return ix
  const heads = [...t.heads].sort((a, b) => a.order - b.order)
  const itemsByHead = new Map<SectionId, TemplateItem[]>()
  for (const h of heads) itemsByHead.set(h.id, [])
  for (const item of t.items) itemsByHead.get(item.section)?.push(item)
  ix = { heads, headById: new Map(heads.map((h) => [h.id, h])), itemById: new Map(t.items.map((i) => [i.id, i])), itemsByHead }
  cache.set(t, ix)
  return ix
}

/** Heads in display order. */
export const headsOf = (t: ChecklistTemplate) => indexOf(t).heads
export const headById = (t: ChecklistTemplate, id: SectionId) => indexOf(t).headById.get(id)
export const itemById = (t: ChecklistTemplate, id: string) => indexOf(t).itemById.get(id)
export const headOfKind = (t: ChecklistTemplate, kind: HeadKind) => indexOf(t).heads.find((h) => h.kind === kind)
export const hasKind = (t: ChecklistTemplate, kind: HeadKind) => Boolean(headOfKind(t, kind))

export function itemsForHead(t: ChecklistTemplate, headId: SectionId, fuel: FuelType, transmission: TransmissionType) {
  return (indexOf(t).itemsByHead.get(headId) ?? []).filter((i) => isApplicable(i, fuel, transmission))
}

export function applicableItems(t: ChecklistTemplate, fuel: FuelType, transmission: TransmissionType) {
  return indexOf(t).heads.flatMap((h) => itemsForHead(t, h.id, fuel, transmission))
}

export const fieldType = (i: Pick<TemplateItem, 'type'>) => i.type ?? 'check'
/** Only checks are marked OK / Minor / Major and counted in the score. */
export const isCheck = (i: Pick<TemplateItem, 'type'>) => fieldType(i) === 'check'

export function groupByCategory(items: TemplateItem[]) {
  const groups: { category: string; items: TemplateItem[] }[] = []
  for (const item of items) {
    const g = groups.find((x) => x.category === item.category)
    if (g) g.items.push(item)
    else groups.push({ category: item.category, items: [item] })
  }
  return groups
}

export const PHOTOS_STEP = 'photos'

export interface WizardStep {
  id: string
  title: string
  short: string
  description: string
  icon: string
  kind: HeadKind | 'photos'
}

/** Wizard steps for a template: every head, then the photo step when the category asks for photographs. */
export function stepsOf(t: ChecklistTemplate): WizardStep[] {
  const steps: WizardStep[] = headsOf(t).map((h) => ({ id: h.id, title: h.title, short: h.shortTitle, description: h.description, icon: h.icon, kind: h.kind }))
  if (t.photoSlots.length)
    steps.push({ id: PHOTOS_STEP, title: 'Photographs', short: 'Photos', description: `Guided capture of ${t.photoSlots.length} vehicle photographs`, icon: 'Camera', kind: 'photos' })
  return steps
}

export const HEAD_KIND_META: Record<HeadKind, { label: string; description: string }> = {
  checklist: { label: 'Checklist only', description: 'Checkpoints marked OK / Minor / Major / N/A' },
  documents: { label: 'Documents panel', description: 'VIN, engine number, RC, insurance and ownership form' },
  damage: { label: 'Damage map', description: 'Tap-to-mark body panels with paint gauge readings (car shape)' },
  tyres: { label: 'Tyre gauge', description: 'Four tyres plus spare with tread, DOT and pressure' },
  obd: { label: 'OBD scan', description: 'Diagnostic scan result and fault codes' },
}
