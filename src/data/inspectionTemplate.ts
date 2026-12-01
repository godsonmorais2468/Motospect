import type { MeasurementType, PhotoSlot, RedFlagKey, TemplateItem, TemplateSection, VehicleTag } from '@/types'

/**
 * Default "Car" checklist. It seeds the Car vehicle category; after that the admin
 * edits heads and checkpoints in the app (Admin → Categories), not in this file.
 *
 * Row format: [id, label, description, weight (1–5), flags?]
 * Flags (space separated):
 *   opt        → not mandatory
 *   eq         → "if equipped" (not mandatory, N/A expected when absent)
 *   m:<unit>   → optional measurement (microns | mm | psi | volts | percent | celsius | km)
 *   t:<tags>   → applicable vehicle tags, comma separated (all | ice | petrol | diesel | cng | electric | hybrid | manual | automatic)
 *   rf:<key>   → critical red flag when marked Major (flood | fire | structural | odometer | vin_mismatch)
 */

export type Row = [id: string, label: string, description: string, weight: number, flags?: string]
export type RawChecklist = Record<string, Record<string, Row[]>>

export const CAR_HEADS: TemplateSection[] = [
  { id: 'documents', order: 1, title: 'Vehicle and Documents', shortTitle: 'Documents', description: 'Identity, registration and paperwork verification', weight: 5, kind: 'documents', icon: 'FileText' },
  { id: 'body', order: 2, title: 'Body and Frame', shortTitle: 'Body & Frame', description: 'Structural members, pillars and accident indicators', weight: 14, kind: 'checklist', icon: 'Frame' },
  { id: 'exterior', order: 3, title: 'Exterior', shortTitle: 'Exterior', description: 'Panels, paint, glass, mirrors and trims', weight: 10, kind: 'damage', icon: 'Car' },
  { id: 'interior', order: 4, title: 'Interior', shortTitle: 'Interior', description: 'Cabin, seats, climate control and safety restraints', weight: 8, kind: 'checklist', icon: 'Armchair' },
  { id: 'electrical', order: 5, title: 'Electrical', shortTitle: 'Electrical', description: 'Starting, charging, controls and driver aids', weight: 8, kind: 'checklist', icon: 'Zap' },
  { id: 'engine', order: 6, title: 'Engine and Transmission', shortTitle: 'Engine', description: 'Powertrain health, fluids, cooling and gearbox', weight: 18, kind: 'checklist', icon: 'Cog' },
  { id: 'lights', order: 7, title: 'Lights', shortTitle: 'Lights', description: 'Exterior and interior lighting function', weight: 4, kind: 'checklist', icon: 'Lightbulb' },
  { id: 'tyres', order: 8, title: 'Tyres', shortTitle: 'Tyres', description: 'Tread depth, pressure, age and wheel condition', weight: 6, kind: 'tyres', icon: 'Disc3' },
  { id: 'chassis', order: 9, title: 'Steering, Suspension and Brakes', shortTitle: 'Steering & Brakes', description: 'Steering response, suspension and braking hardware', weight: 10, kind: 'checklist', icon: 'Wrench' },
  { id: 'roadtest', order: 10, title: 'Road Test', shortTitle: 'Road Test', description: 'Dynamic behaviour on the road', weight: 10, kind: 'checklist', icon: 'Route' },
  { id: 'underbody', order: 11, title: 'Underbody', shortTitle: 'Underbody', description: 'Floor, exhaust, driveline and lines from below', weight: 6, kind: 'checklist', icon: 'Layers' },
  { id: 'obd', order: 12, title: 'OBD Codes', shortTitle: 'OBD', description: 'On-board diagnostics scan and fault codes', weight: 6, kind: 'obd', icon: 'Cpu' },
  { id: 'final', order: 13, title: 'Final Inspection', shortTitle: 'Final', description: 'Accessories, handover items and final checks', weight: 2, kind: 'checklist', icon: 'ClipboardCheck' },
]

