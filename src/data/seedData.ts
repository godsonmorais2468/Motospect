import { db } from '@/database/db'
import { DEFAULT_SETTINGS } from '@/data/defaultSettings'
import { OBD_DICTIONARY, PANELS, TYRE_POSITIONS } from '@/data/catalog'
import { DEFAULT_CATEGORIES } from '@/data/defaultCategories'
import { computeScore, toSnapshot } from '@/services/scoringService'
import { applicableItems, headOfKind, headsOf, snapshotOf } from '@/services/templateService'
import type {
  Booking,
  DamageRecord,
  DamageType,
  DefectType,
  FuelType,
  Inspection,
  InspectionItemResult,
  InspectionStatus,
  Inspector,
  ObdCode,
  Photograph,
  ReportMetadata,
  ReviewComment,
  StatusHistoryEntry,
  TransmissionType,
  TyreRecord,
  TyreVisual,
  User,
} from '@/types'
import { addDays, formatRegistration, mapsUrlFor, toDateKey } from '@/utils/format'

const SEED_VERSION = '2026.11-r6'

/* ---------- deterministic random ---------- */
function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
let rand = mulberry32(20261127)
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]
const between = (min: number, max: number, digits = 0) => {
  const v = min + rand() * (max - min)
  const f = 10 ** digits
  return Math.round(v * f) / f
}
const chance = (p: number) => rand() < p

/* ---------- reference data ---------- */
const INSPECTORS: Omit<Inspector, 'joinedAt'>[] = [
  { id: 'ins_arjun', name: 'Unnikrishnan M G', email: 'inspector@motospect.demo', phone: '+91 98470 21842', employeeId: 'MS-INS-1042', city: 'Kochi', status: 'active', photo: null },
  { id: 'ins_rahul', name: 'Rahul Nair', email: 'rahul.nair@motospect.demo', phone: '+91 98950 33017', employeeId: 'MS-INS-1043', city: 'Kochi', status: 'active', photo: null },
  { id: 'ins_priya', name: 'Priya Sharma', email: 'priya.sharma@motospect.demo', phone: '+91 97456 70221', employeeId: 'MS-INS-1051', city: 'Thrissur', status: 'active', photo: null },
  { id: 'ins_faizal', name: 'Faizal Rahman', email: 'faizal.rahman@motospect.demo', phone: '+91 96330 18490', employeeId: 'MS-INS-1058', city: 'Kozhikode', status: 'active', photo: null },
  { id: 'ins_vinod', name: 'Vinod Kumar', email: 'vinod.kumar@motospect.demo', phone: '+91 94470 55613', employeeId: 'MS-INS-1031', city: 'Thiruvananthapuram', status: 'inactive', photo: null },
]

interface SeedVehicle {
  make: string
  model: string
  variant: string
  year: number
  fuel: FuelType
  transmission: TransmissionType
  color: string
  reg: string
  odometer: number
  vin: string
  engine: string
  tyre: string
}

/** A number plate and chassis number shown covered. */
const MASKED_PLATE = 'XX XX XXXX'
const MASKED_VIN = 'WBAXX000000'

