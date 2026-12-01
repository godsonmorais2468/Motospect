import type {
  DamageType,
  DefectType,
  FuelType,
  InspectionStatus,
  ItemStatus,
  MeasurementType,
  PanelId,
  RedFlagKey,
  TransmissionType,
  TyrePosition,
  TyreVisual,
  Verdict,
} from '@/types'

export const STATUS_META: Record<InspectionStatus, { label: string; adminLabel: string; tone: Tone }> = {
  assigned: { label: 'Assigned', adminLabel: 'Assigned', tone: 'violet' },
  in_progress: { label: 'In Progress', adminLabel: 'In Progress', tone: 'cyan' },
  submitted: { label: 'Submitted', adminLabel: 'Submitted', tone: 'warn' },
  sent_back: { label: 'Sent Back', adminLabel: 'Sent Back', tone: 'danger' },
  approved: { label: 'Completed', adminLabel: 'Completed', tone: 'ok' },
}

export type Tone = 'accent' | 'cyan' | 'warn' | 'danger' | 'ok' | 'neutral' | 'violet'

export const ITEM_STATUS_META: Record<ItemStatus, { label: string; tone: Tone; score: 'ok' | 'minor' | 'major' | null }> = {
  ok: { label: 'OK', tone: 'ok', score: 'ok' },
  minor: { label: 'Minor', tone: 'warn', score: 'minor' },
  major: { label: 'Major', tone: 'danger', score: 'major' },
  na: { label: 'N/A', tone: 'neutral', score: null },
}

export const VERDICT_META: Record<Verdict, { label: string; short: string; tone: Tone }> = {
  recommended: { label: 'Recommended', short: 'Recommended', tone: 'ok' },
  repairs: { label: 'Recommended with Repairs', short: 'With Repairs', tone: 'warn' },
  not_recommended: { label: 'Not Recommended', short: 'Not Recommended', tone: 'danger' },
}

export const DEFECTS: { id: DefectType; label: string }[] = [
  { id: 'scratch', label: 'Scratch' },
  { id: 'dent', label: 'Dent' },
  { id: 'rust', label: 'Rust' },
  { id: 'crack', label: 'Crack' },
  { id: 'wear', label: 'Wear' },
  { id: 'leakage', label: 'Leakage' },
  { id: 'noise', label: 'Noise' },
  { id: 'repaint', label: 'Repaint' },
  { id: 'loose', label: 'Loose' },
  { id: 'missing', label: 'Missing' },
  { id: 'other', label: 'Other' },
]

export const DAMAGE_TYPES: { id: DamageType; label: string; defaultSeverity: 'minor' | 'major' }[] = [
  { id: 'scratch', label: 'Scratch', defaultSeverity: 'minor' },
  { id: 'dent', label: 'Dent', defaultSeverity: 'minor' },
  { id: 'repaint', label: 'Repaint', defaultSeverity: 'minor' },
  { id: 'putty', label: 'Putty / filler', defaultSeverity: 'major' },
  { id: 'replaced', label: 'Replaced', defaultSeverity: 'major' },
  { id: 'rust', label: 'Rust', defaultSeverity: 'minor' },
  { id: 'crack', label: 'Crack', defaultSeverity: 'major' },
]

export const PANELS: { id: PanelId; label: string; short: string; side: 'center' | 'left' | 'right' }[] = [
  { id: 'front_bumper', label: 'Front bumper', short: 'F Bumper', side: 'center' },
  { id: 'bonnet', label: 'Bonnet', short: 'Bonnet', side: 'center' },
  { id: 'roof', label: 'Roof', short: 'Roof', side: 'center' },
  { id: 'boot', label: 'Boot lid / tailgate', short: 'Boot', side: 'center' },
  { id: 'rear_bumper', label: 'Rear bumper', short: 'R Bumper', side: 'center' },
  { id: 'left_fender', label: 'Left front fender', short: 'L Fender', side: 'left' },
  { id: 'front_left_door', label: 'Front left door', short: 'FL Door', side: 'left' },
  { id: 'rear_left_door', label: 'Rear left door', short: 'RL Door', side: 'left' },
  { id: 'left_quarter', label: 'Left quarter panel', short: 'L Quarter', side: 'left' },
  { id: 'right_fender', label: 'Right front fender', short: 'R Fender', side: 'right' },
  { id: 'front_right_door', label: 'Front right door', short: 'FR Door', side: 'right' },
  { id: 'rear_right_door', label: 'Rear right door', short: 'RR Door', side: 'right' },
  { id: 'right_quarter', label: 'Right quarter panel', short: 'R Quarter', side: 'right' },
]
export const PANEL_INDEX = Object.fromEntries(PANELS.map((p) => [p.id, p])) as Record<PanelId, (typeof PANELS)[number]>

