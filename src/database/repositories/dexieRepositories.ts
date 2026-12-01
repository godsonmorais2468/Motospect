import { db } from '@/database/db'
import { CAR_CATEGORY } from '@/data/defaultCategories'
import { DEFAULT_SETTINGS } from '@/data/defaultSettings'
import { LEGACY_TEMPLATE, snapshotOf } from '@/services/templateService'
import type { AppSettings, Booking, Inspection, InspectionItemResult, InspectionSummary } from '@/types'
import { nowIso, uid } from '@/utils/format'
import type { CategoryRepository, InspectionRepository, PhotoRepository, SettingsRepository, UserRepository } from './types'

const itemKey = (inspectionId: string, itemId: string) => `${inspectionId}:${itemId}`
const DEFAULT_CATEGORY_ORDER = ['cat_car', 'cat_bus', 'cat_two_wheeler']

/** Rows written before vehicle categories existed are read as Car inspections. */
const withTemplate = (i: Inspection): Inspection => (i.template ? i : { ...i, template: LEGACY_TEMPLATE })
const withCategory = (b: Booking): Booking => (b.categoryId ? b : { ...b, categoryId: CAR_CATEGORY.id })

export const dexieInspectionRepository: InspectionRepository = {
  async listSummaries() {
    const [inspections, bookings, inspectors] = await Promise.all([
      db.inspections.toArray(),
      db.bookings.toArray(),
      db.inspectors.toArray(),
    ])
    const bookingIndex = new Map(bookings.map((b) => [b.id, b]))
    const inspectorIndex = new Map(inspectors.map((i) => [i.id, i]))
    return inspections
      .map((inspection) => ({
        inspection: withTemplate(inspection),
        booking: bookingIndex.get(inspection.bookingId) && withCategory(bookingIndex.get(inspection.bookingId)!),
        inspector: inspectorIndex.get(inspection.inspectorId),
      }))
      .filter((s): s is InspectionSummary => Boolean(s.booking))
  },

  async getBundle(id) {
    const inspection = await db.inspections.get(id)
    if (!inspection) return undefined
    const [booking, inspector, items, damage, tyres, photos, comments, history, report] = await Promise.all([
      db.bookings.get(inspection.bookingId),
      db.inspectors.get(inspection.inspectorId),
      db.inspectionItems.where('inspectionId').equals(id).toArray(),
      db.damageRecords.where('inspectionId').equals(id).toArray(),
      db.tyreRecords.where('inspectionId').equals(id).toArray(),
      db.photographs.where('inspectionId').equals(id).toArray(),
      db.reviewComments.where('inspectionId').equals(id).toArray(),
      db.statusHistory.where('inspectionId').equals(id).sortBy('at'),
      db.reportMetadata.get(id),
    ])
    if (!booking) return undefined
    return {
      inspection: withTemplate(inspection),
      booking: withCategory(booking),
      inspector,
      items: Object.fromEntries(items.map((i) => [i.itemId, i])),
      damage: damage.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      tyres,
      photos,
      comments: comments.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      history,
      report,
    }
  },

  async nextReportId() {
    const d = new Date()
    const prefix = `MS-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}-`
    const count = await db.bookings.count()
    let n = 1040 + count + 1
    while (await db.bookings.where('reportId').equals(`${prefix}${n}`).count()) n++
    return `${prefix}${n}`
  },

  async createBooking(input, actor) {
    const category = await db.categories.get(input.categoryId)
    if (!category) throw new Error('Select a vehicle category for this booking')
    if (category.status !== 'active') throw new Error(`${category.name} is archived — restore it before booking`)
    const id = uid('insp_')
    const reportId = await this.nextReportId()
    const createdAt = nowIso()
    const inspection: Inspection = {
      id,
      bookingId: id,
      reportId,
      status: 'assigned',
      inspectorId: input.inspectorId,
      template: snapshotOf(category),
      documents: { color: input.vehicle.color ?? '' },
      obdScanDone: null,
      obdCodes: [],
      inspectorSummary: '',
      adminSummary: '',
      remarksOverride: null,
      score: null,
      progress: 0,
      submissionCount: 0,
      createdAt,
      updatedAt: createdAt,
    }
    await db.transaction('rw', db.bookings, db.inspections, db.statusHistory, async () => {
      await db.bookings.add({ ...input, id, reportId, createdAt, createdBy: actor.name })
      await db.inspections.add(inspection)
      await db.statusHistory.add({
        id: uid('hist_'),
        inspectionId: id,
        from: null,
        to: 'assigned',
        byName: actor.name,
        byRole: actor.role,
        at: createdAt,
        note: 'Booking created and inspector assigned',
      })
    })
    return inspection
  },

  async updateInspection(id, patch) {
    await db.inspections.update(id, { ...patch, updatedAt: nowIso() })
  },

  async patchDocuments(id, patch) {
    await db.transaction('rw', db.inspections, async () => {
      const current = await db.inspections.get(id)
      if (!current) return
      await db.inspections.update(id, { documents: { ...current.documents, ...patch }, updatedAt: nowIso() })
    })
  },

  async editExtras(id, change) {
    await db.transaction('rw', db.inspections, async () => {
      const current = await db.inspections.get(id)
      if (current) await db.inspections.update(id, { extras: change(current.extras ?? []), updatedAt: nowIso() })
    })
  },

  async updateBooking(id, patch) {
    await db.bookings.update(id, patch)
  },

  async upsertItem(inspectionId, itemId, patch) {
    const key = itemKey(inspectionId, itemId)
    const existing = await db.inspectionItems.get(key)
    const next: InspectionItemResult = {
      id: key,
      inspectionId,
      itemId,
      status: null,
      defects: [],
      note: '',
      measurement: null,
      photoIds: [],
      ...existing,
      ...patch,
      updatedAt: nowIso(),
    }
    await db.inspectionItems.put(next)
    await db.inspections.update(inspectionId, { updatedAt: next.updatedAt })
    return next
  },

  async bulkSetStatus(inspectionId, itemIds, status) {
    const at = nowIso()
    await db.transaction('rw', db.inspectionItems, db.inspections, async () => {
      for (const itemId of itemIds) {
        const key = itemKey(inspectionId, itemId)
        const existing = await db.inspectionItems.get(key)
        await db.inspectionItems.put({
          id: key,
          inspectionId,
          itemId,
          defects: [],
          note: '',
          measurement: null,
          photoIds: [],
          ...existing,
          status,
          updatedAt: at,
        })
      }
      await db.inspections.update(inspectionId, { updatedAt: at })
    })
  },

  async saveDamage(record) {
    await db.damageRecords.put({ ...record, updatedAt: nowIso() })
  },

  async deleteDamage(id) {
    const rec = await db.damageRecords.get(id)
    await db.transaction('rw', db.damageRecords, db.photographs, async () => {
      if (rec?.photoIds.length) await db.photographs.bulkDelete(rec.photoIds)
      await db.damageRecords.delete(id)
    })
  },

  async saveTyre(record) {
    await db.tyreRecords.put({ ...record, updatedAt: nowIso() })
  },

  async addComment(comment) {
    await db.reviewComments.put(comment)
  },

  async deleteComment(id) {
    await db.reviewComments.delete(id)
  },

  async addHistory(entry) {
    await db.statusHistory.add(entry)
  },

  async setStatus(id, to, patch = {}) {
    await db.inspections.update(id, { ...patch, status: to, updatedAt: nowIso() })
  },

  async publishReport(meta) {
    await db.reportMetadata.put(meta)
  },
}

