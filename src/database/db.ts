import Dexie, { type EntityTable } from 'dexie'
import { CAR_CATEGORY, DEFAULT_CATEGORIES } from '@/data/defaultCategories'
import { LUXURY_SWAP } from '@/data/luxury'
import { RENAMED_PEOPLE } from '@/data/people'
import { snapshotOf } from '@/services/templateService'
import type {
  AppSettings,
  Booking,
  DamageRecord,
  Inspection,
  InspectionItemResult,
  Inspector,
  Photograph,
  ReportMetadata,
  ReviewComment,
  StatusHistoryEntry,
  TyreRecord,
  User,
  VehicleCategory,
} from '@/types'

export interface MetaRow {
  key: string
  value: string
}

export class MotospectDB extends Dexie {
  users!: EntityTable<User, 'id'>
  inspectors!: EntityTable<Inspector, 'id'>
  bookings!: EntityTable<Booking, 'id'>
  inspections!: EntityTable<Inspection, 'id'>
  inspectionItems!: EntityTable<InspectionItemResult, 'id'>
  damageRecords!: EntityTable<DamageRecord, 'id'>
  tyreRecords!: EntityTable<TyreRecord, 'id'>
  photographs!: EntityTable<Photograph, 'id'>
  reviewComments!: EntityTable<ReviewComment, 'id'>
  statusHistory!: EntityTable<StatusHistoryEntry, 'id'>
  settings!: EntityTable<AppSettings, 'id'>
  reportMetadata!: EntityTable<ReportMetadata, 'id'>
  meta!: EntityTable<MetaRow, 'key'>
  categories!: EntityTable<VehicleCategory, 'id'>

  constructor() {
    // the stored name predates "Motospect"; changing it would leave every record behind
    super('autovera')
    this.version(1).stores({
      users: 'id, &email, role, inspectorId',
      inspectors: 'id, &email, status',
      bookings: 'id, &reportId, inspectorId, appointmentDate',
      inspections: 'id, &reportId, status, inspectorId, updatedAt',
      inspectionItems: 'id, inspectionId, [inspectionId+itemId]',
      damageRecords: 'id, inspectionId',
      tyreRecords: 'id, inspectionId',
      photographs: 'id, inspectionId, [inspectionId+kind], refId',
      reviewComments: 'id, inspectionId',
      statusHistory: 'id, inspectionId, at',
      settings: 'id',
      reportMetadata: 'id, &reportId',
      meta: 'key',
    })
    // v2 — admin-managed vehicle categories. Existing bookings become "Car" and every
    // inspection gets a frozen copy of the car checklist it was created with.
    this.version(2)
      .stores({ categories: 'id, status, name' })
      .upgrade(async (tx) => {
        await tx.table('categories').bulkPut(DEFAULT_CATEGORIES)
        const template = snapshotOf(CAR_CATEGORY)
        await tx.table('bookings').toCollection().modify((b: Booking) => {
          if (!b.categoryId) b.categoryId = CAR_CATEGORY.id
        })
        await tx.table('inspections').toCollection().modify((i: Inspection) => {
          if (!i.template) i.template = template
        })
      })
    // v3 — the app is now Motospect: demo sign-ins and inspector numbers move with the name.
    // Report numbers already issued stay as they are.
    this.version(3).upgrade(async (tx) => {
      const renamed = (email: string) => email.replace(/@autovera\.demo$/, '@motospect.demo')
      await tx.table('users').toCollection().modify((u: User) => {
        u.email = renamed(u.email)
      })
      await tx.table('inspectors').toCollection().modify((i: Inspector) => {
        i.email = renamed(i.email)
        i.employeeId = i.employeeId.replace(/^AV-INS-/, 'MS-INS-')
      })
    })
    // v4 — the demo BMW X1 was modelled on a real car: cover its number plate and chassis
    // number in installs that already hold it. Only the seeded demo records are touched.
    this.version(4).upgrade(async (tx) => {
      const covered = new Set<string>()
      await tx.table('bookings').toCollection().modify((b: Booking) => {
        if (!b.id.startsWith('insp_seed_') || b.vehicle.make !== 'BMW' || b.vehicle.model !== 'X1') return
        b.vehicle.registration = 'XX XX XXXX'
        covered.add(b.id)
      })
      await tx.table('inspections').toCollection().modify((i: Inspection) => {
        if (!covered.has(i.id)) return
        if (i.documents.vin) i.documents.vin = 'WBAXX000000' + i.documents.vin.slice(11).replace(/./g, '0')
        i.documents.rto = 'RTO'
      })
    })
    // v5 — luxury vehicles only: earlier demo vehicles (and bookings typed with those same
    // models) are shown as luxury ones. Numbers, customers and findings stay as they are.
    this.version(5).upgrade(async (tx) => {
      const untouched = new Set<string>()
      await tx.table('inspections').toCollection().each((i: Inspection) => {
        if (i.status === 'assigned') untouched.add(i.id)
      })
      await tx.table('bookings').toCollection().modify((b: Booking) => {
        const next = LUXURY_SWAP[`${b.vehicle.make} ${b.vehicle.model}`.trim().toLowerCase()]
        if (!next) return
        // no electric Ducati exists; a job not yet started can change fuel without losing answers
        if (next.make === 'Ducati' && b.vehicle.fuel === 'electric' && untouched.has(b.id)) Object.assign(b.vehicle, { fuel: 'petrol', transmission: 'manual' })
        Object.assign(b.vehicle, next)
      })
    })
    // v6 — the demo admin and inspector carry new names: the accounts, and every record that
    // shows who acted (history, comments, publisher, booking creator).
    this.version(6).upgrade(async (tx) => {
      for (const name of ['users', 'inspectors', 'bookings', 'statusHistory', 'reviewComments', 'reportMetadata']) {
        await tx.table(name).toCollection().modify((row: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(row)) if (typeof value === 'string' && value in RENAMED_PEOPLE) row[key] = RENAMED_PEOPLE[value]
        })
      }
    })
  }
}

export const db = new MotospectDB()