const RAW: RawChecklist = {
  documents: {
    Registration: [
      ['doc-rc-original', 'Original registration certificate', 'Physical or digital RC sighted and legible', 3],
      ['doc-rc-match', 'RC details vs vehicle', 'Make, model, colour and fuel match the RC', 4],
      ['doc-vin-match', 'VIN / chassis number vs RC', 'Stamped chassis number matches the RC exactly', 5, 'rf:vin_mismatch'],
      ['doc-engine-match', 'Engine number vs RC', 'Engine number matches the RC', 4],
      ['doc-road-tax', 'Road tax status', 'Road tax paid and valid for the registered state', 2],
    ],
    Compliance: [
      ['doc-insurance', 'Insurance validity', 'Active policy covering the vehicle', 2],
      ['doc-puc', 'PUC certificate', 'Valid pollution-under-control certificate', 1],
      ['doc-challan', 'Pending traffic challans', 'No unpaid e-challans against the registration', 2, 'opt'],
    ],
    Ownership: [
      ['doc-hypothecation', 'Hypothecation / loan closure', 'Loan closed with bank NOC, or no hypothecation', 3],
      ['doc-service-history', 'Service history records', 'Service invoices or OEM service record available', 2, 'opt'],
      ['doc-noc', 'NOC for inter-state transfer', 'Required only for vehicles from another state', 1, 'eq'],
    ],
  },
  body: {
    'Accident indicators': [
      ['body-flood', 'Flood damage signs', 'Silt, water lines, corrosion under carpets and seat rails', 5, 'rf:flood'],
      ['body-fire', 'Fire damage signs', 'Melted wiring, soot, heat-blistered paint', 5, 'rf:fire'],
      ['body-structural', 'Structural accident damage', 'Cut, welded or straightened structural members', 5, 'rf:structural'],
      ['body-panel-gaps', 'Panel gaps and alignment', 'Uniform shut lines across all panels', 2],
      ['body-sealant', 'Factory sealant beads', 'Original sealant pattern in seams and joints', 2],
      ['body-spot-welds', 'Factory spot welds (robotic punches)', 'Original weld pattern on door and boot openings', 3],
    ],
    Pillars: [
      ['body-a-pillar-l', 'A-pillar left', 'Paint, welds and trim fitment', 4, 'm:microns'],
      ['body-a-pillar-r', 'A-pillar right', 'Paint, welds and trim fitment', 4, 'm:microns'],
      ['body-b-pillar-l', 'B-pillar left', 'Paint, welds and seat-belt anchor area', 4, 'm:microns'],
      ['body-b-pillar-r', 'B-pillar right', 'Paint, welds and seat-belt anchor area', 4, 'm:microns'],
      ['body-c-pillar-l', 'C-pillar left', 'Paint and quarter joint', 4, 'm:microns'],
      ['body-c-pillar-r', 'C-pillar right', 'Paint and quarter joint', 4, 'm:microns'],
    ],
    'Front structure': [
      ['body-apron-l', 'Front apron left', 'Inner wing for ripples, welds or repairs', 4],
      ['body-apron-r', 'Front apron right', 'Inner wing for ripples, welds or repairs', 4],
      ['body-firewall', 'Firewall', 'Bulkhead free from deformation', 4],
      ['body-cowl', 'Cowl top', 'Cowl panel and drain channel', 2],
      ['body-front-member', 'Front cross member', 'Upper member / bonnet patti', 3],
      ['body-radiator-support', 'Radiator support / lower member', 'Support frame alignment and repairs', 3],
    ],
    'Side and rear structure': [
      ['body-roof-structure', 'Roof panel structure', 'Roof skin and rails', 4, 'm:microns'],
      ['body-sill-l', 'Sill / running board left', 'Rocker panel for dents or jacking damage', 3],
      ['body-sill-r', 'Sill / running board right', 'Rocker panel for dents or jacking damage', 3],
      ['body-boot-floor', 'Boot floor', 'Spare well for creases, rust or water', 3],
      ['body-rear-panel', 'Rear end panel', 'Back panel behind the bumper', 3],
      ['body-chassis-rails', 'Chassis rails / longitudinals', 'Front and rear rails straight and unrepaired', 5],
    ],
  },
  exterior: {
    Glass: [
      ['ext-windshield', 'Front windshield', 'Cracks, chips and delamination', 3],
      ['ext-rear-glass', 'Rear windshield', 'Cracks, chips and defogger lines', 2],
      ['ext-door-glass', 'Door glasses', 'All door glasses intact and original', 2],
      ['ext-sunroof-glass', 'Sunroof glass and seal', 'Glass, seal and drain channels', 2, 'eq'],
    ],
    'Mirrors and trims': [
      ['ext-orvm-l', 'Left outside mirror (ORVM)', 'Housing, glass and indicator', 2],
      ['ext-orvm-r', 'Right outside mirror (ORVM)', 'Housing, glass and indicator', 2],
      ['ext-grille', 'Front grille', 'Grille, slats and mounting clips', 1],
      ['ext-wheel-arch', 'Wheel arch claddings', 'Cladding fitment and scuffs', 1],
      ['ext-badges', 'Badges and emblems', 'Present and correctly fitted', 1, 'opt'],
      ['ext-roof-rails', 'Roof rails', 'Rails secure and undamaged', 1, 'eq'],
    ],
    'Closures and seals': [
      ['ext-door-alignment', 'Door alignment and closing', 'Doors shut flush without force', 2],
      ['ext-door-handles', 'Door handles', 'Outer handles operate smoothly', 1],
      ['ext-weatherstrips', 'Door weather strips', 'Rubber seals intact', 1],
      ['ext-bonnet-latch', 'Bonnet latch and hinges', 'Release, safety catch and hinges', 1],
      ['ext-tailgate', 'Tailgate struts and hinges', 'Tailgate holds open and closes cleanly', 1],
      ['ext-fuel-lid', 'Fuel lid / charge flap', 'Opens, locks and closes properly', 1],
      ['ext-wiper-blades', 'Wiper blades', 'Blades wipe cleanly without streaks', 1],
    ],
  },
  interior: {
    'Seats and upholstery': [
      ['int-driver-seat', 'Driver seat', 'Upholstery, bolster wear and frame', 2],
      ['int-passenger-seat', 'Front passenger seat', 'Upholstery and frame', 2],
      ['int-rear-seats', 'Rear seats', 'Upholstery and folding latches', 2],
      ['int-seat-adjust', 'Seat adjustment mechanism', 'Slide, recline and height adjust', 2],
      ['int-seat-fold', 'Rear seat folding', 'Split-fold mechanism', 1, 'eq'],
    ],
    'Trim and cabin': [
      ['int-headliner', 'Roof liner / headliner', 'Sagging, stains or water marks', 2],
      ['int-door-pads', 'Door trim pads', 'Leatherette, armrests and clips', 2],
      ['int-dashboard', 'Dashboard', 'Cracks, rattles and fitment', 2],
      ['int-console', 'Centre console and armrest', 'Lids, cup holders and storage', 1],
      ['int-glovebox', 'Glovebox', 'Latch, damper and lamp', 1],
      ['int-carpet', 'Floor carpet', 'Stains, dampness or replacement', 2],
      ['int-steering-wheel', 'Steering wheel', 'Wear consistent with odometer', 2],
      ['int-gear-knob', 'Gear knob and boot', 'Wear and fitment', 1],
      ['int-pedals', 'Pedal pads', 'Wear consistent with odometer', 2],
      ['int-odour', 'Cabin odour', 'Musty, burnt or fuel smell', 2],
      ['int-sun-visors', 'Sun visors and vanity mirrors', 'Hinges and mirrors', 1],
      ['int-irvm', 'Inside rear-view mirror', 'Mounting and auto-dimming', 1],
    ],
    'Climate control': [
      ['int-ac-cooling', 'AC cooling performance', 'Centre-vent temperature after 5 minutes', 4, 'm:celsius'],
      ['int-heater', 'Heater', 'Warm air on demand', 2],
      ['int-blower', 'Blower speeds and modes', 'All speeds and vent modes', 2],
      ['int-climate', 'Automatic climate control', 'Panel, sensors and display', 2, 'eq'],
      ['int-rear-ac', 'Rear AC vents', 'Airflow from rear vents', 1, 'eq'],
    ],
    'Safety restraints': [
      ['int-airbags', 'Airbag covers / SRS', 'Covers intact, SRS lamp extinguishes', 5],
      ['int-seatbelts', 'Seat belts', 'Retraction, locking and buckles', 4],
      ['int-child-lock', 'Rear child locks', 'Engage and release', 1],
    ],
  },
  electrical: {
    'Starting and charging': [
      ['ele-battery', 'Battery health', 'Resting voltage and casing', 4, 'm:volts'],
      ['ele-battery-terminals', 'Battery terminals', 'Corrosion and clamp security', 2],
      ['ele-starter', 'Starter motor', 'Cranks cleanly without drag', 4],
      ['ele-alternator', 'Alternator charging', 'Charging voltage at idle', 4, 'm:volts'],
    ],
    'Instruments and controls': [
      ['ele-cluster', 'Instrument cluster', 'Gauges, display and illumination', 3],
      ['ele-warning-lights', 'Cluster warning lights', 'No warning lamps after start', 4],
      ['ele-power-windows', 'Power windows', 'All windows, auto up/down', 2],
      ['ele-central-lock', 'Central locking', 'Lock and unlock all doors', 2],
      ['ele-remote-key', 'Remote key / keyless entry', 'Remote range and keyless functions', 2],
      ['ele-horn', 'Horn', 'Tone and operation', 2],
      ['ele-wiper-motor', 'Wiper and washer system', 'Speeds, intermittent and washer spray', 2],
      ['ele-rear-wiper', 'Rear wiper and washer', 'Operation and spray', 1, 'eq'],
      ['ele-defogger', 'Rear defogger', 'Heating elements work', 1],
      ['ele-usb', 'USB / 12V charging ports', 'Power delivery at all ports', 1],
    ],
    'Infotainment and comfort': [
      ['ele-infotainment', 'Infotainment system', 'Touchscreen, Bluetooth and smartphone link', 2],
      ['ele-speakers', 'Speakers', 'All channels clear', 1],
      ['ele-steering-controls', 'Steering-mounted controls', 'Audio and phone buttons', 1, 'eq'],
      ['ele-sunroof', 'Sunroof operation', 'Tilt, slide and anti-pinch', 2, 'eq'],
      ['ele-power-seats', 'Electric seat adjustment', 'All motors and memory', 1, 'eq'],
      ['ele-ventilated-seats', 'Ventilated / heated seats', 'All settings', 1, 'eq'],
    ],
    'Driver aids': [
      ['ele-reverse-camera', 'Reverse camera', 'Image, guidelines and clarity', 2, 'eq'],
      ['ele-parking-sensors', 'Parking sensors', 'Front and rear sensors respond', 2, 'eq'],
      ['ele-cruise', 'Cruise control', 'Set, resume and cancel', 1, 'eq'],
      ['ele-ev-charging', 'Charging port and on-board charger', 'AC/DC inlet, lock and charge start', 5, 't:electric'],
      ['ele-ev-battery-soh', 'High-voltage battery state of health', 'SoH from diagnostic tool', 5, 't:electric m:percent'],
    ],
  },
  engine: {
    Engine: [
      ['eng-cold-start', 'Cold start', 'Starts promptly from cold without smoke', 5, 't:ice'],
      ['eng-idle', 'Idle stability', 'Steady RPM without hunting', 4, 't:ice'],
      ['eng-noise', 'Engine noise', 'No knocking, ticking or abnormal sound', 5, 't:ice'],
      ['eng-tappet', 'Valve train / tappet noise', 'Top-end noise at idle and rev', 3, 't:ice'],
      ['eng-blowby', 'Crankcase blow-by', 'Oil-cap test for back compression', 4, 't:ice'],
      ['eng-smoke', 'Exhaust smoke', 'Colour and density under rev', 4, 't:ice'],
      ['eng-mounts', 'Engine / motor mounts', 'Excess movement or cracked rubber', 3],
      ['eng-turbo', 'Turbocharger performance', 'Spool, boost and whistle', 3, 't:petrol,diesel eq'],
      ['eng-injectors', 'Fuel injection system', 'Injector noise and fuel smell', 2, 't:ice'],
      ['eng-catalytic', 'Catalytic converter / DPF', 'Rattles, smell or restriction', 2, 't:ice'],
      ['eng-cng-kit', 'CNG kit and cylinder', 'Cylinder validity, leaks and switch-over', 4, 't:cng'],
      ['eng-ev-motor', 'Traction motor and inverter', 'Whine, vibration or derating', 4, 't:electric'],
    ],
    'Fluids and leaks': [
      ['eng-oil-level', 'Engine oil level and condition', 'Level between marks, no sludge', 3, 't:ice'],
      ['eng-oil-leak', 'Engine oil leakage', 'Gaskets, seals and sump', 4, 't:ice'],
      ['eng-coolant', 'Coolant level and condition', 'Level, colour and contamination', 3],
      ['eng-coolant-leak', 'Coolant leakage', 'Hoses, pump and radiator', 3],
      ['eng-brake-fluid', 'Brake fluid level', 'Level and colour', 2],
      ['eng-ps-fluid', 'Power steering fluid', 'Hydraulic systems only', 1, 'eq'],
      ['eng-trans-fluid', 'Transmission fluid', 'Level and colour where checkable', 2, 'eq'],
    ],
    Cooling: [
      ['eng-radiator', 'Radiator and hoses', 'Core, hoses and clamps', 2],
      ['eng-radiator-fan', 'Radiator fan', 'Fan cuts in at temperature', 2],
      ['eng-belts', 'Drive belts', 'Cracks, glazing and tension', 2, 't:ice'],
      ['eng-air-filter', 'Air filter and intake', 'Filter condition and intake ducting', 1, 't:ice'],
    ],
    Transmission: [
      ['eng-clutch', 'Clutch operation', 'Bite point, slip and judder', 4, 't:manual'],
      ['eng-gear-shift', 'Gear shift quality', 'Smooth engagement in all gears', 4],
      ['eng-at-engagement', 'Automatic engagement (P-R-N-D)', 'Engagement delay and shock', 4, 't:automatic'],
      ['eng-gearbox-noise', 'Gearbox noise', 'Whine or grinding', 4],
    ],
  },
  lights: {
    'Front lamps': [
      ['lgt-head-l', 'Headlamp left', 'Low beam, lens and moisture', 2],
      ['lgt-head-r', 'Headlamp right', 'Low beam, lens and moisture', 2],
      ['lgt-highbeam', 'High beam', 'Both sides and indicator', 1],
      ['lgt-drl', 'Daytime running lamps', 'Both sides', 1, 'eq'],
      ['lgt-fog-f', 'Front fog lamps', 'Both sides', 1, 'eq'],
    ],
    'Rear lamps': [
      ['lgt-tail-l', 'Tail lamp left', 'Function, lens and water ingress', 2],
      ['lgt-tail-r', 'Tail lamp right', 'Function, lens and water ingress', 2],
      ['lgt-brake', 'Brake lamps incl. high-mount', 'All brake lamps illuminate', 2],
      ['lgt-reverse', 'Reverse lamps', 'Illuminate in reverse', 1],
      ['lgt-number-plate', 'Number plate lamp', 'Illuminates', 1],
    ],
    Signals: [
      ['lgt-indicators', 'Turn indicators', 'All corners and side repeaters', 2],
      ['lgt-hazard', 'Hazard lamps', 'All lamps flash together', 1],
      ['lgt-cabin', 'Cabin and boot lamps', 'Courtesy lamps', 1],
    ],
  },
  tyres: {
    Wheels: [
      ['tyr-wheels', 'Wheel rims', 'Kerb rash, bends and cracks', 2],
      ['tyr-uniform', 'Tyre brand and size uniformity', 'Matching tyres per axle', 1],
      ['tyr-wear-pattern', 'Tyre wear pattern', 'Uneven wear suggests alignment issues', 2],
      ['tyr-jack', 'Jack and wheel spanner', 'Present and serviceable', 1],
      ['tyr-tpms', 'Tyre pressure monitoring (TPMS)', 'Readings and warnings', 1, 'eq'],
    ],
  },
  chassis: {
    Steering: [
      ['chs-steering-play', 'Steering free play', 'Play at straight-ahead position', 4],
      ['chs-steering-noise', 'Steering noise', 'Knocks or groans lock to lock', 3],
      ['chs-steering-return', 'Steering self-centering', 'Returns after turns', 2],
      ['chs-power-steering', 'Power steering assist', 'Even assist without notches', 3],
      ['chs-steering-adjust', 'Steering tilt / telescopic', 'Adjusts and locks', 1, 'eq'],
    ],
    Suspension: [
      ['chs-front-shocks', 'Front shock absorbers', 'Bounce test and leaks', 3],
      ['chs-rear-shocks', 'Rear shock absorbers', 'Bounce test and leaks', 3],
      ['chs-bushes', 'Suspension bushes', 'Cracked or worn bushes', 2],
      ['chs-links', 'Stabiliser links', 'Play or knocking', 2],
      ['chs-ball-joints', 'Ball joints and tie-rod ends', 'Play and boot condition', 3],
      ['chs-springs', 'Coil springs', 'Sag or breakage', 2],
    ],
    Brakes: [
      ['chs-front-brakes', 'Front brake pads and discs', 'Pad thickness and disc lip', 4, 'm:mm'],
      ['chs-rear-brakes', 'Rear brakes', 'Pads or shoes and discs or drums', 3, 'm:mm'],
      ['chs-handbrake', 'Parking brake', 'Holds on incline', 2],
      ['chs-abs', 'ABS / ESP system', 'Warning lamps and function', 4],
    ],
  },
  roadtest: {
    Performance: [
      ['rt-pickup', 'Pick-up and acceleration', 'Response through the rev range', 4],
      ['rt-gear-response', 'Transmission response', 'Shift timing and kickdown', 4],
      ['rt-temp-gauge', 'Temperature behaviour', 'Gauge stays normal under load', 3],
      ['rt-odometer', 'Odometer consistency', 'Reading consistent with wear and records', 5, 'rf:odometer m:km'],
    ],
    'Handling and braking': [
      ['rt-braking', 'Braking performance', 'Straight, firm, no judder', 5],
      ['rt-pull', 'Pull while driving or braking', 'Vehicle tracks straight', 3],
      ['rt-vibration', 'Steering vibration at speed', 'Vibration at 60–100 km/h', 3],
      ['rt-stability', 'High-speed stability', 'Composed at highway speeds', 3],
    ],
    Refinement: [
      ['rt-suspension-noise', 'Suspension noise over bumps', 'Clunks or rattles', 3],
      ['rt-cabin-noise', 'Wind and cabin noise', 'Wind, tyre and rattle noise', 1],
    ],
  },
  underbody: {
    Structure: [
      ['ub-chassis-rust', 'Underbody corrosion', 'Rust on floor, rails and mounts', 3],
      ['ub-floor-pan', 'Floor pan', 'Dents, repairs or scraping', 3],
      ['ub-heat-shields', 'Heat shields', 'Secure and undamaged', 1],
      ['ub-hv-battery', 'High-voltage battery casing', 'Impact marks or deformation', 4, 't:electric'],
    ],
    Driveline: [
      ['ub-oil-pan', 'Oil sump', 'Dents and leaks', 2, 't:ice'],
      ['ub-axles', 'Drive shafts and CV boots', 'Torn boots or grease spray', 3],
      ['ub-differential', 'Differential / transfer case', 'Leaks and noise', 2, 'eq'],
    ],
    'Exhaust and lines': [
      ['ub-exhaust', 'Exhaust system', 'Leaks, corrosion and joints', 2, 't:ice'],
      ['ub-silencer', 'Silencer mountings', 'Hangers and rubber mounts', 1, 't:ice'],
      ['ub-fuel-lines', 'Fuel and brake lines', 'Corrosion, chafing and leaks', 3],
    ],
  },
  obd: {
    Diagnostics: [
      ['obd-mil', 'Check-engine lamp (MIL) status', 'MIL off with engine running', 3],
      ['obd-readiness', 'Emission readiness monitors', 'Monitors complete — not recently cleared', 2, 't:ice'],
      ['obd-srs-module', 'Airbag (SRS) module communication', 'Module online, no stored crash data', 2],
      ['obd-abs-module', 'ABS module communication', 'Module online without faults', 2],
      ['obd-ecu-mileage', 'ECU mileage vs odometer', 'Stored mileage matches cluster', 4, 'rf:odometer m:km'],
    ],
  },
  final: {
    Handover: [
      ['fin-keys', 'Keys and duplicate key', 'Number of working keys', 2],
      ['fin-manual', "Owner's manual", 'Manual present', 1, 'opt'],
      ['fin-service-book', 'Service booklet', 'Booklet with stamps', 1, 'opt'],
      ['fin-toolkit', 'Toolkit', 'Tool kit and towing hook', 1],
      ['fin-safety-kit', 'Warning triangle and first-aid kit', 'Present in boot', 1, 'opt'],
    ],
    'Final checks': [
      ['fin-accessories', 'Aftermarket accessories', 'Non-OEM fitments documented', 1, 'opt'],
      ['fin-cleanliness', 'Overall cleanliness', 'Interior and exterior presentation', 1],
      ['fin-fuel-level', 'Fuel / charge level at handover', 'Sufficient for test drive', 1],
    ],
  },
}

