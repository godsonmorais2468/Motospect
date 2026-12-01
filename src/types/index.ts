export type Role = 'admin' | 'inspector'

export type InspectionStatus = 'assigned' | 'in_progress' | 'submitted' | 'sent_back' | 'approved'
export type ItemStatus = 'ok' | 'minor' | 'major' | 'na'
export type Severity = 'minor' | 'major'
export type RemarkSeverity = Severity | 'critical'

export type FuelType = 'petrol' | 'diesel' | 'cng' | 'electric' | 'hybrid'
export type TransmissionType = 'manual' | 'automatic'
export type VehicleTag = 'all' | FuelType | TransmissionType | 'ice'

export type MeasurementType = 'none' | 'microns' | 'mm' | 'psi' | 'volts' | 'percent' | 'celsius' | 'km'

export type DefectType =
  | 'scratch'
  | 'dent'
  | 'rust'
  | 'crack'
  | 'wear'
  | 'leakage'
  | 'noise'
  | 'repaint'
  | 'loose'
  | 'missing'
  | 'other'

export type PanelId =
  | 'front_bumper'
  | 'bonnet'
  | 'roof'
  | 'boot'
  | 'rear_bumper'
  | 'left_fender'
  | 'front_left_door'
  | 'rear_left_door'
  | 'left_quarter'
  | 'right_fender'
  | 'front_right_door'
  | 'rear_right_door'
  | 'right_quarter'

export type DamageType = 'scratch' | 'dent' | 'repaint' | 'putty' | 'replaced' | 'rust' | 'crack'

export type TyrePosition = 'front_left' | 'front_right' | 'rear_left' | 'rear_right' | 'spare'
export type TyreCondition = 'good' | 'attention' | 'replace'
export type TyreVisual = 'good' | 'uneven_wear' | 'cracks' | 'sidewall_cut' | 'bulge'

export type RedFlagKey = 'flood' | 'fire' | 'structural' | 'odometer' | 'vin_mismatch'

/** Id of a checklist head (section). Heads are defined per vehicle category by the admin. */
export type SectionId = string

/**
 * What a head renders in the inspector app besides its checklist items.
 * Special tools (documents, damage map, tyre gauge, OBD scan) can be used once per category.
 */
export type HeadKind = 'checklist' | 'documents' | 'damage' | 'tyres' | 'obd'

export type Verdict = 'recommended' | 'repairs' | 'not_recommended'

/** What a checklist entry asks the inspector for. Missing means "check". */
export type FieldType = 'check' | 'heading' | 'text' | 'image'

export interface TemplateItem {
  /** check = OK/Minor/Major, heading = sub-title, text = written answer, image = camera photos */
  type?: FieldType
  id: string
  section: SectionId
  category: string
  label: string
  description: string
  weight: number
  mandatory: boolean
  measurementType: MeasurementType
  applicableVehicleTypes: VehicleTag[]
  ifEquipped?: boolean
  redFlag?: RedFlagKey
}

export interface TemplateSection {
  id: SectionId
  order: number
  title: string
  shortTitle: string
  description: string
  weight: number
  kind: HeadKind
  icon: string
}

export interface PhotoSlot {
  id: string
  label: string
  hint: string
  group: string
  required: boolean
}

/** Frozen copy of a category checklist stored on each inspection, so its report never changes underneath it. */
export interface ChecklistTemplate {
  categoryId: string
  categoryName: string
  categoryIcon: string
  version: number
  heads: TemplateSection[]
  items: TemplateItem[]
  photoSlots: PhotoSlot[]
}

export interface VehicleCategory {
  id: string
  name: string
  description: string
  icon: string
  status: 'active' | 'archived'
  version: number
  heads: TemplateSection[]
  items: TemplateItem[]
  photoSlots: PhotoSlot[]
  createdAt: string
  updatedAt: string
}

export interface User {
  id: string
  email: string
  password: string
  name: string
  role: Role
  inspectorId?: string
  title: string
  createdAt: string
}

export interface Inspector {
  id: string
  name: string
  email: string
  phone: string
  employeeId: string
  photo?: string | null
  city: string
  status: 'active' | 'inactive'
  joinedAt: string
}

export interface Customer {
  name: string
  phone: string
  email: string
  location: string
  mapsUrl: string
}

export interface VehicleInfo {
  registration: string
  make: string
  model: string
  variant: string
  year: number
  fuel: FuelType
  transmission: TransmissionType
  odometer: number
  color?: string
}

export interface Booking {
  id: string
  reportId: string
  customer: Customer
  vehicle: VehicleInfo
  appointmentDate: string
  appointmentTime: string
  inspectorId: string
  categoryId: string
  notes: string
  createdAt: string
  createdBy: string
}

