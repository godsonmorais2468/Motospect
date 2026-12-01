/**
 * App colours. `primary` carries white text (buttons, active states), `accent` is its brighter
 * partner for hovers and gradients. The first one is the Motospect blue the app ships with.
 *
 * The car in the intro and sign-in films, and on the dashboard, is rendered in indigo. It is shown
 * in the chosen colour by moving "the blue part" of every pixel to that colour while greys stay as
 * they are. The filter itself lives in CarPaint.tsx. Reports always keep the standard blue.
 */
export interface Accent {
  id: string
  name: string
  primary: string
  accent: string
}

export const ACCENTS: Accent[] = [
  { id: 'blue', name: 'Motospect blue', primary: '#1455d9', accent: '#2675f5' },
  { id: 'navy', name: 'Navy', primary: '#1e3a8a', accent: '#3157bd' },
  { id: 'sky', name: 'Sky', primary: '#0369a1', accent: '#0b87cc' },
  { id: 'cyan', name: 'Cyan', primary: '#0e7490', accent: '#1295b3' },
  { id: 'teal', name: 'Teal', primary: '#0f766e', accent: '#149b8f' },
  { id: 'emerald', name: 'Emerald', primary: '#047857', accent: '#069a6e' },
  { id: 'green', name: 'Green', primary: '#15803d', accent: '#1ca24f' },
  { id: 'olive', name: 'Olive', primary: '#4d7c0f', accent: '#649f16' },
  { id: 'gold', name: 'Gold', primary: '#8f6206', accent: '#b57e0a' },
  { id: 'orange', name: 'Orange', primary: '#c2410c', accent: '#e4571c' },
  { id: 'bronze', name: 'Bronze', primary: '#92400e', accent: '#b85516' },
  { id: 'red', name: 'Red', primary: '#c01c1c', accent: '#e03131' },
  { id: 'crimson', name: 'Crimson', primary: '#be123c', accent: '#e11d4f' },
  { id: 'pink', name: 'Pink', primary: '#be185d', accent: '#df2a75' },
  { id: 'magenta', name: 'Magenta', primary: '#a21caf', accent: '#c32dd1' },
  { id: 'purple', name: 'Purple', primary: '#7e22ce', accent: '#9739e8' },
  { id: 'violet', name: 'Violet', primary: '#6d28d9', accent: '#8446ee' },
  { id: 'indigo', name: 'Indigo', primary: '#4338ca', accent: '#5b50e6' },
  { id: 'slate', name: 'Slate', primary: '#334155', accent: '#4b5c75' },
  { id: 'black', name: 'Black', primary: '#18181b', accent: '#3f3f46' },
]

export const DEFAULT_ACCENT = ACCENTS[0]

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`

/** Contrast of white text on a colour (WCAG). */
function onWhite(rgb: number[]) {
  const [r, g, b] = rgb.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

/** Any colour the user picks, darkened as far as needed for white text to stay readable on it. */
export function customAccent(hex: string): Accent {
  let rgb: number[] = channels(hex)
  while (onWhite(rgb) < 4.5) rgb = rgb.map((v) => v * 0.94)
  return { id: 'custom', name: 'Custom', primary: toHex(rgb), accent: toHex(rgb.map((v) => v + (1 - v) * 0.16)) }
}

/** Paint of the car for a colour: red, green and blue from 0 to 1. */
export const paintOf = (primary: string) => channels(primary)

// Safari does not reliably apply SVG filters to video, so it gets a hue shift instead.
const isSafari = () => /^((?!chrome|chromium|crios|edg|android).)*safari/i.test(navigator.userAgent) || /iphone|ipad|ipod/i.test(navigator.userAgent)

const SOURCE_HUE = 248 // the indigo the films are rendered in

function safariFilter(primary: string) {
  const [r, g, b] = channels(primary)
  const max = Math.max(r, g, b)
  const spread = max - Math.min(r, g, b)
  const hue = !spread ? SOURCE_HUE : 60 * (max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4)
  const saturation = max ? Math.min(1.2, (spread / max) * 1.3) : 0
  return `hue-rotate(${Math.round(hue - SOURCE_HUE)}deg) saturate(${saturation.toFixed(2)})`
}

/** Id of the SVG filter for a colour; it changes with the colour so browsers repaint the video. */
export const paintId = (primary: string) => `paint-${primary.slice(1)}`

/** CSS `filter` value that shows a film or picture of the car in this colour. */
export const carPaint = (primary: string) => (isSafari() ? safariFilter(primary) : `url(#${paintId(primary)})`)
