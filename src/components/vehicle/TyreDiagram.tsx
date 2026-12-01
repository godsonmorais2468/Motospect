import { TYRE_POSITIONS } from '@/data/catalog'
import type { TyreCondition, TyrePosition } from '@/types'
import { cn } from '@/utils/format'

export interface TyreMarker {
  position: TyrePosition
  condition: TyreCondition | null
  tread: number | null
}

const COLOR: Record<TyreCondition | 'none', string> = {
  good: 'var(--c-ok)',
  attention: 'var(--c-warn)',
  replace: 'var(--c-danger)',
  none: 'var(--c-subtle)',
}

const SPOTS: Record<TyrePosition, { x: number; y: number; w: number; h: number; lx: number; anchor: 'end' | 'start' | 'middle'; ly: number }> = {
  front_left: { x: 52, y: 78, w: 24, h: 58, lx: 40, anchor: 'end', ly: 111 },
  front_right: { x: 184, y: 78, w: 24, h: 58, lx: 220, anchor: 'start', ly: 111 },
  rear_left: { x: 52, y: 244, w: 24, h: 58, lx: 40, anchor: 'end', ly: 277 },
  rear_right: { x: 184, y: 244, w: 24, h: 58, lx: 220, anchor: 'start', ly: 277 },
  spare: { x: 106, y: 330, w: 48, h: 48, lx: 130, anchor: 'middle', ly: 396 },
}

export function TyreDiagram({
  markers,
  selected,
  onSelect,
  className,
  readOnly,
}: {
  markers: TyreMarker[]
  selected?: TyrePosition | null
  onSelect?: (p: TyrePosition) => void
  className?: string
  readOnly?: boolean
}) {
  return (
    <svg viewBox="-30 0 320 408" className={cn('w-full select-none', className)} role="group" aria-label="Tyre positions">
      <path
        d="M90 36 Q130 22 170 36 Q194 44 196 74 L198 300 Q198 326 176 330 L84 330 Q62 326 62 300 L64 74 Q66 44 90 36 Z"
        style={{ fill: 'var(--c-elevated)', stroke: 'var(--c-line-strong)' }}
        strokeWidth="1.5"
      />
      <path d="M86 112 Q130 98 174 112 L168 150 Q130 142 92 150 Z" style={{ fill: 'color-mix(in srgb, var(--c-accent-2) 14%, var(--c-card))', stroke: 'var(--c-line-strong)' }} />
      <rect x="92" y="158" width="76" height="92" rx="10" style={{ fill: 'var(--c-card)', stroke: 'var(--c-line)' }} />
      <path d="M92 260 Q130 268 168 260 L172 290 Q130 300 88 290 Z" style={{ fill: 'color-mix(in srgb, var(--c-accent-2) 14%, var(--c-card))', stroke: 'var(--c-line-strong)' }} />
      <text x="130" y="20" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="1.5" style={{ fill: 'var(--c-subtle)' }}>
        FRONT
      </text>
      {TYRE_POSITIONS.map((pos) => {
        const m = markers.find((x) => x.position === pos.id)
        const s = SPOTS[pos.id]
        const color = COLOR[m?.condition ?? 'none']
        const isSel = selected === pos.id
        return (
          <g
            key={pos.id}
            role={readOnly ? undefined : 'button'}
            tabIndex={readOnly ? undefined : 0}
            aria-label={`${pos.label} tyre`}
            onClick={readOnly ? undefined : () => onSelect?.(pos.id)}
            onKeyDown={readOnly ? undefined : (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect?.(pos.id))}
            className={cn('outline-none', !readOnly && 'cursor-pointer')}
          >
            {pos.id === 'spare' ? (
              <>
                <circle cx={s.x + 24} cy={s.y + 24} r="22" style={{ fill: 'var(--c-ink)', opacity: 0.88, stroke: isSel ? 'var(--c-accent)' : color }} strokeWidth={isSel ? 4 : 3} />
                <circle cx={s.x + 24} cy={s.y + 24} r="10" style={{ fill: 'var(--c-card)' }} />
              </>
            ) : (
              <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="8" style={{ fill: 'var(--c-ink)', opacity: 0.88, stroke: isSel ? 'var(--c-accent)' : color }} strokeWidth={isSel ? 4 : 3} />
            )}
            <circle cx={pos.id === 'spare' ? s.x + 42 : s.x + s.w / 2} cy={pos.id === 'spare' ? s.y + 6 : s.y - 8} r="6" style={{ fill: color }} />
            <text x={s.lx} y={s.ly - 6} textAnchor={s.anchor} fontSize="12" fontWeight="700" style={{ fill: 'var(--c-ink)' }}>
              {pos.short}
            </text>
            <text x={s.lx} y={s.ly + 10} textAnchor={s.anchor} fontSize="11" fontWeight="600" className="tnum" style={{ fill: m?.tread !== null && m?.tread !== undefined ? color : 'var(--c-subtle)' }}>
              {m?.tread !== null && m?.tread !== undefined ? `${m.tread.toFixed(1)} mm` : 'Not set'}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