const VEHICLES: SeedVehicle[] = [
  { make: 'Mercedes-Benz', model: 'C-Class', variant: 'C 220d Progressive', year: 2021, fuel: 'diesel', transmission: 'automatic', color: 'Polar White', reg: 'KL07CU4512', odometer: 48210, vin: 'MALC381CLMM', engine: 'D4FE', tyre: '215/60 R17' },
  { make: 'BMW', model: '4 Series', variant: '430i M Sport', year: 2020, fuel: 'petrol', transmission: 'manual', color: 'Solid Fire Red', reg: 'KL39K7721', odometer: 41876, vin: 'MA3ZFDE1SL', engine: 'K12MN', tyre: '185/65 R15' },
  { make: 'Audi', model: 'A6', variant: '45 TFSI Premium', year: 2022, fuel: 'petrol', transmission: 'automatic', color: 'Platinum White Pearl', reg: 'KL07CY9035', odometer: 22640, vin: 'MAKGM6630NN', engine: 'L15ZF', tyre: '185/55 R16' },
  { make: 'Land Rover', model: 'Range Rover Sport', variant: 'HSE 3.0 Diesel', year: 2019, fuel: 'diesel', transmission: 'automatic', color: 'Silver Metallic', reg: 'KL08BN6620', odometer: 96420, vin: 'MBJJB3FS10', engine: '2GDFTV', tyre: '215/55 R17' },
  { make: 'BMW', model: 'X5', variant: 'xDrive30d xLine', year: 2022, fuel: 'diesel', transmission: 'automatic', color: 'Midnight Black', reg: 'KL41R2200', odometer: 38950, vin: 'MA1NE2W2XN', engine: 'MHAWK22', tyre: '235/60 R18' },
  { make: 'Porsche', model: 'Macan', variant: 'Electric 4', year: 2023, fuel: 'electric', transmission: 'automatic', color: 'Intensi-Teal', reg: 'KL07DA3144', odometer: 18320, vin: 'MAT6312EVP', engine: 'PMSM8E', tyre: '215/60 R16' },
  { make: 'Volvo', model: 'XC60', variant: 'B5 Momentum', year: 2021, fuel: 'diesel', transmission: 'manual', color: 'Gravity Grey', reg: 'KL17S6609', odometer: 57210, vin: 'MZBEN813LM', engine: 'D4FE', tyre: '215/60 R17' },
  { make: 'BMW', model: 'X1', variant: 'sDrive20d xLine', year: 2018, fuel: 'diesel', transmission: 'automatic', color: 'Alpine White', reg: MASKED_PLATE, odometer: 33250, vin: MASKED_VIN, engine: 'B47C20B', tyre: '225/50 R18' },
  { make: 'Porsche', model: 'Macan', variant: 'S', year: 2022, fuel: 'petrol', transmission: 'automatic', color: 'Tornado Red', reg: 'KL01CD5521', odometer: 26780, vin: 'TMBJR7NJ2N', engine: 'DPCA', tyre: '205/55 R17' },
  { make: 'BMW', model: '6 Series', variant: '630i M Sport', year: 2023, fuel: 'petrol', transmission: 'automatic', color: 'Wild Cherry Red', reg: 'KL07DB1290', odometer: 14520, vin: 'WVWZZZCSZP', engine: 'DPCA', tyre: '205/55 R16' },
  { make: 'Porsche', model: '911', variant: 'Carrera S', year: 2022, fuel: 'petrol', transmission: 'manual', color: 'Nexa Blue', reg: 'KL08BZ4410', odometer: 29875, vin: 'MA3EWDE1SN', engine: 'K12N', tyre: '195/55 R16' },
  { make: 'Audi', model: 'Q7', variant: '45 TDI Technology', year: 2020, fuel: 'diesel', transmission: 'automatic', color: 'Attitude Black', reg: 'KL11BK8008', odometer: 71240, vin: 'MBJAA3GS30', engine: '1GDFTV', tyre: '265/60 R18' },
  { make: 'Jaguar', model: 'XF', variant: '2.0 Prestige', year: 2021, fuel: 'petrol', transmission: 'manual', color: 'Glaze Red', reg: 'KL07CS2786', odometer: 44610, vin: 'MZ7A1AS20M', engine: '15S4C', tyre: '215/55 R18' },
  { make: 'Volvo', model: 'XC60', variant: 'D5 Inscription', year: 2022, fuel: 'diesel', transmission: 'automatic', color: 'Oberon Black', reg: 'KL39N1442', odometer: 35190, vin: 'MAT6278HCN', engine: 'KRYOTEC2', tyre: '235/60 R18' },
  { make: 'Lexus', model: 'IS', variant: '300 F Sport', year: 2021, fuel: 'petrol', transmission: 'manual', color: 'Typhoon Silver', reg: 'KL07CR6631', odometer: 33402, vin: 'MALBB51BLM', engine: 'G4LA', tyre: '195/55 R16' },
  { make: 'Mercedes-Benz', model: 'C-Class', variant: 'C 200 Avantgarde', year: 2022, fuel: 'cng', transmission: 'manual', color: 'Pearl Arctic White', reg: 'KL41P9055', odometer: 52880, vin: 'MA3BNC72SN', engine: 'K15C', tyre: '185/65 R15' },
  { make: 'BMW', model: 'M4', variant: 'Competition', year: 2019, fuel: 'petrol', transmission: 'manual', color: 'Golden Brown Metallic', reg: 'KL08BF3127', odometer: 61450, vin: 'MAKDG1830KN', engine: 'L12B3', tyre: '175/65 R15' },
  { make: 'Mercedes-Benz', model: 'C-Class', variant: 'C 220d Progressive', year: 2019, fuel: 'diesel', transmission: 'automatic', color: 'Obsidian Black', reg: 'KA03NG4471', odometer: 58830, vin: 'WDDWF4KB0K', engine: 'OM654', tyre: '225/50 R17' },
  { make: 'Lexus', model: 'IS', variant: '300h Luxury', year: 2023, fuel: 'hybrid', transmission: 'automatic', color: 'Cave Black', reg: 'KL07DC7780', odometer: 16940, vin: 'MBJB3YM1XP', engine: 'M15DFXE', tyre: '215/60 R17' },
  { make: 'Mercedes-AMG', model: 'C 63', variant: 'S', year: 2022, fuel: 'petrol', transmission: 'automatic', color: 'Caspian Blue', reg: 'TN09CK2381', odometer: 27310, vin: 'MEEBRE4E1N', engine: 'HR10DET', tyre: '195/60 R16' },
  { make: 'Porsche', model: '911', variant: 'Carrera', year: 2021, fuel: 'petrol', transmission: 'manual', color: 'Denim Blue', reg: 'KL01CA8815', odometer: 39060, vin: 'MALBM51RLM', engine: 'G3LE', tyre: '215/60 R16' },
  { make: 'Land Rover', model: 'Range Rover Sport', variant: 'SE 3.0 Diesel', year: 2021, fuel: 'diesel', transmission: 'manual', color: 'Red Rage', reg: 'KL17T4404', odometer: 46720, vin: 'MA1TA2NHXM', engine: 'MHAWK130', tyre: '255/65 R18' },
  { make: 'BMW', model: 'X5', variant: 'xDrive30d', year: 2023, fuel: 'diesel', transmission: 'automatic', color: 'Imperial Blue', reg: 'KL07DD5102', odometer: 21480, vin: 'MZBKR8B3XP', engine: 'D4FE', tyre: '205/65 R16' },
  { make: 'Audi', model: 'Q7', variant: '55 TFSI', year: 2020, fuel: 'petrol', transmission: 'automatic', color: 'Glacier White', reg: 'MH12SK7307', odometer: 42690, vin: 'WAUZZZF30L', engine: 'DKTA', tyre: '235/55 R18' },
]