export const TYRE_POSITIONS: { id: TyrePosition; label: string; short: string }[] = [
  { id: 'front_left', label: 'Front left', short: 'FL' },
  { id: 'front_right', label: 'Front right', short: 'FR' },
  { id: 'rear_left', label: 'Rear left', short: 'RL' },
  { id: 'rear_right', label: 'Rear right', short: 'RR' },
  { id: 'spare', label: 'Spare', short: 'SP' },
]

export const TYRE_VISUALS: { id: TyreVisual; label: string }[] = [
  { id: 'good', label: 'Good' },
  { id: 'uneven_wear', label: 'Uneven wear' },
  { id: 'cracks', label: 'Sidewall cracks' },
  { id: 'sidewall_cut', label: 'Sidewall cut' },
  { id: 'bulge', label: 'Bulge' },
]

export const TYRE_BRANDS = ['MRF', 'Apollo', 'Michelin', 'Bridgestone', 'CEAT', 'Continental', 'Goodyear', 'Yokohama', 'Pirelli', 'JK Tyre']

export const RED_FLAGS: { id: RedFlagKey; label: string; description: string }[] = [
  { id: 'flood', label: 'Flood damage', description: 'Evidence of water submersion' },
  { id: 'fire', label: 'Fire damage', description: 'Evidence of fire or heat damage' },
  { id: 'structural', label: 'Structural damage', description: 'Repaired or deformed structural members' },
  { id: 'odometer', label: 'Odometer tampering', description: 'Reading inconsistent with wear or ECU records' },
  { id: 'vin_mismatch', label: 'VIN mismatch', description: 'Chassis number does not match registration' },
]
export const RED_FLAG_INDEX = Object.fromEntries(RED_FLAGS.map((r) => [r.id, r])) as Record<RedFlagKey, (typeof RED_FLAGS)[number]>

export const MEASUREMENT_UNITS: Record<MeasurementType, { unit: string; label: string; step: number } | null> = {
  none: null,
  microns: { unit: 'µm', label: 'Paint thickness', step: 1 },
  mm: { unit: 'mm', label: 'Thickness', step: 0.1 },
  psi: { unit: 'psi', label: 'Pressure', step: 1 },
  volts: { unit: 'V', label: 'Voltage', step: 0.1 },
  percent: { unit: '%', label: 'Reading', step: 1 },
  celsius: { unit: '°C', label: 'Temperature', step: 0.5 },
  km: { unit: 'km', label: 'Reading', step: 1 },
}

export const FUEL_OPTIONS: { value: FuelType; label: string }[] = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'cng', label: 'CNG' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid', label: 'Hybrid' },
]

export const TRANSMISSION_OPTIONS: { value: TransmissionType; label: string }[] = [
  { value: 'manual', label: 'Manual' },
  { value: 'automatic', label: 'Automatic' },
]

export const OBD_DICTIONARY: Record<string, string> = {
  P0101: 'Mass air flow circuit range / performance',
  P0128: 'Coolant thermostat below regulating temperature',
  P0171: 'System too lean (Bank 1)',
  P0234: 'Turbocharger overboost condition',
  P0300: 'Random / multiple cylinder misfire detected',
  P0301: 'Cylinder 1 misfire detected',
  P0401: 'Exhaust gas recirculation flow insufficient',
  P0420: 'Catalyst system efficiency below threshold (Bank 1)',
  P0455: 'Evaporative emission system large leak detected',
  P0562: 'System voltage low',
  P0700: 'Transmission control system malfunction',
  P2002: 'Diesel particulate filter efficiency below threshold',
  P242F: 'Diesel particulate filter restriction — ash accumulation',
  C0035: 'Left front wheel speed sensor circuit',
  B0001: 'Driver frontal stage 1 deployment control',
  U0100: 'Lost communication with ECM / PCM',
  U0121: 'Lost communication with ABS control module',
}