export function parseFlags(flags = '') {
  const parts = flags.split(' ').filter(Boolean)
  let mandatory = true
  let ifEquipped = false
  let measurementType: MeasurementType = 'none'
  let applicableVehicleTypes: VehicleTag[] = ['all']
  let redFlag: RedFlagKey | undefined
  for (const p of parts) {
    if (p === 'opt') mandatory = false
    else if (p === 'eq') {
      mandatory = false
      ifEquipped = true
    } else if (p.startsWith('m:')) measurementType = p.slice(2) as MeasurementType
    else if (p.startsWith('t:')) applicableVehicleTypes = p.slice(2).split(',') as VehicleTag[]
    else if (p.startsWith('rf:')) redFlag = p.slice(3) as RedFlagKey
  }
  return { mandatory, ifEquipped, measurementType, applicableVehicleTypes, redFlag }
}

/** Expands compact rows into template items, in head order. */
export function buildItems(heads: TemplateSection[], raw: RawChecklist): TemplateItem[] {
  return heads.flatMap((head) =>
    Object.entries(raw[head.id] ?? {}).flatMap(([category, rows]) =>
      rows.map(([id, label, description, weight, flags]) => ({
        id,
        section: head.id,
        category,
        label,
        description,
        weight,
        ...parseFlags(flags),
      })),
    ),
  )
}

