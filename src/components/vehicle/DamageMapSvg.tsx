import { motion } from 'framer-motion'
import { PANEL_INDEX } from '@/data/catalog'
import type { DamageRecord, PanelId } from '@/types'
import { cn } from '@/utils/format'

/**
 * Unfolded vehicle diagram: top view in the centre (bumpers, bonnet, roof, boot)
 * flanked by the left and right side views (fenders, doors, quarter panels).
 */

const rr = (x: number, y: number, w: number, h: number, r = 7) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`

const CENTER: { id: PanelId; d: string; label: [number, number]; text: string }[] = [
  { id: 'front_bumper', d: 'M140 72 C140 42 166 26 200 26 C234 26 260 42 260 72 Z', label: [200, 56], text: 'Front bumper' },
  { id: 'bonnet', d: 'M147 78 H253 Q262 78 263 87 L266 178 Q266 187 257 187 H143 Q134 187 134 178 L137 87 Q138 78 147 78 Z', label: [200, 136], text: 'Bonnet' },
  { id: 'roof', d: rr(144, 246, 112, 124, 9), label: [200, 312], text: 'Roof' },
  { id: 'boot', d: 'M143 418 H257 Q264 418 264 425 L262 494 Q262 501 255 501 H145 Q138 501 138 494 L136 425 Q136 418 143 418 Z', label: [200, 463], text: 'Boot' },
  { id: 'rear_bumper', d: 'M140 507 H260 C260 540 236 554 200 554 C164 554 140 540 140 507 Z', label: [200, 528], text: 'Rear bumper' },
]

const SIDE: { left: PanelId; right: PanelId; d: string; cy: number; text: string }[] = [
  { left: 'left_fender', right: 'right_fender', d: 'M60 78 H100 Q108 78 108 86 V187 H44 V163 A26 26 0 0 0 44 111 V94 Q44 78 60 78 Z', cy: 150, text: 'Fender' },
  { left: 'front_left_door', right: 'front_right_door', d: rr(44, 193, 64, 100, 6), cy: 243, text: 'Front door' },
  { left: 'rear_left_door', right: 'rear_right_door', d: rr(44, 299, 64, 98, 6), cy: 348, text: 'Rear door' },
  { left: 'left_quarter', right: 'right_quarter', d: 'M44 403 H108 V500 Q108 512 96 512 H56 Q44 512 44 500 V482 A26 26 0 0 0 44 430 Z', cy: 466, text: 'Quarter' },
]

type PanelState = 'none' | 'minor' | 'major'

function stateFor(panel: PanelId, damage: DamageRecord[]): { state: PanelState; count: number } {
  const recs = damage.filter((d) => d.panel === panel)
  return { state: recs.some((r) => r.severity === 'major') ? 'major' : recs.length ? 'minor' : 'none', count: recs.length }
}

const FILL: Record<PanelState, { fill: string; stroke: string }> = {
  none: { fill: 'color-mix(in srgb, var(--c-elevated) 70%, var(--c-card))', stroke: 'var(--c-line-strong)' },
  minor: { fill: 'color-mix(in srgb, var(--c-warn) 26%, var(--c-card))', stroke: 'var(--c-warn)' },
  major: { fill: 'color-mix(in srgb, var(--c-danger) 28%, var(--c-card))', stroke: 'var(--c-danger)' },
}

export function DamageMapSvg({
  damage,
  selected,
  onSelect,
  readOnly,
  className,
  showLabels = true,
}: {
  damage: DamageRecord[]
  selected?: PanelId | null
  onSelect?: (panel: PanelId) => void
  readOnly?: boolean
  className?: string
  showLabels?: boolean
}) {
  const panel = (id: PanelId, d: string, transform?: string) => {
    const { state } = stateFor(id, damage)
    const isSel = selected === id
    const c = FILL[state]
    return (
      <path
        key={id}
        d={d}
        transform={transform}
        role={readOnly ? undefined : 'button'}
        tabIndex={readOnly ? undefined : 0}
        aria-label={PANEL_INDEX[id].label}
        onClick={readOnly ? undefined : () => onSelect?.(id)}
        onKeyDown={readOnly ? undefined : (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect?.(id))}
        className={cn('outline-none transition-[fill,stroke,stroke-width] duration-200', !readOnly && 'cursor-pointer hover:brightness-125 focus-visible:brightness-125')}
        style={{ fill: c.fill, stroke: isSel ? 'var(--c-accent)' : c.stroke, strokeWidth: isSel ? 3 : 1.4 }}
      />
    )
  }

  const badge = (id: PanelId, x: number, y: number) => {
    const { state, count } = stateFor(id, damage)
    if (!count) return null
    return (
      <motion.g key={`b-${id}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }} style={{ transformOrigin: `${x}px ${y}px` }}>
        <circle cx={x} cy={y} r="9" style={{ fill: state === 'major' ? 'var(--c-danger)' : 'var(--c-warn)' }} />
        <text x={x} y={y + 3.5} textAnchor="middle" className="fill-white text-[10px] font-bold" style={{ fill: '#fff' }}>
          {count}
        </text>
      </motion.g>
    )
  }

  return (
    <svg viewBox="0 0 400 590" className={cn('w-full select-none', className)} role="group" aria-label="Vehicle damage map">
      <defs>
        <pattern id="glassHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="6" height="6" fill="color-mix(in srgb, var(--c-accent-2) 12%, var(--c-card))" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="color-mix(in srgb, var(--c-accent-2) 30%, transparent)" strokeWidth="1" />
        </pattern>
      </defs>

      <g className="pointer-events-none">
        <path d="M200 6 L193 16 H207 Z" style={{ fill: 'var(--c-subtle)' }} />
        {/* wheels */}
        {[137, 456].map((cy) => (
          <g key={cy}>
            <rect x="20" y={cy - 22} width="20" height="44" rx="7" style={{ fill: 'var(--c-ink)', opacity: 0.85 }} />
            <rect x="360" y={cy - 22} width="20" height="44" rx="7" style={{ fill: 'var(--c-ink)', opacity: 0.85 }} />
          </g>
        ))}
        {/* glass */}
        <path d="M137 193 H263 L254 240 H146 Z" fill="url(#glassHatch)" style={{ stroke: 'var(--c-line-strong)' }} strokeWidth="1" />
        <path d="M146 376 H254 L262 412 H138 Z" fill="url(#glassHatch)" style={{ stroke: 'var(--c-line-strong)' }} strokeWidth="1" />
        {/* mirrors */}
        <path d="M44 198 L30 202 Q25 207 30 212 L44 216 Z" style={{ fill: 'var(--c-line-strong)' }} />
        <path d="M356 198 L370 202 Q375 207 370 212 L356 216 Z" style={{ fill: 'var(--c-line-strong)' }} />
        {/* side windows (decorative strips) */}
        <rect x="111" y="200" width="6" height="190" rx="3" fill="url(#glassHatch)" />
        <rect x="283" y="200" width="6" height="190" rx="3" fill="url(#glassHatch)" />
      </g>

      {CENTER.map((p) => panel(p.id, p.d))}
      {SIDE.map((p) => panel(p.left, p.d))}
      {SIDE.map((p) => panel(p.right, p.d, 'translate(400 0) scale(-1 1)'))}

      {showLabels && (
        <g className="pointer-events-none" style={{ fill: 'var(--c-muted)' }}>
          {CENTER.map((p) => (
            <text key={p.id} x={p.label[0]} y={p.label[1] + 4} textAnchor="middle" fontSize="11" fontWeight="600">
              {p.text}
            </text>
          ))}
          {SIDE.map((p) => (
            <g key={p.text}>
              <text x={84} y={p.cy} textAnchor="middle" fontSize="10.5" fontWeight="600" transform={`rotate(-90 84 ${p.cy})`}>
                {p.text}
              </text>
              <text x={316} y={p.cy} textAnchor="middle" fontSize="10.5" fontWeight="600" transform={`rotate(90 316 ${p.cy})`}>
                {p.text}
              </text>
            </g>
          ))}
          <text x="76" y="538" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="1.5" style={{ fill: 'var(--c-subtle)' }}>
            LEFT
          </text>
          <text x="324" y="538" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="1.5" style={{ fill: 'var(--c-subtle)' }}>
            RIGHT
          </text>
          <text x="200" y="584" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="1.5" style={{ fill: 'var(--c-subtle)' }}>
            REAR
          </text>
        </g>
      )}

      {CENTER.map((p) => badge(p.id, p.label[0] + 44, p.label[1] - 8))}
      {SIDE.map((p) => badge(p.left, 98, p.cy - 34))}
      {SIDE.map((p) => badge(p.right, 302, p.cy - 34))}
    </svg>
  )
}
