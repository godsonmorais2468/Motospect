import { CAR_CATEGORY } from '@/data/defaultCategories'
import { computeScore } from '@/services/scoringService'
import { drawStamp } from '@/services/imageService'
import { isApplicable, isCheck, snapshotOf } from '@/services/templateService'
import type { AppSettings, DamageRecord, InspectionBundle, InspectionItemResult, ObdCode, Photograph, TyrePosition, TyreRecord } from '@/types'

/**
 * PROTOTYPE SWITCH. While true, every report that is previewed, downloaded or shared is the
 * sample below, whichever inspection it was opened from. Nothing saved is touched. Set to
 * false to print real inspections again.
 */
export const SAMPLE_REPORT = true

export const SAMPLE_NOTICE = 'Prototype: the report below is a sample with made-up customer details and photographs of a sample car, not this vehicle.'

const ID = 'sample'
const REPORT_ID = 'MS-SAMPLE-0001'
const REGISTRATION = 'XX XX XXXX' // masked, as the number plates in the photographs are
const INSPECTOR = 'Sample Inspector'
const AT = '2026-12-01T05:00:00.000Z'

/* Photographs of one car in public/sample/ (where they come from: PHOTOS.md). */
const EXTERIOR = [
  ['front_left', 'front-right', 'Front-right angle'], // the first slot is also the cover picture
  ['front', 'front', 'Front view'],
  ['front_right', 'front-left', 'Front-left angle'],
  ['right', 'right-side', 'Right side'],
  ['rear_right', 'rear-right', 'Rear-right quarter'],
  ['rear', 'rear', 'Rear view'],
  ['rear_left', 'rear-left', 'Rear-left quarter'],
  ['left', 'left-side', 'Left side'],
] as const

const DAMAGE: { panel: DamageRecord['panel']; type: DamageRecord['type']; pictures: string[]; microns?: number; note: string }[] = [
  { panel: 'front_bumper', type: 'scratch', pictures: ['bumper-front'], note: 'Scratches beside the fog lamp and along the lower edge' },
  { panel: 'rear_bumper', type: 'scratch', pictures: ['bumper-rear'], note: 'Long scratch across the bumper' },
  { panel: 'rear_right_door', type: 'scratch', pictures: ['door-rear-right', 'paint-door-rear-right'], note: 'Repainted, with a fine scratch above the wheel arch' },
  { panel: 'front_left_door', type: 'repaint', pictures: ['paint-door-front-left'], note: 'Paint thickness shows a repaint' },
  { panel: 'rear_left_door', type: 'repaint', pictures: ['paint-door-rear-left'], note: 'Paint thickness shows a repaint' },
  { panel: 'right_quarter', type: 'repaint', pictures: [], microns: 492, note: 'Repainted quarter panel' },
  { panel: 'left_quarter', type: 'repaint', pictures: [], microns: 233, note: 'Repainted quarter panel' },
]

/** The photographs printed under each heading of the report: checklist heads and the other chapters. */
const CHAPTERS: Record<string, [file: string, caption: string][]> = {
  record: [
    ['right-side', 'Vehicle as presented'],
    ['rear-left', 'Rear-left quarter'],
  ],
  findings: [
    ['bumper-front', 'Front bumper'],
    ['cluster-warning', 'Warning lamp on the cluster'],
  ],
  documents: [['front', 'Vehicle checked against its papers']],
  body: [
    ['paint-right-quarter', 'Right quarter panel: paint reading'],
    ['paint-left-quarter', 'Left quarter panel: paint reading'],
  ],
  exterior: [
    ['windshield', 'Front windshield'],
    ['roof-glass', 'Sunroof glass'],
    ['fuel-lid', 'Fuel lid'],
  ],
  interior: [
    ['dashboard', 'Dashboard'],
    ['interior', 'Front seats'],
    ['door-trim', 'Door trim'],
    ['gear', 'Gear selector'],
    ['pedals', 'Pedals and floor'],
    ['ac', 'AC cooling'],
  ],
  electrical: [
    ['odometer', 'Instrument cluster'],
    ['navigation', 'Navigation screen'],
    ['sunroof', 'Sunroof operation'],
  ],
  engine: [['engine', 'Engine compartment']],
  lights: [
    ['front', 'Head lamps'],
    ['rear', 'Tail lamps'],
  ],
  chassis: [['underbody-front', 'Suspension and underside']],
  roadtest: [['road-test', 'Road test reading']],
  underbody: [
    ['underbody-rear', 'Rear underbody'],
    ['underbody-side', 'Underbody'],
  ],
  obd: [['obd', 'Fault codes read from the car']],
  final: [
    ['toolkit', 'Toolkit and jack'],
    ['boot', 'Boot'],
  ],
  declaration: [['front-right', 'Inspected vehicle']],
}

