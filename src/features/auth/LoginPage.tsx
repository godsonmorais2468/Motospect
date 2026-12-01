import { zodResolver } from '@hookform/resolvers/zod'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Bike, Bus, Car, CircleAlert, ClipboardCheck, Eye, EyeOff, Lock, Mail, ShieldCheck, Smartphone, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Brand } from '@/components/ui/Brand'
import { Button } from '@/components/ui/Button'
import { ColourPicker } from '@/components/ui/ColourPicker'
import { Field, Input } from '@/components/ui/Field'
import { DEMO_ACCOUNTS } from '@/services/authService'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/utils/format'
import { LoginFilm } from './LoginFilm'

const schema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean(),
})
type Values = z.infer<typeof schema>

const EASE = [0.22, 0.9, 0.24, 1] as const

const VEHICLES = [
  { icon: Car, label: 'Car · 195 checks' },
  { icon: Bus, label: 'Bus · air brakes & safety' },
  { icon: Bike, label: 'Two-wheeler' },
]

export default function LoginPage() {
  const session = useAuthStore((s) => s.session)
  const login = useAuthStore((s) => s.login)
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeDemo, setActiveDemo] = useState<string | null>(null)
  // one film only: beside the form on wide screens, above it on phones
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const update = () => setWide(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const { register, handleSubmit, setValue, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', remember: true },
  })

  if (session) return <Navigate to={session.role === 'admin' ? '/admin/dashboard' : '/inspector/jobs'} replace />

  const onSubmit = async (v: Values) => {
    setError(null)
    try {
      const s = await login(v.email, v.password, v.remember)
      const from = (location.state as { from?: string } | null)?.from
      const home = s.role === 'admin' ? '/admin/dashboard' : '/inspector/jobs'
      navigate(from && from.startsWith(`/${s.role}`) ? from : home, { replace: true })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const signInAsDemo = (email: string, password: string) => {
    setActiveDemo(email)
    setValue('email', email, { shouldValidate: true })
    setValue('password', password, { shouldValidate: true })
    void handleSubmit(onSubmit)()
  }

  return (
    // exactly one screen tall: the page itself never scrolls
    <div className="relative flex h-dvh flex-col overflow-hidden bg-gradient-to-br from-brand-50 via-brand-100 to-brand-200 lg:grid lg:grid-cols-[1.25fr_minmax(440px,1fr)]" data-theme-root="theme-light">
      {/* phone header and film */}
      {!wide && (
        <>
          <div className="relative z-20 flex shrink-0 items-center justify-between gap-3 px-4 pt-3">
            <Brand />
            <ColourPicker />
          </div>
          <div className="relative min-h-0 flex-1">
            <LoginFilm />
          </div>
        </>
      )}

      {/* showcase */}
      {wide && (
        <section className="relative flex min-h-0 flex-col px-8 py-6 xl:px-12">
          <div className="relative z-20 flex shrink-0 items-center justify-between gap-3">
            <Brand size="lg" />
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-muted shadow-card">
                <WifiOff className="size-3.5 text-accent" /> Works offline
              </span>
              <ColourPicker />
            </div>
          </div>
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mt-[3vh] shrink-0">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-accent shadow-card [@media(max-height:700px)]:hidden">
              <ShieldCheck className="size-3.5" /> Certified multi-vehicle inspection
            </span>
            <h1 className="mt-3 text-[clamp(30px,min(5.8vh,4vw),58px)] leading-[1.04] font-extrabold tracking-[-0.04em] text-ink">
              Every vehicle.
              <br />
              <span className="text-gradient">Every detail. Verified.</span>
            </h1>
            <p className="mt-3 max-w-md text-[14px] leading-relaxed text-chrome-muted [@media(max-height:760px)]:hidden">Inspect on the spot, capture stamped photos and hand over a premium PDF report.</p>
          </motion.div>
          <div className="relative my-3 min-h-0 flex-1">
            <LoginFilm readings />
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 [@media(max-height:640px)]:hidden">
            {VEHICLES.map((c, i) => (
              <motion.span key={c.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.08 }} className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-bold text-chrome-ink">
                <c.icon className="size-4 text-accent-ink" /> {c.label}
              </motion.span>
            ))}
          </div>
        </section>
      )}

      {/* sign-in sheet; scrolls on its own only on screens too short for the form */}
      <motion.section
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
        className="theme-light no-scrollbar relative z-10 flex min-h-0 flex-col overflow-y-auto rounded-t-[24px] bg-card px-5 py-4 shadow-[0_-10px_40px_-20px_color-mix(in_srgb,var(--brand-primary)_45%,transparent)] sm:px-10 lg:m-4 lg:rounded-[24px] lg:shadow-pop"
      >
        <div className="relative m-auto w-full max-w-[400px]">
          <div className="text-xs font-bold tracking-[0.18em] text-accent-ink uppercase">Sign in</div>
          <h2 className="mt-1 text-[28px] leading-tight font-extrabold tracking-[-0.035em] text-gradient-ink">Welcome back</h2>
          <p className="mt-1 text-sm text-muted [@media(max-height:700px)]:hidden">Pick a demo role for one-tap access, or use your email.</p>

          <div className="mt-4 grid grid-cols-2 gap-3 [@media(max-height:700px)]:mt-3">
            {DEMO_ACCOUNTS.map((a, i) => {
              const admin = a.label.toLowerCase().includes('admin')
              const Icon = admin ? ClipboardCheck : Smartphone
              const busy = activeDemo === a.email && formState.isSubmitting
              return (
                <motion.button
                  key={a.email}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 + i * 0.08, duration: 0.45, ease: EASE }}
                  onClick={() => signInAsDemo(a.email, a.password)}
                  className={cn('group flex items-center gap-3 rounded-2xl border border-line bg-elevated p-3 text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent-2', busy && 'ring-2 ring-accent')}
                >
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:-rotate-6', admin ? 'bg-accent text-white' : 'bg-violet-soft text-violet')}>
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-extrabold text-ink">{a.label}</span>
                    <span className="block text-[11px] leading-tight font-semibold text-subtle">{admin ? 'Masters & reports' : 'Inspect & report'}</span>
                  </span>
                </motion.button>
              )
            })}
          </div>

          <div className="my-4 flex items-center gap-3 [@media(max-height:700px)]:my-2.5">
            <div className="h-px flex-1 bg-line" />
            <span className="text-xs font-semibold text-subtle">or sign in with email</span>
            <div className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 [@media(max-height:700px)]:space-y-2" noValidate>
            <Field label="Email" htmlFor="email" error={formState.errors.email?.message}>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle" />
                <Input id="email" type="email" autoComplete="username" placeholder="you@company.com" className="pl-11 [@media(max-height:700px)]:h-11" aria-invalid={!!formState.errors.email} {...register('email')} />
              </div>
            </Field>
            <Field label="Password" htmlFor="password" error={formState.errors.password?.message}>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pr-12 pl-11 [@media(max-height:700px)]:h-11"
                  aria-invalid={!!formState.errors.password}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-subtle hover:bg-elevated hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-muted select-none">
              <input type="checkbox" className="size-4 rounded accent-[var(--c-accent)]" {...register('remember')} />
              Keep me signed in on this device
            </label>

            <AnimatePresence>
              {error && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-2 overflow-hidden rounded-2xl bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger">
                  <CircleAlert className="size-4 shrink-0" /> {error}
                </motion.div>
              )}
            </AnimatePresence>

            <Button type="submit" size="lg" block loading={formState.isSubmitting} iconRight={<ArrowRight className="size-4" />}>
              Sign in
            </Button>
          </form>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-subtle [@media(max-height:640px)]:hidden">Demo: {DEMO_ACCOUNTS.map((a) => `${a.email} / ${a.password}`).join(' · ')}</p>
        </div>
      </motion.section>
    </div>
  )
}