export const dexiePhotoRepository: PhotoRepository = {
  async add(input) {
    const photo = { ...input, id: uid('ph_'), createdAt: nowIso() }
    await db.photographs.add(photo)
    return photo
  },
  get: (id) => db.photographs.get(id),
  remove: (id) => db.photographs.delete(id),
  listForInspection: (inspectionId) => db.photographs.where('inspectionId').equals(inspectionId).toArray(),
}

export const dexieUserRepository: UserRepository = {
  findByEmail: (email) => db.users.where('email').equalsIgnoreCase(email.trim()).first(),
  listInspectors: () => db.inspectors.toArray(),
  async saveInspector(inspector, password) {
    await db.transaction('rw', db.inspectors, db.users, async () => {
      await db.inspectors.put(inspector)
      const user = await db.users.where('inspectorId').equals(inspector.id).first()
      if (user) {
        await db.users.update(user.id, { email: inspector.email, name: inspector.name, ...(password ? { password } : {}) })
      } else {
        await db.users.add({
          id: uid('usr_'),
          email: inspector.email,
          password: password ?? 'Inspector@123',
          name: inspector.name,
          role: 'inspector',
          inspectorId: inspector.id,
          title: 'Field Inspector',
          createdAt: nowIso(),
        })
      }
    })
  },
  async setInspectorStatus(id, status) {
    await db.inspectors.update(id, { status })
  },
}