const CUSTOMERS = [
  ['Anoop Krishnan', 'Edappally, Kochi'],
  ['Meera Pillai', 'Kakkanad, Kochi'],
  ['Thomas Varghese', 'Vyttila, Kochi'],
  ['Fathima Rahman', 'Palarivattom, Kochi'],
  ['Sanjay Iyer', 'Thrissur Round, Thrissur'],
  ['Deepa Menon', 'Aluva, Ernakulam'],
  ['Rohit Kurian', 'Kaloor, Kochi'],
  ['Aisha Siddique', 'Fort Kochi, Kochi'],
  ['Vivek Raghavan', 'Tripunithura, Ernakulam'],
  ['Lakshmi Nair', 'MG Road, Kochi'],
  ['Joseph Mathew', 'Kazhakkoottam, Thiruvananthapuram'],
  ['Nidhi Agarwal', 'Panampilly Nagar, Kochi'],
  ['Ravi Shankar', 'Beach Road, Kozhikode'],
  ['Sneha George', 'Kadavanthra, Kochi'],
  ['Abdul Kareem', 'Perumbavoor, Ernakulam'],
  ['Kavya Suresh', 'Muvattupuzha, Ernakulam'],
  ['Manoj Pillai', 'Ollur, Thrissur'],
  ['Divya Thomas', 'Angamaly, Ernakulam'],
  ['Harish Kumar', 'Whitefield, Bengaluru'],
  ['Ann Mary Jose', 'Kottayam Town, Kottayam'],
  ['Prakash Rao', 'Guindy, Chennai'],
  ['Shreya Das', 'Marine Drive, Kochi'],
  ['Gokul Das', 'Chalakudy, Thrissur'],
  ['Neha Kapoor', 'Baner, Pune'],
] as const

const RTO: Record<string, string> = {
  KL07: 'RTO Ernakulam', KL39: 'SRTO Tripunithura', KL08: 'RTO Thrissur', KL41: 'SRTO Aluva', KL17: 'RTO Muvattupuzha',
  KL01: 'RTO Thiruvananthapuram', KL11: 'RTO Kozhikode', TN09: 'RTO Chennai (West)', KA03: 'RTO Bengaluru (East)',
  MH12: 'RTO Pune',
}

type Quality = 'excellent' | 'good' | 'fair' | 'poor' | 'flood'
type CategoryKey = 'car' | 'bus' | 'bike'
type Spec = [vehicle: number, customer: number, inspector: number, status: InspectionStatus, dayOffset: number, time: string, quality: Quality, category?: CategoryKey]

const CATEGORY_ID: Record<CategoryKey, string> = { car: 'cat_car', bus: 'cat_bus', bike: 'cat_two_wheeler' }
const categoryTemplate = (key: CategoryKey) => snapshotOf(DEFAULT_CATEGORIES.find((c) => c.id === CATEGORY_ID[key])!)

const BUSES: SeedVehicle[] = [
  { make: 'Volvo', model: 'B11R Coach', variant: '52-Seater', year: 2021, fuel: 'diesel', transmission: 'manual', color: 'White / Blue livery', reg: 'KL07BW1188', odometer: 184320, vin: 'MB1PBEFC8M', engine: 'H6CRS', tyre: '295/80 R22.5' },
  { make: 'Scania', model: 'Metrolink Coach', variant: '41-Seater AC', year: 2022, fuel: 'diesel', transmission: 'manual', color: 'Yellow school livery', reg: 'KL41S0712', odometer: 96540, vin: 'MAT4461BSN', engine: 'TATA5L', tyre: '275/80 R22.5' },
]

const BIKES: SeedVehicle[] = [
  { make: 'Harley-Davidson', model: 'Breakout', variant: '117', year: 2022, fuel: 'petrol', transmission: 'manual', color: 'Marsh Grey', reg: 'KL07DE2210', odometer: 14820, vin: 'ME3U3S5C1N', engine: 'J1D5', tyre: '100/90-19' },
  { make: 'Ducati', model: 'SuperSport', variant: '950 S', year: 2023, fuel: 'petrol', transmission: 'manual', color: 'Space Grey', reg: 'KL39P4471', odometer: 9310, vin: 'MD9AT45XP3', engine: 'PMSM54', tyre: '90/90-12' },
]

const VEHICLE_LIST: Record<CategoryKey, SeedVehicle[]> = { car: [], bus: BUSES, bike: BIKES }

