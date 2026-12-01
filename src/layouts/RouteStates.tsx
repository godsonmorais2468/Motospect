import { AnimatePresence, motion, useIsPresent, type Variants } from 'framer-motion'
import { ArrowLeft, Compass, RotateCcw, TriangleAlert } from 'lucide-react'
import { cloneElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigationType, useOutlet, useRouteError } from 'react-router-dom'
import { hasMoved, screenTransitions } from '@/app/transitions'
import { Brand } from '@/components/ui/Brand'
import { Button } from '@/components/ui/Button'
import { cn } from '@/utils/format'

const EASE = [0.2, 0.8, 0.2, 1] as const

/**
 * While a parent route animates out, its location already points at the next page.
 * Freeze the key so the leaving layout does not re-animate its own outlet.
 */
function useStableKey(value: string) {
  const isPresent = useIsPresent()
  const [key, setKey] = useState(value)
  if (isPresent && key !== value) setKey(value)
  return isPresent ? value : key
}

const pageVariants: Variants = {
  // Transform only (no filter): a lingering filter would break position:fixed children.
  // Pages drive in and brake to a stop, and pull away with a slight lean.
  initial: (dir: number) => ({ opacity: 0, x: 70 * dir, skewX: -2.5 * dir }),
  enter: { opacity: 1, x: 0, skewX: 0, transition: { type: 'spring', stiffness: 260, damping: 28, mass: 0.8, opacity: { duration: 0.22 } } },
  exit: (dir: number) => ({ opacity: 0, x: -50 * dir, skewX: 2 * dir, transition: { duration: 0.16, ease: 'easeIn' } }),
}

/**
 * The new page at once, already in place: the whole-screen transition (index.css) is the only
 * movement. Sections rise one by one just on the first screen.
 */
function Page({ className, children }: { className?: string; children: ReactNode }) {
  const [first] = useState(() => !hasMoved())
  return (
    <AnimatePresence initial={first}>
      <div key="page" className={cn(first ? 'page-stagger' : 'no-rise', className)}>
        {children}
      </div>
    </AnimatePresence>
  )
}

function ScreenOutlet({ className }: { className?: string }) {
  const { pathname } = useLocation()
  const outlet = useOutlet()
  return (
    <Page key={pathname} className={className}>
      {outlet && cloneElement(outlet)}
    </Page>
  )
}

/** Without View Transitions: drives every new page in; back navigation comes from the other side. */
function DrivingOutlet({ className }: { className?: string }) {
  const location = useLocation()
  const navType = useNavigationType()
  const outlet = useOutlet()
  const key = useStableKey(location.pathname)
  const dir = navType === 'POP' ? -1 : 1
  return (
    <AnimatePresence mode="wait" initial={false} custom={dir} onExitComplete={() => navType !== 'POP' && window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })}>
      <motion.div key={key} custom={dir} variants={pageVariants} initial="initial" animate="enter" exit="exit" className={cn('page-stagger', className)}>
        {outlet && cloneElement(outlet)}
      </motion.div>
    </AnimatePresence>
  )
}

export function AnimatedOutlet(props: { className?: string }) {
  return screenTransitions ? <ScreenOutlet {...props} /> : <DrivingOutlet {...props} />
}

/** Puts a new page at its top while it is being prepared, so it opens on the right picture. */
function useScreenTop() {
  const { pathname } = useLocation()
  const back = useNavigationType() === 'POP'
  const last = useRef(pathname)
  useLayoutEffect(() => {
    if (!screenTransitions || last.current === pathname) return
    last.current = pathname
    if (!back) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, back])
}

