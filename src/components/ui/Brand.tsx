import { Shapes } from 'lucide-react'
import { useId } from 'react'
import { useSettings } from '@/hooks/useData'
import { cn } from '@/utils/format'
import { iconFor } from './icons'

/** Motospect mark: a car seen from the front inside an inspector's magnifying glass. */
export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={cn('shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-accent)" />
          <stop offset="1" stopColor="var(--b-700)" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#${id}g)`} />
      {/* magnifying glass */}
      <path d="M41.5 41.5L52 52" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" />
      <circle cx="28" cy="28" r="18.5" fill="none" stroke="#fff" strokeWidth="4" />
      {/* car: roof, body, wheels, then headlights and grille */}
      <path d="M20.5 27l2.6-5.6c.5-1 1.3-1.6 2.5-1.6h4.8c1.2 0 2 .6 2.5 1.6l2.6 5.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="17.5" y="26" width="21" height="9.5" rx="3.4" fill="#fff" />
      <rect x="19.8" y="33.5" width="4" height="4.6" rx="1.4" fill="#fff" />
      <rect x="32.2" y="33.5" width="4" height="4.6" rx="1.4" fill="#fff" />
      <circle cx="21.8" cy="30.6" r="1.7" fill="var(--brand-primary)" />
      <circle cx="34.2" cy="30.6" r="1.7" fill="var(--brand-primary)" />
      <path d="M25.6 31.4h4.8" stroke="var(--brand-primary)" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

/** "Motospect" with the second half in brand blue. Other company names are shown as they are. */
function Wordmark({ name, className }: { name: string; className?: string }) {
  const split = /^motospect$/i.test(name)
  return (
    <span className={cn('truncate font-bold tracking-[-0.02em] text-ink', className)}>
      {split ? (
        <>
          Moto<span className="text-accent">spect</span>
        </>
      ) : (
        name
      )}
    </span>
  )
}

/** `xl` is the dashboard header, `lg` the sign-in screen. */
const SIZES = {
  md: { mark: 36, name: 'text-[18px]', tagline: 'text-[11px]' },
  lg: { mark: 44, name: 'text-[22px]', tagline: 'text-[11px]' },
  xl: { mark: 54, name: 'text-[27px]', tagline: 'text-[12.5px]' },
}

export function Brand({ compact, className, size = 'md' }: { compact?: boolean; className?: string; size?: keyof typeof SIZES; tone?: 'auto' | 'light' }) {
  const settings = useSettings()
  const { name, tagline, logo } = settings.company
  const { mark, ...text } = SIZES[size]
  return (
    <div className={cn('flex min-w-0 items-center gap-3', className)}>
      {logo ? <img src={logo} alt={name} className="shrink-0 rounded-xl object-contain" style={{ width: mark, height: mark }} /> : <LogoMark size={mark} />}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <Wordmark name={name} className={cn('block', text.name)} />
          <div className={cn('truncate font-medium text-subtle', text.tagline)}>{tagline}</div>
        </div>
      )}
    </div>
  )
}

/** Icon of a checklist head (or "Camera" for the photo step). */
export function SectionIcon({ icon, className }: { icon: string | undefined; className?: string }) {
  const Icon = iconFor(icon)
  return <Icon className={className} />
}

/** Icon of a vehicle category. */
export function CategoryIcon({ icon, className }: { icon: string | undefined; className?: string }) {
  const Icon = iconFor(icon, Shapes)
  return <Icon className={className} />
}