/** Checkpoints that are not simply "good", by checklist id. */
const FLAGGED: Record<string, { status: 'minor' | 'major'; note: string; pictures?: string[] }> = {
  'body-spot-welds': { status: 'minor', note: 'Left quarter panel punches show repair', pictures: ['punches'] },
  'ext-orvm-l': { status: 'minor', note: 'Scratch on the mirror cover', pictures: ['mirror'] },
  'ele-warning-lights': { status: 'major', note: 'Warning lamps stay on after start', pictures: ['cluster-warning'] },
  'ele-rear-wiper': { status: 'minor', note: 'Rear wiper needs replacement' },
  'eng-oil-level': { status: 'major', note: 'Engine oil due for change', pictures: ['engine-oil'] },
  'tyr-wear-pattern': { status: 'major', note: 'Both rear tyres worn out', pictures: ['tyre-wear-right', 'tyre-wear-left'] },
}

const TYRES: [position: TyrePosition, picture: string, treadMm: number][] = [
  ['front_left', 'tyre-front-left', 5.5],
  ['front_right', 'tyre-front-right', 5.5],
  ['rear_left', 'tyre-rear-left', 2.3],
  ['rear_right', 'tyre-rear-right', 2.3],
  ['spare', 'spare', 5.8],
]

const OBD: [code: string, description: string, status: ObdCode['status']][] = [
  ['P0401', 'Exhaust gas recirculation system: insufficient flow detected', 'active'],
  ['P0403', 'Exhaust gas recirculation: circuit malfunction', 'active'],
  ['P2405', 'Evaporative emission leak detection pump: sense circuit low', 'pending'],
]

const READINGS: Record<string, number> = { microns: 108, volts: 12.6, celsius: 8, mm: 6.2, percent: 92, psi: 33, km: 31556 }

/** The picture with the app's stamp burnt in, as a captured inspection photo carries it. */
async function stamped(name: string, appName: string): Promise<Blob> {
  const response = await fetch(`/sample/${name}.webp`)
  if (!response.ok) throw new Error(`Sample picture ${name} is missing`)
  const bitmap = await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  drawStamp(ctx, canvas.width, canvas.height, { appName, inspector: INSPECTOR, inspectionId: REPORT_ID, registration: REGISTRATION }, new Date(AT))
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image encoding failed'))), 'image/jpeg', 0.84))
}

let cache: { appName: string; blobs: Promise<Map<string, Blob>> } | null = null

function pictures(appName: string) {
  if (cache?.appName !== appName) {
    const names = new Set<string>([
      ...EXTERIOR.map((e) => e[1]),
      ...DAMAGE.flatMap((d) => d.pictures),
      ...Object.values(CHAPTERS).flatMap((list) => list.map(([file]) => file)),
      ...Object.values(FLAGGED).flatMap((f) => f.pictures ?? []),
      ...TYRES.map((t) => t[1]),
    ])
    const blobs = Promise.all([...names].map(async (n) => [n, await stamped(n, appName)] as const)).then((all) => new Map(all))
    blobs.catch(() => (cache = null)) // try again next time
    cache = { appName, blobs }
  }
  return cache.blobs
}

export interface Sample {
  bundle: InspectionBundle
  /** Photographs to print under each chapter heading. */
  chapterPhotos: Record<string, { id: string; caption: string }[]>
}

