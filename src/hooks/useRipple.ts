import { useEffect } from 'react'

const TARGETS = 'button, a[href], [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="menuitem"], label:has(> input[type="radio"]), label:has(> input[type="checkbox"]), summary'

function luminance(rgb: string) {
  const m = rgb.match(/\d+(\.\d+)?/g)
  if (!m) return 0
  const [r, g, b] = m.slice(0, 3).map(Number)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

/**
 * App-wide press feedback: a soft wave and a rolling tyre print on every clickable element.
 * The wave lives in a fixed overlay matched to the element's box, so no element styles change.
 */
export function useRipple() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = (e.target as Element | null)?.closest<HTMLElement>(TARGETS)
      if (!el || el.matches(':disabled, [aria-disabled="true"], [data-no-ripple]') || el.closest('[data-no-ripple]')) return
      const rect = el.getBoundingClientRect()
      if (rect.width < 8 || rect.height < 8 || rect.width * rect.height > 700 * 500) return
      const style = getComputedStyle(el)
      const light = luminance(style.color) > 0.75
      const host = document.createElement('span')
      host.className = 'ripple-host'
      host.setAttribute('aria-hidden', 'true')
      Object.assign(host.style, {
        top: `${rect.top}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        borderRadius: style.borderRadius,
      })
      const size = Math.hypot(Math.max(e.clientX - rect.left, rect.right - e.clientX), Math.max(e.clientY - rect.top, rect.bottom - e.clientY)) * 2
      const wave = document.createElement('span')
      wave.className = 'ripple-wave'
      Object.assign(wave.style, {
        width: `${size}px`,
        height: `${size}px`,
        left: `${e.clientX - rect.left}px`,
        top: `${e.clientY - rect.top}px`,
        background: light ? 'rgba(255,255,255,0.45)' : 'color-mix(in srgb, var(--c-accent) 22%, transparent)',
      })
      host.appendChild(wave)
      document.body.appendChild(host)
      // a tyre print rolls out from the exact spot that was tapped
      const tyre = document.createElement('span')
      tyre.className = 'tyre-ring'
      tyre.setAttribute('aria-hidden', 'true')
      Object.assign(tyre.style, { left: `${e.clientX}px`, top: `${e.clientY}px` })
      document.body.appendChild(tyre)
      window.setTimeout(() => tyre.remove(), 600)
      wave.addEventListener('animationend', () => host.remove(), { once: true })
      window.setTimeout(() => host.remove(), 900)
    }
    document.addEventListener('pointerdown', onDown, { passive: true, capture: true })
    return () => document.removeEventListener('pointerdown', onDown, { capture: true })
  }, [])
}