export const CAR_ITEMS: TemplateItem[] = buildItems(CAR_HEADS, RAW)

type SlotRow = [id: string, label: string, hint: string, group: string]
export const slotsFrom = (rows: SlotRow[]): PhotoSlot[] => rows.map(([id, label, hint, group]) => ({ id, label, hint, group, required: true }))

export const CAR_PHOTO_SLOTS: PhotoSlot[] = slotsFrom([
  ['front', 'Front view', 'Stand 3 m ahead, centre the number plate', 'Exterior angles'],
  ['rear', 'Rear view', 'Stand 3 m behind, include full bumper', 'Exterior angles'],
  ['left', 'Left side', 'Full profile, wheels in frame', 'Exterior angles'],
  ['right', 'Right side', 'Full profile, wheels in frame', 'Exterior angles'],
  ['front_left', 'Front-left angle', '45° from the front-left corner', 'Exterior angles'],
  ['front_right', 'Front-right angle', '45° from the front-right corner', 'Exterior angles'],
  ['rear_left', 'Rear-left angle', '45° from the rear-left corner', 'Exterior angles'],
  ['rear_right', 'Rear-right angle', '45° from the rear-right corner', 'Exterior angles'],
  ['windshield', 'Front windshield', 'Capture chips or cracks in light', 'Exterior angles'],
  ['engine_bay', 'Engine bay', 'Bonnet open, full engine bay', 'Engine and identity'],
  ['engine_number', 'Engine number', 'Stamped number, legible', 'Engine and identity'],
  ['vin_plate', 'VIN plate', 'Manufacturer plate, all text readable', 'Engine and identity'],
  ['chassis_number', 'Chassis number', 'Stamped chassis number imprint', 'Engine and identity'],
  ['obd_screen', 'OBD scanner screen', 'Scan result summary screen', 'Engine and identity'],
  ['rc_front', 'RC front', 'Flat, no glare, all corners visible', 'Documents'],
  ['rc_back', 'RC back', 'Flat, no glare, all corners visible', 'Documents'],
  ['odometer', 'Odometer', 'Ignition on, reading clearly visible', 'Interior'],
  ['dashboard', 'Dashboard', 'Full dashboard with cluster lit', 'Interior'],
  ['interior_front', 'Interior front', 'From rear seat towards dashboard', 'Interior'],
  ['interior_rear', 'Interior rear', 'Rear bench from front door', 'Interior'],
  ['underbody_front', 'Underbody front', 'Engine sump and front subframe', 'Underbody'],
  ['underbody_rear', 'Underbody rear', 'Rear axle, exhaust and floor', 'Underbody'],
  ['front_tyres', 'Front tyres', 'Tread face with gauge in frame', 'Tyres'],
  ['rear_tyres', 'Rear tyres', 'Tread face with gauge in frame', 'Tyres'],
  ['spare_wheel', 'Spare wheel', 'Spare in its well', 'Tyres'],
])
