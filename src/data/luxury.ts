/**
 * The app shows luxury vehicles. This holds what each earlier demo vehicle became, the brands
 * offered when booking, and the pictures of vehicle models.
 */

export interface LuxuryModel {
  make: string
  model: string
  variant: string
}

const swap = (make: string, model: string, variant: string): LuxuryModel => ({ make, model, variant })

/** "make model" (lower case) as stored before, to the luxury vehicle it is shown as now. */
export const LUXURY_SWAP: Record<string, LuxuryModel> = {
  'hyundai creta': swap('Mercedes-Benz', 'C-Class', 'C 220d Progressive'),
  'maruti suzuki swift': swap('BMW', '4 Series', '430i M Sport'),
  'honda city': swap('Audi', 'A6', '45 TFSI Premium'),
  'toyota innova crysta': swap('Land Rover', 'Range Rover Sport', 'HSE 3.0 Diesel'),
  'mahindra xuv700': swap('BMW', 'X5', 'xDrive30d xLine'),
  'tata nexon ev': swap('Porsche', 'Macan', 'Electric 4'),
  'kia seltos': swap('Volvo', 'XC60', 'B5 Momentum'),
  'skoda kushaq': swap('Porsche', 'Macan', 'S'),
  'volkswagen virtus': swap('BMW', '6 Series', '630i M Sport'),
  'maruti suzuki baleno': swap('Porsche', '911', 'Carrera S'),
  'toyota fortuner': swap('Audi', 'Q7', '45 TDI Technology'),
  'mg hector': swap('Jaguar', 'XF', '2.0 Prestige'),
  'tata harrier': swap('Volvo', 'XC60', 'D5 Inscription'),
  'hyundai i20': swap('Lexus', 'IS', '300 F Sport'),
  'maruti suzuki ertiga': swap('Mercedes-Benz', 'C-Class', 'C 200 Avantgarde'),
  'honda amaze': swap('BMW', 'M4', 'Competition'),
  'toyota urban cruiser hyryder': swap('Lexus', 'IS', '300h Luxury'),
  'renault kiger': swap('Mercedes-AMG', 'C 63', 'S'),
  'hyundai venue': swap('Porsche', '911', 'Carrera'),
  'mahindra thar': swap('Land Rover', 'Range Rover Sport', 'SE 3.0 Diesel'),
  'kia carens': swap('BMW', 'X5', 'xDrive30d'),
  'audi q3': swap('Audi', 'Q7', '55 TFSI'),
  'ashok leyland viking': swap('Volvo', 'B11R Coach', '52-Seater'),
  'tata starbus': swap('Scania', 'Metrolink Coach', '41-Seater AC'),
  'royal enfield classic 350': swap('Harley-Davidson', 'Breakout', '117'),
  'ather 450x': swap('Ducati', 'SuperSport', '950 S'),
}

export const LUXURY_MAKES: Record<string, string[]> = {
  cat_car: ['Audi', 'BMW', 'Jaguar', 'Land Rover', 'Lexus', 'Mercedes-AMG', 'Mercedes-Benz', 'Porsche', 'Volvo'],
  cat_bus: ['Mercedes-Benz', 'Scania', 'Volvo'],
  cat_two_wheeler: ['BMW Motorrad', 'Ducati', 'Harley-Davidson', 'Triumph'],
}

/** Models with a picture in public/vehicles/ (see PHOTOS.md there). */
const PICTURES: Record<string, string> = {
  'bmw x1': 'bmw-x1',
  'bmw x5': 'bmw-x5',
  'bmw 4 series': 'bmw-4-series',
  'bmw 6 series': 'bmw-6-series',
  'bmw m4': 'bmw-m4',
  'mercedes-benz c-class': 'mercedes-c-class',
  'mercedes-amg c 63': 'mercedes-amg-c-63',
  'audi a6': 'audi-a6',
  'audi q7': 'audi-q7',
  'land rover range rover sport': 'range-rover-sport',
  'porsche macan': 'porsche-macan',
  'porsche 911': 'porsche-911',
  'volvo xc60': 'volvo-xc60',
  'jaguar xf': 'jaguar-xf',
  'lexus is': 'lexus-is',
  'ducati supersport': 'ducati-supersport',
  'harley-davidson breakout': 'harley-davidson-breakout',
  'volvo b11r coach': 'volvo-b11r-coach',
  'scania metrolink coach': 'scania-metrolink-coach',
}

/** Address of the picture of a model, or null when there is none. */
export const vehiclePicture = (make: string, model: string) => {
  const file = PICTURES[`${make} ${model}`.trim().toLowerCase()]
  return file ? `/vehicles/${file}.webp` : null
}