const SPECS: Spec[] = [
  [3, 0, 1, 'approved', -86, '10:30', 'fair'],
  [1, 1, 0, 'approved', -78, '11:00', 'good'],
  [16, 2, 2, 'approved', -70, '15:00', 'poor'],
  [11, 3, 1, 'approved', -63, '09:30', 'good'],
  [12, 4, 3, 'approved', -55, '12:00', 'fair'],
  [20, 5, 0, 'approved', -47, '16:30', 'excellent'],
  [17, 6, 1, 'approved', -40, '10:00', 'flood'],
  [7, 7, 0, 'approved', -33, '14:15', 'fair'],
  [9, 8, 2, 'approved', -26, '11:45', 'excellent'],
  [14, 9, 0, 'approved', -19, '17:00', 'good'],
  [21, 10, 3, 'approved', -12, '10:15', 'poor'],
  [2, 11, 1, 'approved', -6, '13:30', 'good'],
  [5, 12, 0, 'approved', -3, '09:45', 'excellent'],
  [0, 13, 0, 'submitted', -2, '11:00', 'good'],
  [13, 14, 2, 'submitted', -1, '15:30', 'poor'],
  [23, 15, 1, 'submitted', -1, '12:15', 'good'],
  [6, 16, 0, 'sent_back', -2, '16:00', 'fair'],
  [4, 17, 0, 'in_progress', 0, '09:30', 'good'],
  [18, 18, 1, 'in_progress', 0, '10:30', 'excellent'],
  [8, 19, 0, 'assigned', 0, '16:30', 'good'],
  [22, 20, 2, 'assigned', 0, '11:30', 'good'],
  [15, 21, 0, 'assigned', 1, '10:00', 'good'],
  [10, 22, 3, 'assigned', 1, '14:00', 'good'],
  [19, 23, 1, 'assigned', 2, '12:30', 'good'],
]

const SECTION_DEFECTS: Record<string, DefectType[]> = {
  documents: ['missing', 'other'],
  body: ['repaint', 'dent', 'rust'],
  exterior: ['scratch', 'crack', 'loose'],
  interior: ['wear', 'loose', 'other'],
  electrical: ['other', 'loose'],
  engine: ['leakage', 'noise', 'wear'],
  lights: ['crack', 'other'],
  tyres: ['wear'],
  chassis: ['noise', 'wear', 'leakage'],
  roadtest: ['noise', 'other'],
  underbody: ['rust', 'leakage', 'loose'],
  obd: ['other'],
  final: ['missing'],
}

/** Picks a defect that makes sense for the checkpoint so seeded remarks read naturally. */
const ITEM_DEFECT_RULES: [RegExp, DefectType[]][] = [
  [/noise|tappet|rattle|squeak|vibration|knock/i, ['noise']],
  [/leak|seepage|fluid|sump|differential/i, ['leakage']],
  [/rust|corrosion|floor|rails|sill|silencer|exhaust|heat shield/i, ['rust']],
  [/glass|windshield|windscreen|lamp|light|mirror|lens/i, ['crack', 'scratch']],
  [/seat|upholster|pad|carpet|mat|headliner|steering wheel|pedal|knob|tyre|tire|brake|belt|wiper|bush|clutch/i, ['wear']],
  [/pillar|panel|roof|apron|member|boot|bonnet|door|bumper/i, ['repaint', 'dent']],
  [/kit|manual|booklet|toolkit|jack|key|triangle|accessor/i, ['missing']],
  [/handle|trim|clad|grille|badge|console|glovebox|visor|rail|latch|strut/i, ['loose', 'scratch']],
]

function defectForItem(label: string, section: string): DefectType {
  for (const [re, options] of ITEM_DEFECT_RULES) if (re.test(label)) return pick(options)
  return section === 'electrical' || section === 'obd' || section === 'roadtest' || section === 'engine' ? 'other' : pick(SECTION_DEFECTS[section] ?? ['wear', 'other'])
}

const NOTES: Record<DefectType, string[]> = {
  scratch: ['Light surface scratches, polishable', 'Scratch through clear coat, approx. 8 cm', 'Multiple swirl marks and scuffs'],
  dent: ['Small dent approx. 3 cm without paint crack', 'Shallow dent near lower edge'],
  rust: ['Surface rust at seam edges', 'Corrosion spots near drain holes'],
  crack: ['Hairline crack near mounting point', 'Stone-chip crack outside driver sight line'],
  wear: ['Wear beyond expected for odometer reading', 'Visible wear, replacement advised soon', 'Bolster wear and creasing'],
  leakage: ['Minor seepage, no active drip', 'Oil seepage at gasket joint', 'Damp residue around joint'],
  noise: ['Faint knock over uneven surfaces', 'Intermittent squeak at low speed', 'Whine audible under load'],
  repaint: ['Paint thickness above factory range', 'Shade variation visible in daylight'],
  loose: ['Fitment loose, clips need replacement', 'Rattles when operated'],
  missing: ['Not available with the vehicle', 'Missing at the time of inspection'],
  other: ['Intermittent operation observed', 'Requires diagnosis at authorised service centre'],
}

const PROFILE: Record<Quality, { minor: number; major: number; damage: [number, number]; tread: [number, number] }> = {
  excellent: { minor: 0.02, major: 0, damage: [0, 1], tread: [5.8, 7.6] },
  good: { minor: 0.055, major: 0.008, damage: [1, 2], tread: [4.2, 6.9] },
  fair: { minor: 0.12, major: 0.03, damage: [2, 3], tread: [2.9, 5.6] },
  poor: { minor: 0.2, major: 0.075, damage: [3, 5], tread: [1.9, 4.4] },
  flood: { minor: 0.12, major: 0.03, damage: [1, 2], tread: [3.8, 6] },
}

