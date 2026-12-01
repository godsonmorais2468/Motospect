import type { TemplateSection, VehicleCategory } from '@/types'
import { CAR_HEADS, CAR_ITEMS, CAR_PHOTO_SLOTS, buildItems, slotsFrom, type RawChecklist } from './inspectionTemplate'

/**
 * Vehicle categories seeded on first run. Admins edit, duplicate or add categories
 * in the app; these are only the starting point.
 */

const head = (id: string, order: number, title: string, shortTitle: string, description: string, weight: number, kind: TemplateSection['kind'], icon: string): TemplateSection => ({
  id,
  order,
  title,
  shortTitle,
  description,
  weight,
  kind,
  icon,
})

/* ---------------- Bus ---------------- */

const BUS_HEADS: TemplateSection[] = [
  head('documents', 1, 'Vehicle and Permits', 'Documents', 'Registration, fitness, permit and statutory certificates', 8, 'documents', 'FileText'),
  head('bus-structure', 2, 'Body and Structure', 'Structure', 'Chassis frame, body shell, floor and roof', 14, 'checklist', 'Frame'),
  head('bus-saloon', 3, 'Passenger Saloon', 'Saloon', 'Seats, handholds, floor, windows and amenities', 10, 'checklist', 'Armchair'),
  head('bus-cabin', 4, 'Driver Cabin', 'Cabin', 'Controls, instruments, visibility and driver seat', 8, 'checklist', 'Gauge'),
  head('bus-engine', 5, 'Engine and Transmission', 'Engine', 'Powertrain, cooling, fluids and gearbox', 16, 'checklist', 'Cog'),
  head('bus-brakes', 6, 'Air Brakes and Suspension', 'Brakes', 'Air system, brake hardware, springs and steering', 16, 'checklist', 'Wrench'),
  head('bus-tyres', 7, 'Tyres and Wheels', 'Tyres', 'Tread depth per position, dual spacing and wheel nuts', 8, 'checklist', 'Disc3'),
  head('bus-electrical', 8, 'Electrical and Lights', 'Electrical', 'Lighting, batteries, alternator and indicators', 6, 'checklist', 'Zap'),
  head('bus-safety', 9, 'Safety Equipment', 'Safety', 'Emergency exits, fire safety and mandated devices', 10, 'checklist', 'ShieldCheck'),
  head('bus-roadtest', 10, 'Road Test', 'Road Test', 'Dynamic behaviour with and without load', 8, 'checklist', 'Route'),
  head('obd', 11, 'Diagnostics', 'Diagnostics', 'ECU scan and stored fault codes', 4, 'obd', 'Cpu'),
]

