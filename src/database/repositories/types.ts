import type {
  AppSettings,
  Booking,
  DamageRecord,
  ExtraBlock,
  Inspection,
  InspectionBundle,
  InspectionItemResult,
  InspectionStatus,
  InspectionSummary,
  Inspector,
  ItemStatus,
  Photograph,
  PhotoKind,
  ReportMetadata,
  ReviewComment,
  Role,
  StatusHistoryEntry,
  TyreRecord,
  User,
  VehicleCategory,
} from '@/types'

/**
 * Storage contracts. The prototype ships a Dexie (IndexedDB) implementation;
 * a Supabase implementation only needs to satisfy these interfaces.
 */

export type NewBookingInput = Omit<Booking, 'id' | 'reportId' | 'createdAt' | 'createdBy'>

export interface CategoryRepository {
  list(): Promise<VehicleCategory[]>
  get(id: string): Promise<VehicleCategory | undefined>
  /** Saves the category and bumps its version. */
  save(category: VehicleCategory): Promise<VehicleCategory>
  remove(id: string): Promise<void>
  /** Number of bookings that use the category. */
  usage(): Promise<Record<string, number>>
}

export interface InspectionRepository {
  listSummaries(): Promise<InspectionSummary[]>
  getBundle(id: string): Promise<InspectionBundle | undefined>
  nextReportId(): Promise<string>
  createBooking(input: NewBookingInput, actor: { name: string; role: Role }): Promise<Inspection>
  updateInspection(id: string, patch: Partial<Inspection>): Promise<void>
  patchDocuments(id: string, patch: Partial<Inspection['documents']>): Promise<void>
  editExtras(id: string, change: (list: ExtraBlock[]) => ExtraBlock[]): Promise<void>
  updateBooking(id: string, patch: Partial<Booking>): Promise<void>
  upsertItem(inspectionId: string, itemId: string, patch: Partial<InspectionItemResult>): Promise<InspectionItemResult>
  bulkSetStatus(inspectionId: string, itemIds: string[], status: ItemStatus): Promise<void>
  saveDamage(record: DamageRecord): Promise<void>
  deleteDamage(id: string): Promise<void>
  saveTyre(record: TyreRecord): Promise<void>
  addComment(comment: ReviewComment): Promise<void>
  deleteComment(id: string): Promise<void>
  addHistory(entry: StatusHistoryEntry): Promise<void>
  setStatus(id: string, to: InspectionStatus, patch?: Partial<Inspection>): Promise<void>
  publishReport(meta: ReportMetadata): Promise<void>
}

export interface PhotoRepository {
  add(input: {
    inspectionId: string
    kind: PhotoKind
    slotId?: string
    refId?: string
    caption: string
    blob: Blob
    width: number
    height: number
  }): Promise<Photograph>
  get(id: string): Promise<Photograph | undefined>
  remove(id: string): Promise<void>
  listForInspection(inspectionId: string): Promise<Photograph[]>
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | undefined>
  listInspectors(): Promise<Inspector[]>
  saveInspector(inspector: Inspector, password?: string): Promise<void>
  setInspectorStatus(id: string, status: Inspector['status']): Promise<void>
}

export interface SettingsRepository {
  get(): Promise<AppSettings>
  save(patch: Partial<AppSettings>): Promise<void>
}