const INSPECTOR_SUMMARY: Record<Quality, string> = {
  excellent: 'Very well maintained vehicle. Original paint on most panels, clean cabin and healthy powertrain. No significant concerns observed.',
  good: 'Good overall condition with minor cosmetic wear consistent with age. Mechanical condition is healthy; routine service due.',
  fair: 'Average condition. Cosmetic repairs and some wear items noted. Budget for tyre and service work after purchase.',
  poor: 'Below-average condition with multiple repaired panels and worn consumables. Recommend negotiation based on repair estimate.',
  flood: 'Evidence of water ingress: silt under carpets, corrosion on seat rails and musty odour. Electrical faults stored in modules.',
}

const ADMIN_SUMMARY: Record<Quality, string> = {
  excellent: 'Reviewed and verified. Vehicle presents in excellent condition — recommended for purchase.',
  good: 'Reviewed and verified. Minor cosmetic items only — recommended at quoted price after scheduled service.',
  fair: 'Reviewed. Repairs required before ownership — factor reconditioning cost into the offer.',
  poor: 'Reviewed. Significant repair history and worn components — proceed only with a substantial price adjustment.',
  flood: 'Reviewed. Flood damage indicators confirmed with photographs and OBD data — not recommended.',
}

const VIN_CHARS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'
const vinFor = (prefix: string) => (prefix + Array.from({ length: 17 }, () => pick(VIN_CHARS.split(''))).join('')).slice(0, 17)

/* ---------- builders ---------- */

function demoPhoto(inspectionId: string, kind: Photograph['kind'], caption: string, extra: Partial<Photograph> = {}): Photograph {
  return {
    id: `ph_${inspectionId}_${kind}_${Math.floor(rand() * 1e9).toString(36)}`,
    inspectionId,
    kind,
    caption,
    demo: true,
    width: 1280,
    height: 960,
    createdAt: new Date().toISOString(),
    ...extra,
  }
}

function measurementFor(type: string, status: string, v: SeedVehicle): number | null {
  switch (type) {
    case 'microns':
      return status === 'minor' || status === 'major' ? between(185, 290) : between(92, 142)
    case 'volts':
      return between(12.3, 14.3, 1)
    case 'celsius':
      return status === 'ok' ? between(6, 10.5, 1) : between(13, 17, 1)
    case 'mm':
      return status === 'ok' ? between(5, 9, 1) : between(2.2, 3.5, 1)
    case 'percent':
      return between(88, 97)
    case 'km':
      return v.odometer
    default:
      return null
  }
}

interface Built {
  booking: Booking
  inspection: Inspection
  items: InspectionItemResult[]
  damage: DamageRecord[]
  tyres: TyreRecord[]
  photos: Photograph[]
  history: StatusHistoryEntry[]
  comments: ReviewComment[]
  report?: ReportMetadata
}

