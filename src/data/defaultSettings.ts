import type { AppSettings } from '@/types'

/** Centralised placeholder branding — change company identity here or in Settings. */
export const BRAND = {
  name: 'Motospect',
  tagline: 'Inspect · Verify · Report',
}

/**
 * The one colour pair for everything that leaves the app: PDF reports and the line on stamped
 * photographs. The colour a viewer picks for the screen never reaches these.
 */
export const REPORT_COLOURS = { primary: '#1455D9', accent: '#2675F5' }

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  company: {
    name: BRAND.name,
    tagline: BRAND.tagline,
    address: '4th Floor, Harbour Point, Marine Drive, Kochi, Kerala 682031',
    phone: '+91 484 400 1200',
    email: 'reports@motospect.demo',
    website: 'www.motospect.demo',
    logo: null,
  },
  branding: {
    primary: '#1455D9',
    accent: '#2675F5',
    reportLogo: null,
  },
  thresholds: {
    paint: { originalMax: 160, repaintMax: 300 },
    tread: { newMm: 8, attentionBelow: 4, replaceBelow: 2.5 },
    scoring: { ok: 10, minor: 6, major: 2, recommendedMin: 8, repairsMin: 6, maxMajorForRecommended: 10 },
    redFlags: { flood: true, fire: true, structural: true, odometer: true, vin_mismatch: true },
  },
  report: {
    disclaimer:
      'This report reflects a visual, functional and non-invasive inspection of the vehicle on the date and time stated. Hidden defects, intermittent faults and issues that cannot be identified without dismantling may not be detected. The report is an independent advisory document and does not constitute a warranty or guarantee.',
    terms: [
      'Observations reflect the condition of the vehicle only at the time of inspection and are based on accessible components and available diagnostic information.',
      'No dismantling or internal examination of components was carried out unless specifically mentioned in this report.',
      'Paint thickness readings are indicative and measured with a calibrated coating gauge at representative points on each panel.',
      'Odometer readings are recorded as displayed; actual vehicle usage may vary.',
      'Repairs, modifications or incidents occurring after the inspection are outside the scope of this report.',
      'Liability, if any, is limited to the inspection fee paid. The final purchase decision rests entirely with the client.',
      'This report is confidential and prepared for the client named herein. It may not be altered or relied upon by third parties without written consent.',
    ].join('\n'),
    footer: 'Digitally generated inspection report',
  },
  updatedAt: new Date(0).toISOString(),
}
