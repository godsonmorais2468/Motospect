import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '@/utils/format'

/* A 240° speedometer: angles run clockwise from twelve o'clock. */
const FROM = -120
const SWEEP = 240

const at = (angle: number, r: number) => {
  const a = (angle * Math.PI) / 180
  return [50 + r * Math.sin(a), 50 - r * Math.cos(a)] as const
}

const [x0, y0] = at(FROM, 40)
const [x1, y1] = at(FROM + SWEEP, 40)
const ARC = `M${x0} ${y0} A40 40 0 1 1 ${x1} ${y1}`

/** Speedometer dial whose needle sweeps up to `share` (0–1), with a reading below the hub. */
export function Gauge({ share, colour, children, className }: { share: number; colour: string; children?: ReactNode; className?: string }) {
  const value = Math.min(1, Math.max(0, share))
  const ease = { duration: 1.1, delay: 0.2, ease: [0.3, 1.2, 0.4, 1] as const }
  return (
    <span className={cn('relative block shrink-0', className)}>
      <svg viewBox="0 0 100 86" className="block w-full" aria-hidden>
        <path d={ARC} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
        <motion.path d={ARC} fill="none" stroke={colour} strokeWidth="9" strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: value, opacity: value ? 1 : 0 }} transition={ease} />
        {Array.from({ length: 9 }, (_, i) => {
          const a = FROM + (SWEEP * i) / 8
          const [ax, ay] = at(a, 32)
          const [bx, by] = at(a, i % 2 ? 29 : 27)
          return <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke={colour} strokeOpacity="0.45" strokeWidth="1.4" />
        })}
        {/* CSS rotation about the hub: the invisible circle keeps the group's box centred on it. */}
        <motion.g style={{ transformBox: 'fill-box', transformOrigin: 'center' }} initial={{ rotate: FROM }} animate={{ rotate: FROM + SWEEP * value }} transition={ease}>
          <circle cx="50" cy="50" r="30" fill="none" />
          <path d="M50 22 L52.6 50 L47.4 50 Z" fill="var(--c-navy)" />
        </motion.g>
        <circle cx="50" cy="50" r="5" fill="var(--c-navy)" stroke="#fff" strokeWidth="2" />
      </svg>
      {children && <span className="absolute inset-x-0 bottom-0 text-center leading-none">{children}</span>}
    </span>
  )
}