const BUS_RAW: RawChecklist = {
  documents: {
    Registration: [
      ['bus-doc-rc', 'Registration certificate', 'RC sighted, details match the vehicle', 4],
      ['bus-doc-vin', 'Chassis number vs RC', 'Stamped chassis number matches the RC', 5, 'rf:vin_mismatch'],
      ['bus-doc-engine', 'Engine number vs RC', 'Engine number matches the RC', 4],
    ],
    'Statutory certificates': [
      ['bus-doc-fitness', 'Fitness certificate', 'Valid fitness certificate (FC)', 4],
      ['bus-doc-permit', 'Route / tourist permit', 'Permit valid for the declared use', 3],
      ['bus-doc-insurance', 'Insurance validity', 'Policy covers passengers and third party', 3],
      ['bus-doc-puc', 'PUC certificate', 'Valid pollution-under-control certificate', 1],
      ['bus-doc-tax', 'Road tax / quarterly tax', 'Tax paid up to date', 2],
      ['bus-doc-governor', 'Speed governor certificate', 'Fitment certificate and seal', 2],
    ],
  },
  'bus-structure': {
    Frame: [
      ['bus-chassis-frame', 'Chassis frame long members', 'Cracks, welds or bends on the frame', 5, 'rf:structural'],
      ['bus-cross-members', 'Cross members', 'Rivets, cracks and corrosion', 4],
      ['bus-body-mounts', 'Body-to-chassis mounts', 'Brackets and bolts secure', 3],
    ],
    'Body shell': [
      ['bus-floor', 'Floor and wheel arches', 'Soft spots, rust or holes', 4],
      ['bus-roof', 'Roof panels and gutters', 'Leaks, dents and sealing', 3],
      ['bus-side-panels', 'Side panels and skirts', 'Dents, cracks and fixings', 2],
      ['bus-flood', 'Flood damage signs', 'Silt, water lines and corrosion in the saloon', 5, 'rf:flood'],
      ['bus-fire', 'Fire damage signs', 'Melted wiring, soot or heat-blistered paint', 5, 'rf:fire'],
    ],
    'Glass and mirrors': [
      ['bus-windscreen', 'Windscreen', 'Cracks in the driver sight line', 3],
      ['bus-mirrors', 'Rear-view mirrors', 'Both mirrors and kerb mirror', 2],
    ],
  },
  'bus-saloon': {
    Seating: [
      ['bus-seats', 'Passenger seats', 'Frames, cushions and fixings', 3],
      ['bus-seat-count', 'Seating capacity vs RC', 'Seat count matches the registration', 3],
      ['bus-handholds', 'Handrails and grab handles', 'Secure and free from sharp edges', 2],
    ],
    Cabin: [
      ['bus-saloon-floor', 'Saloon flooring', 'Anti-skid surface, lifting or tears', 2],
      ['bus-windows', 'Passenger windows', 'Glass, latches and sliding channels', 2],
      ['bus-luggage', 'Luggage racks', 'Secure and undamaged', 1, 'opt'],
      ['bus-saloon-lights', 'Saloon lighting', 'All lamps working', 1],
      ['bus-ac', 'Air conditioning', 'Cooling at the rear seats', 3, 'eq m:celsius'],
      ['bus-cctv', 'CCTV and PA system', 'Cameras record, PA audible', 1, 'eq'],
    ],
    Doors: [
      ['bus-doors', 'Passenger doors', 'Operation, seals and glazing', 3],
      ['bus-door-interlock', 'Door interlock', 'Bus cannot move with the door open', 4],
    ],
  },
  'bus-cabin': {
    Controls: [
      ['bus-dashboard', 'Instrument cluster', 'Gauges and warning lamps', 3],
      ['bus-air-gauge', 'Air pressure gauge', 'Builds to cut-out pressure', 4, 'm:psi'],
      ['bus-horn', 'Horn', 'Electric and air horn', 1],
      ['bus-wipers', 'Wipers and washers', 'All speeds and spray', 2],
      ['bus-tachograph', 'Tachograph / VLTD', 'Records speed and location', 2, 'eq'],
    ],
    Comfort: [
      ['bus-driver-seat', 'Driver seat', 'Adjustment and suspension', 2],
      ['bus-seatbelt', 'Driver seat belt', 'Retraction and locking', 3],
      ['bus-sun-visor', 'Sun visor and blinds', 'Present and adjustable', 1, 'opt'],
    ],
  },
  'bus-engine': {
    Engine: [
      ['bus-eng-start', 'Engine start', 'Starts promptly without excess smoke', 5, 't:ice'],
      ['bus-eng-noise', 'Engine noise', 'Knocking, ticking or abnormal sound', 5, 't:ice'],
      ['bus-eng-smoke', 'Exhaust smoke', 'Colour and density under rev', 4, 't:ice'],
      ['bus-eng-blowby', 'Crankcase blow-by', 'Back compression at the oil filler', 4, 't:ice'],
      ['bus-turbo', 'Turbocharger', 'Boost, oil leaks and whistle', 3, 't:ice'],
      ['bus-ev-motor', 'Traction motor and inverter', 'Whine, vibration or derating', 5, 't:electric'],
      ['bus-ev-soh', 'Traction battery state of health', 'SoH from diagnostic tool', 5, 't:electric m:percent'],
    ],
    'Fluids and cooling': [
      ['bus-oil-leak', 'Engine oil leakage', 'Gaskets, seals and sump', 4, 't:ice'],
      ['bus-coolant', 'Coolant level and leaks', 'Level, hoses and radiator', 3],
      ['bus-radiator', 'Radiator and fan', 'Core, shroud and fan drive', 2],
      ['bus-fuel-system', 'Fuel tank and lines', 'Leaks, straps and filler cap', 3, 't:ice'],
    ],
    Transmission: [
      ['bus-clutch', 'Clutch operation', 'Slip, judder and pedal travel', 4, 't:manual'],
      ['bus-gearbox', 'Gearbox and shift linkage', 'Engagement and noise', 4],
      ['bus-propshaft', 'Propeller shaft and joints', 'Play in UJs and centre bearing', 3],
      ['bus-diff', 'Rear axle / differential', 'Leaks and whine', 3],
    ],
  },
  'bus-brakes': {
    'Air system': [
      ['bus-compressor', 'Air compressor', 'Build-up time and governor cut-out', 4],
      ['bus-air-tanks', 'Air tanks and drain valves', 'Moisture, corrosion and leaks', 3],
      ['bus-air-leak', 'Air leakage test', 'Pressure drop with brakes applied', 5],
    ],
    Brakes: [
      ['bus-brake-linings', 'Brake linings / pads', 'Lining thickness on all axles', 5, 'm:mm'],
      ['bus-brake-drums', 'Brake drums', 'Scoring, cracks and heat spots', 3],
      ['bus-slack-adjusters', 'Slack adjusters and chambers', 'Stroke and chamber condition', 3],
      ['bus-parking-brake', 'Parking brake', 'Holds the laden bus on incline', 4],
    ],
    'Suspension and steering': [
      ['bus-leaf-springs', 'Leaf springs / air bellows', 'Broken leaves or leaking bellows', 3],
      ['bus-shocks', 'Shock absorbers', 'Leaks and mounting bushes', 2],
      ['bus-steering-play', 'Steering free play', 'Play at the steering wheel', 4],
      ['bus-steering-linkage', 'Steering linkage and king pins', 'Drag link, tie rod and king pin play', 4],
    ],
  },
  'bus-tyres': {
    'Tread depth': [
      ['bus-tyre-fl', 'Front left tyre', 'Tread depth, cuts and bulges', 3, 'm:mm'],
      ['bus-tyre-fr', 'Front right tyre', 'Tread depth, cuts and bulges', 3, 'm:mm'],
      ['bus-tyre-rlo', 'Rear left outer tyre', 'Tread depth, cuts and bulges', 2, 'm:mm'],
      ['bus-tyre-rli', 'Rear left inner tyre', 'Tread depth, cuts and bulges', 2, 'm:mm'],
      ['bus-tyre-rro', 'Rear right outer tyre', 'Tread depth, cuts and bulges', 2, 'm:mm'],
      ['bus-tyre-rri', 'Rear right inner tyre', 'Tread depth, cuts and bulges', 2, 'm:mm'],
      ['bus-tyre-spare', 'Spare tyre', 'Tread depth and inflation', 1, 'm:mm'],
    ],
    Wheels: [
      ['bus-retreads', 'Retreaded tyres on the front axle', 'Front axle must not carry retreads', 3],
      ['bus-wheel-nuts', 'Wheel nuts and studs', 'All present, no rust trails', 3],
      ['bus-rims', 'Wheel rims', 'Cracks, bends and rim locks', 2],
    ],
  },
  'bus-electrical': {
    Power: [
      ['bus-batteries', 'Batteries and terminals', 'Voltage, mounting and corrosion', 3, 'm:volts'],
      ['bus-alternator', 'Alternator charging', 'Charging voltage at idle', 3, 'm:volts'],
      ['bus-wiring', 'Wiring harness', 'Chafing, joints and fuses', 2],
    ],
    Lights: [
      ['bus-headlamps', 'Headlamps', 'Low and high beam', 2],
      ['bus-tail-lamps', 'Tail and brake lamps', 'All lamps working', 2],
      ['bus-indicators', 'Indicators and hazards', 'All corners and side repeaters', 2],
      ['bus-marker-lamps', 'Marker and clearance lamps', 'Front, side and rear markers', 1],
      ['bus-reflective', 'Reflective tape', 'Retro-reflective tape intact', 1],
    ],
  },
  'bus-safety': {
    'Emergency equipment': [
      ['bus-emergency-exit', 'Emergency exit', 'Opens freely, signage visible', 5],
      ['bus-roof-hatch', 'Roof escape hatch', 'Opens and seals', 2, 'eq'],
      ['bus-hammers', 'Glass-breaking hammers', 'Present at marked windows', 2],
      ['bus-extinguisher', 'Fire extinguishers', 'Charged, within service date', 4],
      ['bus-fire-detection', 'Fire detection / suppression', 'Engine bay system armed', 3, 'eq'],
      ['bus-first-aid', 'First-aid kit', 'Stocked and within expiry', 2],
    ],
    Devices: [
      ['bus-speed-governor', 'Speed governor', 'Limits speed to the certified value', 4],
      ['bus-panic-button', 'Panic buttons', 'Buttons trigger the VLTD alert', 2, 'eq'],
    ],
  },
  'bus-roadtest': {
    Performance: [
      ['bus-rt-pickup', 'Pick-up and gradeability', 'Pulls cleanly on an incline', 4],
      ['bus-rt-braking', 'Service braking', 'Straight, firm stop without pull', 5],
      ['bus-rt-steering', 'Steering behaviour', 'Tracks straight, returns after turns', 3],
      ['bus-rt-odometer', 'Odometer consistency', 'Reading consistent with wear and records', 5, 'rf:odometer m:km'],
    ],
    Refinement: [
      ['bus-rt-suspension', 'Suspension noise over bumps', 'Knocks or rattles', 2],
      ['bus-rt-vibration', 'Driveline vibration', 'Vibration at cruising speed', 3],
    ],
  },
  obd: {
    Diagnostics: [
      ['bus-obd-mil', 'Malfunction lamp status', 'MIL off with engine running', 3],
      ['bus-obd-ecu-km', 'ECU distance vs odometer', 'Stored distance matches the cluster', 4, 'rf:odometer m:km'],
    ],
  },
}

