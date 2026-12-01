import { paintId, paintOf } from '@/data/accents'
import { useThemeStore } from '@/store/themeStore'

/* out = (1 - t) * (r + g) / 2 + t * b, one row per channel with t from the paint colour */
const row = (t: number) => `${(1 - t) / 2} ${(1 - t) / 2} ${t} 0 0`

/** Mounted once; the car films and pictures refer to this filter to show the car in the app colour. */
export function CarPaintFilters() {
  const primary = useThemeStore((s) => s.colour.primary)
  const paint = paintOf(primary)
  return (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <defs>
        <filter id={paintId(primary)} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={`${row(paint[0])} ${row(paint[1])} ${row(paint[2])} 0 0 0 1 0`} />
        </filter>
      </defs>
    </svg>
  )
}