export const dexieSettingsRepository: SettingsRepository = {
  async get() {
    const s = await db.settings.get('app')
    return s ? mergeSettings(s) : DEFAULT_SETTINGS
  },
  async save(patch) {
    const current = await this.get()
    await db.settings.put({ ...current, ...patch, id: 'app', updatedAt: nowIso() })
  },
}

/** Brand colours of the retired dark theme — stored copies fall back to the current defaults. */
const LEGACY_BRANDING = new Set(['#3978f6', '#48c7d4', '#d9430b', '#ff8a3d', '#5b5bf7', '#9b8afb'])

export function mergeSettings(s: Partial<AppSettings>): AppSettings {
  // names and addresses stored before the app was called Motospect
  if (s.company && /^autovera$/i.test(s.company.name)) s = { ...s, company: { ...s.company, name: DEFAULT_SETTINGS.company.name } }
  for (const key of ['email', 'website'] as const) {
    const value = s.company?.[key]
    if (value?.endsWith('autovera.demo')) s = { ...s, company: { ...s.company!, [key]: value.replace(/autovera\.demo$/, 'motospect.demo') } }
  }
  if (s.company?.tagline === 'Intelligent Vehicle Inspection Platform') s = { ...s, company: { ...s.company!, tagline: DEFAULT_SETTINGS.company.tagline } }
  const branding = { ...DEFAULT_SETTINGS.branding, ...s.branding }
  if (LEGACY_BRANDING.has(branding.primary.toLowerCase())) branding.primary = DEFAULT_SETTINGS.branding.primary
  if (LEGACY_BRANDING.has(branding.accent.toLowerCase())) branding.accent = DEFAULT_SETTINGS.branding.accent
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    company: { ...DEFAULT_SETTINGS.company, ...s.company },
    branding,
    thresholds: {
      paint: { ...DEFAULT_SETTINGS.thresholds.paint, ...s.thresholds?.paint },
      tread: { ...DEFAULT_SETTINGS.thresholds.tread, ...s.thresholds?.tread },
      scoring: { ...DEFAULT_SETTINGS.thresholds.scoring, ...s.thresholds?.scoring },
      redFlags: { ...DEFAULT_SETTINGS.thresholds.redFlags, ...s.thresholds?.redFlags },
    },
    report: { ...DEFAULT_SETTINGS.report, ...s.report },
    id: 'app',
  }
}

export const dexieCategoryRepository: CategoryRepository = {
  async list() {
    const all = await db.categories.toArray()
    const seedRank = (id: string) => {
      const i = DEFAULT_CATEGORY_ORDER.indexOf(id)
      return i < 0 ? 99 : i
    }
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || seedRank(a.id) - seedRank(b.id) || a.name.localeCompare(b.name))
  },
  get: (id) => db.categories.get(id),
  async save(category) {
    const existing = await db.categories.get(category.id)
    const next = { ...category, version: (existing?.version ?? 0) + 1, updatedAt: nowIso() }
    await db.categories.put(next)
    return next
  },
  async remove(id) {
    const used = await db.bookings.filter((b) => b.categoryId === id).count()
    if (used) throw new Error(`Used by ${used} booking${used > 1 ? 's' : ''} — archive it instead`)
    await db.categories.delete(id)
  },
  async usage() {
    const counts: Record<string, number> = {}
    await db.bookings.each((b) => {
      const id = b.categoryId ?? CAR_CATEGORY.id
      counts[id] = (counts[id] ?? 0) + 1
    })
    return counts
  },
}
