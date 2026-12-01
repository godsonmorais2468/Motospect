import { create } from 'zustand'
import { ACCENTS, carPaint, DEFAULT_ACCENT, type Accent } from '@/data/accents'

/** Also read by the inline script in index.html, so the first paint is already in this colour. */
const KEY = 'autovera.colour'

function parse(saved: string | null): Accent {
  try {
    const value = JSON.parse(saved ?? '') as Accent
    const known = ACCENTS.find((a) => a.id === value.id)
    if (known) return known
    if (value.id === 'custom' && /^#[0-9a-f]{6}$/i.test(value.primary) && /^#[0-9a-f]{6}$/i.test(value.accent)) return value
  } catch {
    /* nothing saved, or not ours */
  }
  return DEFAULT_ACCENT
}

function load() {
  try {
    return parse(localStorage.getItem(KEY))
  } catch {
    return DEFAULT_ACCENT // storage blocked
  }
}

/** Puts the colour on <html>; every tint in index.css is mixed from these two variables. */
function apply({ id, primary, accent }: Accent) {
  const root = document.documentElement
  if (id === DEFAULT_ACCENT.id) {
    delete root.dataset.accent
    root.style.removeProperty('--brand-primary')
    root.style.removeProperty('--brand-accent')
  } else {
    root.dataset.accent = id
    root.style.setProperty('--brand-primary', primary)
    root.style.setProperty('--brand-accent', accent)
  }
}

interface ThemeState {
  colour: Accent
  setColour: (colour: Accent) => void
}

export const useThemeStore = create<ThemeState>((set) => ({
  colour: load(),
  setColour: (colour) => {
    apply(colour)
    set({ colour })
    try {
      localStorage.setItem(KEY, JSON.stringify(colour))
    } catch {
      /* storage blocked: the colour lasts until the page is closed */
    }
  },
}))

apply(useThemeStore.getState().colour)

// other tabs (admin in one, inspector in another) follow along
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  const colour = parse(e.newValue)
  apply(colour)
  useThemeStore.setState({ colour })
})

/** `filter` value that shows the car in the app colour. */
export const useCarPaint = () => useThemeStore((s) => carPaint(s.colour.primary))
