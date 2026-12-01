import { AnimatePresence, motion } from 'framer-motion'
import { Ellipsis, LogOut, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useBodyScrollLock, useMediaQuery } from '@/hooks/useUtils'
import { cn } from '@/utils/format'
import type { NavItem } from './AppShell'

/** Tabs that stay on the bar on phones; the rest live under "More". */
const PHONE_TABS = 4

const TAB = 'group relative flex h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold transition-colors duration-200'

function Count({ value }: { value: number }) {
  return <span className="tnum absolute top-0.5 left-1/2 ml-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-navy">{value}</span>
}

/** Marks the chosen tab: a lamp on the top edge of the bar that lights the tab below it. */
function Lamp() {
  return (
    <>
      <span className="absolute inset-0 rounded-2xl bg-white/[0.07]" />
      <span className="absolute -top-1.5 right-0 bottom-0 left-0 bg-gradient-to-b from-brand-400/45 via-accent-2/15 to-transparent [clip-path:polygon(34%_0,66%_0,94%_100%,6%_100%)]" />
      <span className="absolute -top-1.5 left-1/2 h-[3px] w-10 -translate-x-1/2 rounded-b-full bg-brand-300 shadow-[0_0_14px_3px_color-mix(in_srgb,var(--brand-accent)_75%,transparent)]" />
    </>
  )
}

/** The bottom navigation bar: a dark dashboard strip with a lamp that slides to the chosen tab. */
export function DriveDock({ nav, onSignOut }: { nav: NavItem[]; onSignOut: () => void }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [more, setMore] = useState(false)
  useBodyScrollLock(more)
  useEffect(() => setMore(false), [pathname])
  const phone = useMediaQuery('(max-width: 767px)')

  const active = nav.findIndex((n) => n.match(pathname))
  const folded = active >= PHONE_TABS

  return (
    <>
      <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2 pb-[max(10px,env(safe-area-inset-bottom))] sm:px-4 print:hidden">
        <div className="pointer-events-auto mx-auto flex w-full max-w-[860px] items-stretch rounded-[24px] bg-gradient-to-b from-navy-2 to-navy p-1.5 shadow-[0_24px_50px_-18px_color-mix(in_srgb,var(--c-navy)_60%,transparent),inset_0_1px_0_rgba(255,255,255,0.1)]">
          {nav.map((item, i) => {
            const on = i === active
            return (
              <Link key={item.to} to={item.to} aria-current={on ? 'page' : undefined} className={cn(TAB, i >= PHONE_TABS && 'max-md:hidden', on ? 'text-white' : 'text-brand-200/65 hover:text-white')}>
                {/* a tab folded under "More" gets no lamp, or it would slide in from an unseen spot */}
                {on && !(phone && i >= PHONE_TABS) && (
                  <motion.span layoutId="dock-lamp" aria-hidden className="absolute inset-0" transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
                    <Lamp />
                  </motion.span>
                )}
                <item.icon className={cn('relative size-5 transition-transform duration-300', on ? 'scale-110 text-brand-300' : 'group-hover:-translate-y-0.5')} strokeWidth={on ? 2.3 : 1.9} />
                <span className="relative max-w-full truncate px-0.5">{item.label}</span>
                {item.badge ? <Count value={item.badge} /> : null}
              </Link>
            )
          })}
          <button type="button" onClick={() => setMore(true)} aria-expanded={more} className={cn(TAB, 'md:hidden', folded ? 'text-white' : 'text-brand-200/65')}>
            {folded && (
              <span aria-hidden className="absolute inset-0">
                <Lamp />
              </span>
            )}
            <Ellipsis className="relative size-5" />
            <span className="relative">More</span>
          </button>
        </div>
      </nav>

      {createPortal(
        <AnimatePresence>
          {more && (
            <div className="theme-light fixed inset-0 z-[60] flex items-end md:hidden" style={{ background: 'transparent' }}>
              <motion.div className="absolute inset-0 bg-navy/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)} />
              <motion.div
                role="dialog"
                aria-label="More pages"
                className="safe-bottom relative w-full rounded-t-[28px] bg-card px-4 pt-3 shadow-pop"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[15px] font-bold text-ink">More</span>
                  <button type="button" onClick={() => setMore(false)} aria-label="Close" className="grid size-9 place-items-center rounded-lg text-subtle">
                    <X className="size-5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 pb-2">
                  {nav.slice(PHONE_TABS).map((item) => (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        setMore(false)
                        navigate(item.to)
                      }}
                      className={cn('flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl text-xs font-semibold ring-1', item.match(pathname) ? 'bg-accent-soft text-accent ring-accent/30' : 'bg-surface text-ink ring-line')}
                    >
                      <item.icon className="size-5 text-accent" />
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setMore(false)
                      onSignOut()
                    }}
                    className="flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-danger-soft text-xs font-semibold text-danger"
                  >
                    <LogOut className="size-5" />
                    Sign out
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