/** One made-up inspection around photographs of a luxury car. */
export async function sampleReport(settings: AppSettings): Promise<Sample> {
  // the stamp's lettering must have arrived before it is drawn into the pictures
  await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 20px 'Plus Jakarta Sans Variable'`))).catch(() => undefined)
  const blobs = await pictures(settings.company.name)

  // each file is one photograph, however often it is printed, so the PDF holds it only once
  const photos = new Map<string, Photograph>()
  const photo = (name: string, caption: string, extra: Partial<Photograph> = {}): Photograph => {
    const existing = photos.get(name)
    if (existing) return existing
    const made: Photograph = { id: `${ID}_${name}`, inspectionId: ID, kind: 'item', caption, blob: blobs.get(name), width: 1000, height: 750, createdAt: AT, ...extra }
    photos.set(name, made)
    return made
  }

  const template = snapshotOf(CAR_CATEGORY)
  template.photoSlots = EXTERIOR.map(([id, , label]) => ({ id, label, hint: '', group: 'Exterior angles', required: true }))
  for (const [slot, name, label] of EXTERIOR) photo(name, label, { kind: 'mandatory', slotId: slot })

  const items: InspectionBundle['items'] = {}
  for (const item of template.items) {
    if (!isCheck(item) || !isApplicable(item, 'diesel', 'automatic')) continue
    const flag = FLAGGED[item.id]
    const own = (flag?.pictures ?? []).map((name) => photo(name, item.label, { refId: item.id }).id)
    const result: InspectionItemResult = {
      id: `${ID}:${item.id}`,
      inspectionId: ID,
      itemId: item.id,
      status: flag?.status ?? 'ok',
      defects: [],
      note: flag?.note ?? '',
      measurement: READINGS[item.measurementType] ?? null,
      photoIds: own,
      updatedAt: AT,
    }
    items[item.id] = result
  }

  const damage: DamageRecord[] = DAMAGE.map(({ panel, type, pictures: files, microns, note }) => ({
    id: `${ID}_${panel}`,
    inspectionId: ID,
    panel,
    type,
    severity: 'minor',
    paintMicrons: microns ?? null,
    note,
    photoIds: files.map((name) => photo(name, note, { kind: 'damage', refId: panel }).id),
    createdAt: AT,
    updatedAt: AT,
  }))

  const tyres: TyreRecord[] = TYRES.map(([position, picture, treadMm]) => ({
    id: `${ID}:${position}`,
    inspectionId: ID,
    position,
    brand: 'Pirelli',
    size: '225/50 R18',
    dot: '1225',
    treadMm,
    pressurePsi: 34,
    visual: 'good',
    photoId: photo(picture, 'Tyre', { kind: 'tyre', refId: position }).id,
    note: '',
    updatedAt: AT,
  }))

  const chapterPhotos = Object.fromEntries(Object.entries(CHAPTERS).map(([key, list]) => [key, list.map(([name, caption]) => ({ id: photo(name, caption).id, caption }))]))

  const obdCodes: ObdCode[] = OBD.map(([code, description, status]) => ({ id: `${ID}_${code}`, code, description, status }))

  const bundle: InspectionBundle = {
    inspection: {
      id: ID,
      bookingId: ID,
      reportId: REPORT_ID,
      status: 'approved',
      inspectorId: ID,
      template,
      documents: {
        vin: 'SAMPLE00000000001',
        engineNumber: 'SAMPLE-ENG-01',
        color: 'Alpine White',
        registrationDate: '2018-09-04',
        manufacturingDate: '2018-04',
        ownerCount: 1,
        rto: 'Sample RTO',
        insuranceType: 'Comprehensive',
        insuranceExpiry: '2027-03-17',
        hypothecation: false,
        financer: '',
        roadTaxValidity: '2033-09-03',
        pucExpiry: '2027-03-17',
      },
      obdScanDone: true,
      obdCodes,
      inspectorSummary: 'Drives well. Needs both rear tyres, an engine oil change and a check of the warning lamps and stored fault codes. Cosmetic work: repainted panels and light scratches.',
      adminSummary: '',
      remarksOverride: null,
      score: null,
      progress: 100,
      submissionCount: 1,
      startedAt: AT,
      submittedAt: AT,
      approvedAt: AT,
      createdAt: AT,
      updatedAt: AT,
    },
    booking: {
      id: ID,
      reportId: REPORT_ID,
      customer: { name: 'Sample Customer', phone: '+91 00000 00000', email: '', location: 'Sample location', mapsUrl: '' },
      vehicle: { registration: REGISTRATION, make: 'BMW', model: 'X1', variant: '2.0 sDrive20d', year: 2018, fuel: 'diesel', transmission: 'automatic', odometer: 31556, color: 'Alpine White' },
      appointmentDate: '2026-12-01',
      appointmentTime: '10:30',
      inspectorId: ID,
      categoryId: template.categoryId,
      notes: '',
      createdAt: AT,
      createdBy: 'Sample',
    },
    inspector: { id: ID, name: INSPECTOR, email: '', phone: '+91 00000 00000', employeeId: 'MS-INS-0000', city: 'Kochi', status: 'active', joinedAt: AT },
    items,
    damage,
    tyres,
    photos: [...photos.values()],
    comments: [],
    history: [],
    report: { id: ID, reportId: REPORT_ID, publishedAt: AT, publishedBy: 'Sample', version: 1 },
  }

  const score = computeScore({ template, fuel: 'diesel', transmission: 'automatic', items, damage, tyres, obdScanDone: true, obdCodes, thresholds: settings.thresholds })
  bundle.inspection.score = {
    // set by hand so the sample reads as the car with work to be done that its findings describe
    overall: 7.8,
    verdict: 'repairs',
    categories: score.categories.map((c) => ({ sectionId: c.sectionId, score: c.score })),
    redFlags: score.redFlags,
    minor: score.minor,
    major: score.major,
    computedAt: AT,
  }
  return { bundle, chapterPhotos }
}