const BUS_PHOTOS = slotsFrom([
  ['front', 'Front view', 'Full front with destination board', 'Exterior'],
  ['rear', 'Rear view', 'Full rear with number plate', 'Exterior'],
  ['left', 'Left side', 'Door side, full length', 'Exterior'],
  ['right', 'Right side', 'Driver side, full length', 'Exterior'],
  ['saloon_front', 'Saloon from rear', 'Looking forward down the aisle', 'Interior'],
  ['saloon_rear', 'Saloon from front', 'Looking back down the aisle', 'Interior'],
  ['driver_cabin', 'Driver cabin', 'Dashboard and controls', 'Interior'],
  ['odometer', 'Odometer', 'Ignition on, reading visible', 'Interior'],
  ['emergency_exit', 'Emergency exit', 'Exit door or window with signage', 'Safety'],
  ['extinguisher', 'Fire extinguisher', 'Gauge and service tag visible', 'Safety'],
  ['engine_bay', 'Engine compartment', 'Full engine view', 'Mechanical'],
  ['chassis_number', 'Chassis number', 'Stamped chassis number', 'Mechanical'],
  ['fitness_certificate', 'Fitness certificate', 'Flat, all text readable', 'Documents'],
  ['rc', 'Registration certificate', 'Flat, all text readable', 'Documents'],
])

