import { CATEGORY_ICONS, HEAD_ICONS } from '@/components/ui/icons'
import type { HeadKind, VehicleCategory } from '@/types'
import { nowIso, uid } from '@/utils/format'

export const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS)
export const HEAD_ICON_KEYS = Object.keys(HEAD_ICONS).filter((k) => k !== 'Camera')

/** Deep copy with a new identity; head and item ids stay (they are scoped to the category). */
export function cloneCategory(c: VehicleCategory, name: string): VehicleCategory {
  const at = nowIso()
  return {
    ...structuredClone(c),
    id: uid('cat_'),
    name,
    status: 'active',
    version: 0,
    createdAt: at,
    updatedAt: at,
  }
}

export interface CategoryProblem {
  headId?: string
  message: string
}

/** Problems that block saving — every head must be usable by an inspector. */
export function categoryProblems(c: VehicleCategory): CategoryProblem[] {
  const out: CategoryProblem[] = []
  if (c.name.trim().length < 2) out.push({ message: 'Give the category a name' })
  if (!c.heads.length) out.push({ message: 'Add at least one head' })
  const kinds = new Map<HeadKind, number>()
  for (const h of c.heads) {
    if (!h.title.trim()) out.push({ headId: h.id, message: 'A head has no title' })
    if (h.kind !== 'checklist') kinds.set(h.kind, (kinds.get(h.kind) ?? 0) + 1)
    const count = c.items.filter((i) => i.section === h.id && i.type !== 'heading').length
    if (h.kind === 'checklist' && count === 0) out.push({ headId: h.id, message: `${h.title || 'Untitled head'} has no fields to fill` })
    if (!(h.weight > 0)) out.push({ headId: h.id, message: `${h.title} needs a weight above 0` })
  }
  for (const [k, n] of kinds) if (n > 1) out.push({ message: `The ${k} tool is used by ${n} heads — keep one` })
  for (const i of c.items) if (!i.label.trim()) out.push({ headId: i.section, message: 'A field has no name' })
  for (const s of c.photoSlots) if (!s.label.trim()) out.push({ message: 'A photo has no name' })
  return out
}

/** Fields that matter for "unsaved changes". */
export const fingerprint = (c: VehicleCategory | null | undefined) =>
  c ? JSON.stringify([c.name, c.description, c.icon, c.status, c.heads, c.items, c.photoSlots]) : ''