export interface VehicleDocuments {
  vin: string
  engineNumber: string
  color: string
  registrationDate: string
  manufacturingDate: string
  ownerCount: number | null
  rto: string
  insuranceType: string
  insuranceExpiry: string
  hypothecation: boolean
  financer: string
  roadTaxValidity: string
  pucExpiry: string
}

export interface ObdCode {
  id: string
  code: string
  description: string
  status: 'active' | 'pending' | 'history'
}

export interface Remark {
  id: string
  sectionId: SectionId
  severity: RemarkSeverity
  text: string
  source: 'item' | 'damage' | 'tyre' | 'obd' | 'redflag' | 'manual'
}

export interface CategoryScore {
  sectionId: SectionId
  title: string
  score: number | null
  weight: number
  counts: { ok: number; minor: number; major: number; na: number; unanswered: number }
}

export interface ScoreSnapshot {
  overall: number | null
  verdict: Verdict | null
  categories: { sectionId: SectionId; score: number | null }[]
  redFlags: RedFlagKey[]
  minor: number
  major: number
  computedAt: string
}

/** A heading, note or photo block the inspector adds on the spot. */
export interface ExtraBlock {
  id: string
  sectionId: SectionId
  type: Exclude<FieldType, 'check'>
  /** Heading text, note title or photo caption. */
  title: string
  text: string
  photoIds: string[]
  createdAt: string
}

export interface Inspection {
  extras?: ExtraBlock[]
  id: string
  bookingId: string
  reportId: string
  status: InspectionStatus
  inspectorId: string
  template: ChecklistTemplate
  documents: Partial<VehicleDocuments>
  obdScanDone: boolean | null
  obdCodes: ObdCode[]
  inspectorSummary: string
  adminSummary: string
  remarksOverride: Remark[] | null
  score: ScoreSnapshot | null
  progress: number
  submissionCount: number
  startedAt?: string
  submittedAt?: string
  approvedAt?: string
  sentBackAt?: string
  sentBackComment?: string
  sentBackSections?: SectionId[]
  createdAt: string
  updatedAt: string
}

export interface InspectionItemResult {
  id: string
  inspectionId: string
  itemId: string
  status: ItemStatus | null
  defects: DefectType[]
  note: string
  measurement: number | null
  photoIds: string[]
  adminComment?: string
  updatedAt: string
}

export interface DamageRecord {
  id: string
  inspectionId: string
  panel: PanelId
  type: DamageType
  severity: Severity
  paintMicrons: number | null
  note: string
  photoIds: string[]
  createdAt: string
  updatedAt: string
}

export interface TyreRecord {
  id: string
  inspectionId: string
  position: TyrePosition
  brand: string
  size: string
  dot: string
  treadMm: number | null
  pressurePsi: number | null
  visual: TyreVisual
  photoId: string | null
  note: string
  updatedAt: string
}

export type PhotoKind = 'mandatory' | 'item' | 'damage' | 'tyre'

export interface Photograph {
  id: string
  inspectionId: string
  kind: PhotoKind
  slotId?: string
  refId?: string
  caption: string
  blob?: Blob
  demo?: boolean
  width: number
  height: number
  createdAt: string
}

export interface ReviewComment {
  id: string
  inspectionId: string
  target: 'general' | 'item' | 'section'
  sectionId?: SectionId
  itemId?: string
  text: string
  authorName: string
  round: number
  createdAt: string
}

export interface StatusHistoryEntry {
  id: string
  inspectionId: string
  from: InspectionStatus | null
  to: InspectionStatus
  byName: string
  byRole: Role
  at: string
  note?: string
}

export interface AppSettings {
  id: 'app'
  company: {
    name: string
    tagline: string
    address: string
    phone: string
    email: string
    website: string
    logo: string | null
  }
  branding: {
    primary: string
    accent: string
    reportLogo: string | null
  }
  thresholds: {
    paint: { originalMax: number; repaintMax: number }
    tread: { newMm: number; attentionBelow: number; replaceBelow: number }
    scoring: { ok: number; minor: number; major: number; recommendedMin: number; repairsMin: number; maxMajorForRecommended: number }
    redFlags: Record<RedFlagKey, boolean>
  }
  report: {
    disclaimer: string
    terms: string
    footer: string
  }
  updatedAt: string
}

export interface ReportMetadata {
  id: string
  reportId: string
  publishedAt: string
  publishedBy: string
  version: number
}

export interface InspectionSummary {
  inspection: Inspection
  booking: Booking
  inspector: Inspector | undefined
}

export interface InspectionBundle {
  inspection: Inspection
  booking: Booking
  inspector: Inspector | undefined
  items: Record<string, InspectionItemResult>
  damage: DamageRecord[]
  tyres: TyreRecord[]
  photos: Photograph[]
  comments: ReviewComment[]
  history: StatusHistoryEntry[]
  report: ReportMetadata | undefined
}

export interface Session {
  userId: string
  name: string
  email: string
  role: Role
  title: string
  inspectorId?: string
}