/* ---------------- Two-wheeler ---------------- */

const BIKE_HEADS: TemplateSection[] = [
  head('documents', 1, 'Vehicle and Documents', 'Documents', 'Identity, registration and paperwork', 8, 'documents', 'FileText'),
  head('tw-frame', 2, 'Frame and Body', 'Frame', 'Frame, fuel tank, panels and seat', 16, 'checklist', 'Frame'),
  head('tw-engine', 3, 'Engine and Drivetrain', 'Engine', 'Engine health, clutch, gears and chain', 22, 'checklist', 'Cog'),
  head('tw-electrical', 4, 'Electrical and Lights', 'Electrical', 'Starting, lighting and instruments', 10, 'checklist', 'Zap'),
  head('tw-brakes', 5, 'Brakes and Suspension', 'Brakes', 'Brakes, forks, shocks and steering', 20, 'checklist', 'Wrench'),
  head('tw-wheels', 6, 'Wheels and Tyres', 'Tyres', 'Tread, rims, spokes and bearings', 12, 'checklist', 'Disc3'),
  head('tw-roadtest', 7, 'Road Test', 'Road Test', 'Ride quality and dynamic behaviour', 12, 'checklist', 'Route'),
]

const BIKE_RAW: RawChecklist = {
  documents: {
    Registration: [
      ['tw-doc-rc', 'Registration certificate', 'RC sighted, details match the vehicle', 4],
      ['tw-doc-vin', 'Chassis number vs RC', 'Stamped chassis number matches the RC', 5, 'rf:vin_mismatch'],
      ['tw-doc-engine', 'Engine / motor number vs RC', 'Number matches the RC', 4],
    ],
    Compliance: [
      ['tw-doc-insurance', 'Insurance validity', 'Active policy covering the vehicle', 2],
      ['tw-doc-puc', 'PUC certificate', 'Valid pollution-under-control certificate', 1, 't:ice'],
      ['tw-doc-hypothecation', 'Hypothecation / loan closure', 'Loan closed with NOC, or none', 3],
    ],
  },
  'tw-frame': {
    Frame: [
      ['tw-frame-main', 'Main frame and down tubes', 'Cracks, welds or bends', 5, 'rf:structural'],
      ['tw-steering-head', 'Steering head area', 'Weld marks or straightening', 4],
      ['tw-swingarm', 'Swingarm', 'Alignment and pivot bushes', 3],
      ['tw-flood', 'Flood damage signs', 'Silt in frame tubes, corroded connectors', 5, 'rf:flood'],
    ],
    Body: [
      ['tw-tank', 'Fuel tank', 'Dents, rust and cap lock', 2, 't:ice'],
      ['tw-panels', 'Side panels and fairing', 'Cracks, scratches and clips', 2],
      ['tw-seat', 'Seat and lock', 'Upholstery and latch', 1],
      ['tw-footrests', 'Footrests and pegs', 'Bent or missing pegs', 1],
      ['tw-mirrors', 'Rear-view mirrors', 'Both mirrors secure', 1],
      ['tw-stand', 'Main and side stand', 'Springs and kill-switch', 2],
    ],
  },
  'tw-engine': {
    Engine: [
      ['tw-eng-start', 'Cold start', 'Starts promptly from cold', 4, 't:ice'],
      ['tw-eng-idle', 'Idle stability', 'Steady idle without stalling', 3, 't:ice'],
      ['tw-eng-noise', 'Engine noise', 'Tappet, cam chain or bottom-end noise', 5, 't:ice'],
      ['tw-eng-smoke', 'Exhaust smoke', 'Blue or black smoke under rev', 4, 't:ice'],
      ['tw-oil-leak', 'Oil leakage', 'Head gasket, side covers and drain bolt', 3, 't:ice'],
      ['tw-ev-motor', 'Hub / mid motor', 'Whine, cut-outs or derating', 5, 't:electric'],
      ['tw-ev-battery', 'Battery state of health', 'SoH or range from the app / tool', 5, 't:electric m:percent'],
    ],
    Drivetrain: [
      ['tw-clutch', 'Clutch operation', 'Free play, slip and engagement', 3, 't:manual'],
      ['tw-gears', 'Gear shift', 'Clean shifts, no false neutrals', 4, 't:manual'],
      ['tw-cvt', 'CVT / variator', 'Smooth take-off without judder', 4, 't:automatic'],
      ['tw-chain', 'Chain and sprockets', 'Slack, stretch and tooth wear', 3, 'eq'],
    ],
  },
  'tw-electrical': {
    Electrical: [
      ['tw-battery', 'Battery', 'Voltage and terminals', 2, 'm:volts'],
      ['tw-self-start', 'Electric start', 'Cranks cleanly', 2, 'eq'],
      ['tw-console', 'Instrument console', 'Speedo, fuel gauge and tell-tales', 2],
      ['tw-horn', 'Horn', 'Tone and operation', 1],
    ],
    Lights: [
      ['tw-headlamp', 'Headlamp', 'Low and high beam', 2],
      ['tw-tail-lamp', 'Tail and brake lamp', 'Both brake switches trigger the lamp', 2],
      ['tw-indicators', 'Indicators', 'All four corners', 1],
    ],
  },
  'tw-brakes': {
    Brakes: [
      ['tw-front-brake', 'Front brake', 'Pad or shoe wear and lever feel', 5, 'm:mm'],
      ['tw-rear-brake', 'Rear brake', 'Pad or shoe wear and pedal travel', 4, 'm:mm'],
      ['tw-abs-cbs', 'ABS / CBS', 'Warning lamp and function', 3, 'eq'],
    ],
    Suspension: [
      ['tw-fork', 'Front fork', 'Oil seals, travel and pitting', 4],
      ['tw-rear-shocks', 'Rear shock absorbers', 'Damping and leaks', 3],
      ['tw-steering-bearing', 'Steering head bearing', 'Notchy or loose steering', 3],
    ],
  },
  'tw-wheels': {
    Tyres: [
      ['tw-tyre-front', 'Front tyre', 'Tread depth, cracks and age', 3, 'm:mm'],
      ['tw-tyre-rear', 'Rear tyre', 'Tread depth, cracks and age', 3, 'm:mm'],
    ],
    Wheels: [
      ['tw-rims', 'Rims and spokes', 'Run-out, loose spokes or cracks', 3],
      ['tw-wheel-bearings', 'Wheel bearings', 'Play or rumble', 2],
    ],
  },
  'tw-roadtest': {
    Ride: [
      ['tw-rt-pickup', 'Pick-up and acceleration', 'Pulls cleanly through the range', 4],
      ['tw-rt-braking', 'Braking stability', 'Stops straight, no shudder', 5],
      ['tw-rt-handling', 'Handling and wobble', 'No weave or wobble at speed', 4],
      ['tw-rt-odometer', 'Odometer consistency', 'Reading consistent with wear', 5, 'rf:odometer m:km'],
    ],
  },
}