/** A pair of light trails, like passing headlamps, across the top of the screen on every page change. */
function LightTrail() {
  const { pathname } = useLocation()
  const back = useNavigationType() === 'POP'
  const first = useRef(pathname)
  const [trip, setTrip] = useState<{ id: string; back: boolean } | null>(null)
  useEffect(() => {
    if (first.current === pathname) return
    first.current = pathname
    setTrip({ id: pathname, back })
  }, [pathname, back])
  if (!trip) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[105] h-5 overflow-hidden print:hidden" aria-hidden>
      <motion.div
        key={trip.id}
        className="absolute top-0 h-full w-full"
        style={{ scaleX: trip.back ? -1 : 1 }}
        initial={{ opacity: 1 }}
        animate={{ opacity: [1, 1, 0] }}
        transition={{ duration: 0.75, times: [0, 0.8, 1] }}
        onAnimationComplete={() => setTrip(null)}
      >
        <motion.div className="absolute top-0 flex w-full flex-col items-end gap-1 pt-0.5" initial={{ x: '-100%' }} animate={{ x: '45%' }} transition={{ duration: 0.72, ease: [0.45, 0.05, 0.35, 1] }}>
          <span className="h-[3px] w-2/5 rounded-full bg-gradient-to-r from-transparent via-[var(--brand-accent)] to-brand-300 shadow-[0_0_12px_2px_color-mix(in_srgb,var(--brand-accent)_55%,transparent)]" />
          <span className="mr-8 h-0.5 w-1/4 rounded-full bg-gradient-to-r from-transparent to-[var(--brand-primary)]" />
        </motion.div>
      </motion.div>
    </div>
  )
}

/** Top-level shell: moves between whole areas (sign-in, admin, inspector, public report). */
export function RootShell() {
  const location = useLocation()
  const outlet = useOutlet()
  const area = location.pathname.split('/')[1] || 'root'
  useScreenTop()
  if (screenTransitions)
    return (
      <div key={area} className="min-h-dvh">
        {outlet && cloneElement(outlet)}
      </div>
    )
  return (
    <>
    <LightTrail />
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={area}
        initial={{ opacity: 0, scale: 0.985, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.34, ease: EASE } }}
        exit={{ opacity: 0, scale: 1.01, transition: { duration: 0.16, ease: 'easeIn' } }}
        className="min-h-dvh"
      >
        {outlet && cloneElement(outlet)}
      </motion.div>
    </AnimatePresence>
    </>
  )
}

function StatusScreen({ code, icon, title, description, actions, detail }: { code: string; icon: ReactNode; title: string; description: string; actions: ReactNode; detail?: string }) {
  return (
    <div className="theme-light relative grid min-h-dvh place-items-center overflow-hidden px-6" data-theme-root="theme-light">
      <div className="dot-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--brand-primary)_14%,transparent),transparent_65%)]" />
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="relative w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Brand />
        </div>
        <div className="tnum font-display text-[88px] leading-none font-extrabold tracking-tight text-transparent [-webkit-text-stroke:1.5px_color-mix(in_srgb,var(--c-accent)_40%,transparent)]">{code}</div>
        <div className="mx-auto -mt-7 mb-5 grid size-14 place-items-center rounded-2xl border border-line bg-card text-accent shadow-card">{icon}</div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
        {detail && <p className="mt-3 rounded-xl border border-line bg-card px-3 py-2 font-mono text-xs text-subtle">{detail}</p>}
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">{actions}</div>
      </motion.div>
    </div>
  )
}

export function NotFound() {
  return (
    <StatusScreen
      code="404"
      icon={<Compass className="size-6" />}
      title="This road doesn't lead anywhere"
      description="The page you were looking for does not exist or has moved."
      actions={
        <>
          <Button variant="secondary" icon={<ArrowLeft className="size-4" />} onClick={() => window.history.back()}>
            Go back
          </Button>
          <Link to="/">
            <Button block>Open my workspace</Button>
          </Link>
        </>
      }
    />
  )
}

export function RouteError() {
  const error = useRouteError() as Error | undefined
  return (
    <StatusScreen
      code="Error"
      icon={<TriangleAlert className="size-6 text-danger" />}
      title="Something went wrong"
      description="This screen failed to load. Your saved inspection data is safe on this device — reloading usually fixes it."
      detail={error?.message}
      actions={
        <>
          <Button variant="secondary" onClick={() => window.location.assign('/')}>
            Go to start
          </Button>
          <Button icon={<RotateCcw className="size-4" />} onClick={() => window.location.reload()}>
            Reload page
          </Button>
        </>
      }
    />
  )
}

export function PageLoader() {
  return (
    <div className="space-y-4">
      <div className="skeleton h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
      </div>
      <div className="skeleton h-72" />
    </div>
  )
}

export function BootFallback() {
  return (
    <div className="theme-light grid min-h-dvh place-items-center" data-theme-root="theme-light">
      <div className="h-1 w-40 overflow-hidden rounded-full bg-line">
        <div className="skeleton h-full w-full rounded-full" />
      </div>
    </div>
  )
}