function buildInspection(spec: Spec, index: number, today: Date): Built {
  const [vi, ci, ii, status, dayOffset, time, quality, categoryKey = 'car'] = spec
  const v = categoryKey === 'car' ? VEHICLES[vi] : VEHICLE_LIST[categoryKey][vi]
  const template = categoryTemplate(categoryKey)
  const heads = headsOf(template)
  const [custName, location] = CUSTOMERS[ci]
  const inspector = INSPECTORS[ii]
  const id = `insp_seed_${String(index + 1).padStart(2, '0')}`
  const apptDate = addDays(today, dayOffset)
  const dateKey = toDateKey(apptDate)
  const [hh, mm] = time.split(':').map(Number)
  const apptAt = new Date(apptDate)
  apptAt.setHours(hh, mm, 0, 0)
  const createdAt = addDays(apptAt, -2).toISOString()
  const ym = `${String(apptDate.getFullYear()).slice(2)}${String(apptDate.getMonth() + 1).padStart(2, '0')}`
  const reportId = `MS-${ym}-${1001 + index}`

  const booking: Booking = {
    id,
    reportId,
    customer: {
      name: custName,
      phone: `+91 9${Math.floor(between(100000000, 999999999))}`.replace(/(\+91 \d{5})(\d{5})/, '$1 $2'),
      email: `${custName.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
      location,
      mapsUrl: mapsUrlFor(location),
    },
    vehicle: {
      registration: v.reg === MASKED_PLATE ? v.reg : formatRegistration(v.reg),
      make: v.make,
      model: v.model,
      variant: v.variant,
      year: v.year,
      fuel: v.fuel,
      transmission: v.transmission,
      odometer: v.odometer,
      color: v.color,
    },
    appointmentDate: dateKey,
    appointmentTime: time,
    inspectorId: inspector.id,
    categoryId: CATEGORY_ID[categoryKey],
    notes: index % 4 === 0 ? 'Customer prefers a call 30 minutes before arrival. Vehicle parked in basement level B1.' : index % 5 === 1 ? 'Pre-purchase inspection for a dealer stock vehicle. Collect service invoices if available.' : '',
    createdAt,
    createdBy: 'Marshal Garage',
  }

  const regCode = v.reg.slice(0, 4)
  const inspection: Inspection = {
    id,
    bookingId: id,
    reportId,
    status,
    inspectorId: inspector.id,
    template,
    documents: {
      color: v.color,
      vin: '',
      engineNumber: '',
      rto: RTO[regCode] ?? 'RTO',
    },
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

  const history: StatusHistoryEntry[] = [
    { id: `hist_${id}_0`, inspectionId: id, from: null, to: 'assigned', byName: 'Marshal Garage', byRole: 'admin', at: createdAt, note: 'Booking created and inspector assigned' },
  ]
  const built: Built = { booking, inspection, items: [], damage: [], tyres: [], photos: [], history, comments: [] }
  if (status === 'assigned') return built

  const startedAt = apptAt.toISOString()
  inspection.startedAt = startedAt
  history.push({ id: `hist_${id}_1`, inspectionId: id, from: 'assigned', to: 'in_progress', byName: inspector.name, byRole: 'inspector', at: startedAt, note: 'Inspection started' })

  const partial = status === 'in_progress'
  const doneSections = new Set(heads.slice(0, partial ? (quality === 'excellent' ? 3 : 6) : heads.length).map((s) => s.id))
  const damageHead = headOfKind(template, 'damage')
  const tyreHead = headOfKind(template, 'tyres')
  const obdHead = headOfKind(template, 'obd')
  const profile = PROFILE[quality]
  const at = new Date(apptAt.getTime() + 50 * 60000).toISOString()

  inspection.documents = {
    ...inspection.documents,
    vin: vinFor(v.vin),
    engineNumber: `${v.engine}${Math.floor(between(100000, 999999))}`,
    registrationDate: toDateKey(new Date(v.year, Math.floor(between(0, 11)), Math.floor(between(1, 28)))),
    manufacturingDate: `${['Jan', 'Mar', 'Apr', 'Jun', 'Aug', 'Oct', 'Nov'][Math.floor(rand() * 7)]} ${v.year}`,
    ownerCount: quality === 'excellent' ? 1 : Math.floor(between(1, 2.9)),
    insuranceType: pick(['Comprehensive', 'Zero depreciation', 'Comprehensive', 'Third party']),
    insuranceExpiry: toDateKey(addDays(today, Math.floor(between(30, 330)))),
    hypothecation: chance(0.3),
    financer: '',
    roadTaxValidity: regCode.startsWith('KL') ? 'One-time (15 years)' : 'Lifetime (OTT)',
    pucExpiry: toDateKey(addDays(today, Math.floor(between(20, 170)))),
  }
  if (inspection.documents.hypothecation) inspection.documents.financer = pick(['HDFC Bank', 'ICICI Bank', 'Federal Bank', 'Axis Bank', 'South Indian Bank'])

  for (const item of applicableItems(template, v.fuel, v.transmission)) {
    if (!doneSections.has(item.section)) continue
    let s: InspectionItemResult['status'] = 'ok'
    if (item.ifEquipped && chance(0.32)) s = 'na'
    else if (item.redFlag) s = 'ok'
    else if (chance(profile.major)) s = 'major'
    else if (chance(profile.minor)) s = 'minor'
    if (quality === 'flood' && ['body-flood', 'int-carpet', 'int-odour', 'ub-chassis-rust'].includes(item.id)) s = 'major'
    const defects: DefectType[] = []
    let note = ''
    const photoIds: string[] = []
    if (s === 'minor' || s === 'major') {
      const d = defectForItem(item.label, item.section)
      defects.push(d)
      note = pick(NOTES[d])
      if (item.section === 'documents' || item.id.includes('-doc-')) note = d === 'missing' ? 'Document not available at the time of inspection' : 'Details to be verified against RTO and insurer records'
      if (item.section === 'obd') note = 'Module reported intermittent communication during scan'
      if (item.id === 'body-flood') {
        defects.splice(0, 1, 'rust')
        note = 'Silt deposits under carpet, corrosion on seat rails and water line on door pads'
      }
      if (item.id === 'int-carpet' && quality === 'flood') note = 'Carpet damp underneath with silt residue'
      if (item.id === 'int-odour' && quality === 'flood') note = 'Strong musty odour despite cleaning'
      const ph = demoPhoto(id, 'item', item.label, { refId: item.id })
      built.photos.push(ph)
      photoIds.push(ph.id)
    }
    built.items.push({
      id: `${id}:${item.id}`,
      inspectionId: id,
      itemId: item.id,
      status: s,
      defects,
      note,
      measurement: item.measurementType !== 'none' && s !== 'na' ? measurementFor(item.measurementType, s, v) : null,
      photoIds,
      updatedAt: at,
    })
  }

  if (damageHead && doneSections.has(damageHead.id)) {
    const [dmin, dmax] = profile.damage
    const count = Math.floor(between(dmin, dmax + 0.99))
    const panels = [...PANELS].sort(() => rand() - 0.5).slice(0, count)
    for (const p of panels) {
      const type: DamageType =
        quality === 'poor' && chance(0.35) ? 'putty' : pick(['repaint', 'scratch', 'scratch', 'dent', 'repaint'] as DamageType[])
      const isPlastic = p.id.includes('bumper')
      const microns =
        isPlastic ? null : type === 'putty' ? between(340, 520) : type === 'repaint' ? between(185, 285) : between(98, 150)
      const severity = type === 'putty' || (type === 'dent' && chance(0.3)) ? 'major' : 'minor'
      const ph = demoPhoto(id, 'damage', `${p.label} — ${type}`, { refId: p.id })
      built.photos.push(ph)
      built.damage.push({
        id: `dmg_${id}_${p.id}`,
        inspectionId: id,
        panel: p.id,
        type,
        severity,
        paintMicrons: microns,
        note: type === 'scratch' ? pick(NOTES.scratch) : type === 'dent' ? pick(NOTES.dent) : type === 'putty' ? 'Excessive filler under paint, uneven surface in reflection' : 'Paint shade variation and orange peel texture',
        photoIds: [ph.id],
        createdAt: at,
        updatedAt: at,
      })
    }
  }

  if (tyreHead && (doneSections.has(tyreHead.id) || partial)) {
    const brand = pick(['MRF', 'Apollo', 'Michelin', 'Bridgestone', 'CEAT', 'Continental', 'Goodyear', 'Yokohama'])
    for (const pos of TYRE_POSITIONS) {
      if (partial && !doneSections.has(tyreHead.id) && pos.id !== 'front_left' && pos.id !== 'front_right') continue
      const tread = pos.id === 'spare' ? between(6.5, 8) : between(profile.tread[0], profile.tread[1], 1)
      const visual: TyreVisual = quality === 'poor' && pos.id === 'front_right' ? 'uneven_wear' : quality === 'fair' && pos.id === 'rear_left' && chance(0.5) ? 'cracks' : 'good'
      const ph = demoPhoto(id, 'tyre', `${pos.label} tyre`, { refId: pos.id })
      built.photos.push(ph)
      built.tyres.push({
        id: `${id}:${pos.id}`,
        inspectionId: id,
        position: pos.id,
        brand: pos.id === 'spare' && chance(0.4) ? pick(['MRF', 'Apollo', 'CEAT']) : brand,
        size: v.tyre,
        dot: `${String(Math.floor(between(1, 52))).padStart(2, '0')}${String(v.year + Math.floor(between(0, 2))).slice(2)}`,
        treadMm: tread,
        pressurePsi: Math.floor(between(29, 36)),
        visual,
        photoId: ph.id,
        note: '',
        updatedAt: at,
      })
    }
  }

  if (obdHead && doneSections.has(obdHead.id)) {
    inspection.obdScanDone = true
    const codes: string[] = []
    if (quality === 'flood') codes.push('U0121', 'B0001')
    else if (quality === 'poor') codes.push(v.fuel === 'diesel' ? 'P2002' : 'P0420', 'P0171')
    else if (quality === 'fair' && chance(0.6)) codes.push(v.fuel === 'diesel' ? 'P0401' : 'P0128')
    inspection.obdCodes = codes.map(
      (code, i): ObdCode => ({ id: `obd_${id}_${i}`, code, description: OBD_DICTIONARY[code] ?? '', status: i === 0 && quality !== 'fair' ? 'active' : quality === 'fair' ? 'history' : 'pending' }),
    )
  }

  const slots = partial ? template.photoSlots.slice(0, quality === 'excellent' ? 4 : 9) : template.photoSlots
  for (const slot of slots) built.photos.push(demoPhoto(id, 'mandatory', slot.label, { slotId: slot.id }))

  const score = computeScore({
    template,
    fuel: v.fuel,
    transmission: v.transmission,
    items: Object.fromEntries(built.items.map((r) => [r.itemId, r])),
    damage: built.damage,
    tyres: built.tyres,
    obdScanDone: inspection.obdScanDone,
    obdCodes: inspection.obdCodes,
    thresholds: DEFAULT_SETTINGS.thresholds,
  })

  if (partial) {
    inspection.progress = quality === 'excellent' ? 22 : 46
    inspection.updatedAt = at
    return built
  }

  const submittedAt = new Date(apptAt.getTime() + 95 * 60000).toISOString()
  inspection.submittedAt = submittedAt
  inspection.submissionCount = 1
  inspection.progress = 100
  inspection.inspectorSummary = INSPECTOR_SUMMARY[quality]
  inspection.score = toSnapshot(score)
  inspection.updatedAt = submittedAt
  history.push({ id: `hist_${id}_2`, inspectionId: id, from: 'in_progress', to: 'submitted', byName: inspector.name, byRole: 'inspector', at: submittedAt, note: 'Submitted for review' })

  if (status === 'sent_back') {
    const sentAt = new Date(apptAt.getTime() + 5 * 3600000).toISOString()
    const comment =
      'Engine number photo is blurred — please retake it in better light. Also re-check the rear-right door: the 238 µm reading suggests a repaint, record it on the damage map.'
    inspection.sentBackAt = sentAt
    inspection.sentBackComment = comment
    inspection.sentBackSections = ['exterior', 'engine']
    inspection.updatedAt = sentAt
    history.push({ id: `hist_${id}_3`, inspectionId: id, from: 'submitted', to: 'sent_back', byName: 'Marshal Garage', byRole: 'admin', at: sentAt, note: comment })
    built.comments.push({ id: `cmt_${id}_0`, inspectionId: id, target: 'general', text: comment, authorName: 'Marshal Garage', round: 1, createdAt: sentAt })
    const engItem = built.items.find((r) => r.itemId === 'eng-noise')
    if (engItem) engItem.adminComment = 'Please confirm whether the noise persists once the engine is warm.'
  }

  if (status === 'approved') {
    const approvedAt = new Date(Math.min(apptAt.getTime() + 26 * 3600000, Date.now() - 3600000)).toISOString()
    inspection.approvedAt = approvedAt
    inspection.adminSummary = ADMIN_SUMMARY[quality]
    inspection.updatedAt = approvedAt
    history.push({ id: `hist_${id}_3`, inspectionId: id, from: 'submitted', to: 'approved', byName: 'Marshal Garage', byRole: 'admin', at: approvedAt, note: 'Inspection approved and report published' })
    built.report = { id, reportId, publishedAt: approvedAt, publishedBy: 'Marshal Garage', version: 1 }
  }
  return built
}

/* ---------- public API ---------- */

export async function seedDatabase() {
  rand = mulberry32(20261127)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const joined = addDays(today, -400).toISOString()
  const users: User[] = [
    { id: 'usr_admin', email: 'admin@motospect.demo', password: 'Admin@123', name: 'Marshal Garage', role: 'admin', title: 'Operations Manager', createdAt: joined },
    ...INSPECTORS.map((i) => ({
      id: `usr_${i.id}`,
      email: i.email,
      password: 'Inspector@123',
      name: i.name,
      role: 'inspector' as const,
      inspectorId: i.id,
      title: 'Field Inspector',
      createdAt: joined,
    })),
  ]
  const built = SPECS.map((s, i) => buildInspection(s, i, today))

  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
    await db.categories.bulkAdd(DEFAULT_CATEGORIES)
    await db.users.bulkAdd(users)
    await db.inspectors.bulkAdd(INSPECTORS.map((i, idx) => ({ ...i, joinedAt: addDays(today, -380 + idx * 45).toISOString() })))
    await db.bookings.bulkAdd(built.map((b) => b.booking))
    await db.inspections.bulkAdd(built.map((b) => b.inspection))
    await db.inspectionItems.bulkAdd(built.flatMap((b) => b.items))
    await db.damageRecords.bulkAdd(built.flatMap((b) => b.damage))
    await db.tyreRecords.bulkAdd(built.flatMap((b) => b.tyres))
    await db.photographs.bulkAdd(built.flatMap((b) => b.photos))
    await db.reviewComments.bulkAdd(built.flatMap((b) => b.comments))
    await db.statusHistory.bulkAdd(built.flatMap((b) => b.history))
    await db.reportMetadata.bulkAdd(built.flatMap((b) => (b.report ? [b.report] : [])))
    await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() })
    await db.meta.put({ key: 'seed', value: SEED_VERSION })
  })
}

/* ---------- non-destructive top-ups ---------- */

/** Demo jobs for the Bus and Two-wheeler categories. Added once, on top of existing data. */
const CATEGORY_DEMO_SPECS: Spec[] = [
  [0, 3, 1, 'approved', -9, '11:30', 'fair', 'bus'],
  [0, 9, 2, 'approved', -15, '15:30', 'good', 'bike'],
  [1, 6, 0, 'assigned', 0, '14:00', 'good', 'bus'],
  [1, 12, 0, 'assigned', 1, '16:00', 'good', 'bike'],
]
const CATEGORY_DEMO_VERSION = 'categories-1'

async function addCategoryDemos() {
  const done = await db.meta.get('demo-categories')
  if (done?.value === CATEGORY_DEMO_VERSION) return
  rand = mulberry32(20261201)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const built = CATEGORY_DEMO_SPECS.map((s, i) => buildInspection(s, SPECS.length + i, today))
  await db.transaction('rw', db.tables, async () => {
    for (const c of DEFAULT_CATEGORIES) if (!(await db.categories.get(c.id))) await db.categories.add(c)
    for (const b of built) {
      if (await db.bookings.get(b.booking.id)) continue
      if (await db.bookings.where('reportId').equals(b.booking.reportId).count()) {
        b.booking.reportId = b.inspection.reportId = `${b.booking.reportId}B`
        if (b.report) b.report.reportId = b.booking.reportId
      }
      await db.bookings.add(b.booking)
      await db.inspections.add(b.inspection)
      await db.inspectionItems.bulkAdd(b.items)
      await db.damageRecords.bulkAdd(b.damage)
      await db.tyreRecords.bulkAdd(b.tyres)
      await db.photographs.bulkAdd(b.photos)
      await db.statusHistory.bulkAdd(b.history)
      await db.reviewComments.bulkAdd(b.comments)
      if (b.report) await db.reportMetadata.add(b.report)
    }
    await db.meta.put({ key: 'demo-categories', value: CATEGORY_DEMO_VERSION })
  })
}

export async function ensureSeeded() {
  const meta = await db.meta.get('seed')
  const fresh = meta?.value !== SEED_VERSION
  if (fresh) await seedDatabase()
  await addCategoryDemos()
  return fresh
}