const BIKE_PHOTOS = slotsFrom([
  ['left', 'Left side', 'Full profile, both wheels in frame', 'Exterior'],
  ['right', 'Right side', 'Full profile, both wheels in frame', 'Exterior'],
  ['front', 'Front view', 'Headlamp and number plate', 'Exterior'],
  ['rear', 'Rear view', 'Tail lamp and number plate', 'Exterior'],
  ['console', 'Instrument console', 'Ignition on, odometer visible', 'Details'],
  ['engine', 'Engine / motor', 'Close-up of the engine side', 'Details'],
  ['chassis_number', 'Chassis number', 'Stamped number, legible', 'Details'],
  ['tyres', 'Tyres', 'Tread face of both tyres', 'Details'],
  ['rc', 'Registration certificate', 'Flat, all text readable', 'Documents'],
])

/* ---------------- Assemble ---------------- */

const created = '2026-01-05T09:00:00.000Z'

export const DEFAULT_CATEGORIES: VehicleCategory[] = [
  {
    id: 'cat_car',
    name: 'Car',
    description: 'Hatchbacks, sedans, SUVs and MPVs — full 195-point pre-purchase inspection.',
    icon: 'Car',
    status: 'active',
    version: 1,
    heads: CAR_HEADS,
    items: CAR_ITEMS,
    photoSlots: CAR_PHOTO_SLOTS,
    createdAt: created,
    updatedAt: created,
  },
  {
    id: 'cat_bus',
    name: 'Bus',
    description: 'Stage carriers, school and tourist buses — air brakes, saloon and statutory safety.',
    icon: 'Bus',
    status: 'active',
    version: 1,
    heads: BUS_HEADS,
    items: buildItems(BUS_HEADS, BUS_RAW),
    photoSlots: BUS_PHOTOS,
    createdAt: created,
    updatedAt: created,
  },
  {
    id: 'cat_two_wheeler',
    name: 'Two-wheeler',
    description: 'Motorcycles and scooters, petrol or electric.',
    icon: 'Bike',
    status: 'active',
    version: 1,
    heads: BIKE_HEADS,
    items: buildItems(BIKE_HEADS, BIKE_RAW),
    photoSlots: BIKE_PHOTOS,
    createdAt: created,
    updatedAt: created,
  },
]

export const CAR_CATEGORY = DEFAULT_CATEGORIES[0]
