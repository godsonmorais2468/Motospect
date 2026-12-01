import { Bell, CalendarDays, ChevronDown, LifeBuoy, LogOut, Search, Settings, ShieldCheck, WifiOff, type LucideIcon } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { DriveDock } from '@/components/layout/DriveDock'
import { NavProgress } from '@/components/feedback/NavProgress'
import { Brand, LogoMark } from '@/components/ui/Brand'
import { ColourPicker } from '@/components/ui/ColourPicker'
import { Menu } from '@/components/ui/Menu'
import { Avatar } from '@/components/ui/Misc'
import { useOnline } from '@/hooks/useUtils'
import { confirmDialog } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import { cn, formatDate, greeting } from '@/utils/format'
import { AnimatedOutlet } from '@/layouts/RouteStates'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  badge?: number
  match: (path: string) => boolean
}

export interface ShellNotice {
  id: string
  title: string
  detail: string
  tone: 'accent' | 'ok' | 'danger' | 'warn'
  to: string
}

export interface ShellProps {
  nav: NavItem[]
  /** Path of the dashboard: the header greets the user there. */
  home: string
  settingsPath: string
  supportPath: string
  searchPath?: string
  notices: ShellNotice[] | undefined
  noticeCount: number
}

const DOT: Record<ShellNotice['tone'], string> = { accent: 'bg-accent', ok: 'bg-ok', danger: 'bg-danger', warn: 'bg-warn' }

function useSignOut() {
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  return async () => {
    const ok = await confirmDialog({ title: 'Sign out?', description: 'Everything you entered is already saved on this device.', confirmLabel: 'Sign out' })
    if (!ok) return
    logout()
    navigate('/login')
  }
}

/** Profile button with settings, support and sign out. */
function AccountMenu({ settingsPath, supportPath }: Pick<ShellProps, 'settingsPath' | 'supportPath'>) {
  const session = useAuthStore((s) => s.session)
  const signOut = useSignOut()
  const navigate = useNavigate()
  return (
    <Menu
      width="w-[232px]"
      trigger={({ toggle, open }) => (
        <button type="button" onClick={toggle} className="flex h-11 items-center gap-2 rounded-xl bg-card px-1.5 text-left shadow-card transition-colors hover:text-accent" aria-label="Account menu">
          <Avatar name={session?.name ?? 'User'} size={32} className="rounded-full" />
          <span className="hidden max-w-[120px] leading-tight min-[1360px]:block">
            <span className="block truncate text-[13px] font-bold text-ink">{session?.name}</span>
            <span className="block truncate text-[11px] text-subtle">{session?.title}</span>
          </span>
          <ChevronDown className={cn('hidden size-4 text-subtle transition-transform sm:block', open && 'rotate-180')} />
        </button>
      )}
      header={
        <div className="border-b border-line px-3 pt-2 pb-2.5">
          <div className="text-sm font-bold text-ink">{session?.name}</div>
          <div className="truncate text-xs text-subtle">{session?.email}</div>
        </div>
      }
      items={[
        { label: 'Settings', icon: <Settings className="size-4" />, onSelect: () => navigate(settingsPath) },
        { label: 'Support', icon: <LifeBuoy className="size-4" />, onSelect: () => navigate(supportPath) },
        { label: 'Sign out', icon: <LogOut className="size-4" />, danger: true, onSelect: () => void signOut() },
      ]}
    />
  )
}

function Notifications({ notices, count }: { notices: ShellNotice[] | undefined; count: number }) {
  const navigate = useNavigate()
  return (
    <Menu
      width="w-[min(340px,calc(100vw-24px))]"
      trigger={({ toggle }) => (
        <button type="button" onClick={toggle} aria-label={`Notifications${count ? `, ${count} new` : ''}`} className="relative grid size-11 place-items-center rounded-xl bg-card text-muted shadow-card transition-colors hover:text-accent">
          <Bell className="size-[19px]" />
          {count > 0 && <span className="tnum absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-canvas">{count > 9 ? '9+' : count}</span>}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="px-3 pt-2 pb-2 text-sm font-bold text-ink">Notifications</div>
          <div className="scroll-thin max-h-80 overflow-y-auto">
            {!notices?.length ? (
              <p className="px-3 py-6 text-center text-[13px] text-subtle">You are all caught up.</p>
            ) : (
              notices.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    close()
                    navigate(n.to)
                  }}
                  className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface"
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOT[n.tone])} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{n.title}</span>
                    <span className="block text-xs text-subtle">{n.detail}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </Menu>
  )
}

function HeaderSearch({ path }: { path: string }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    navigate(`${path}?q=${encodeURIComponent(query.trim())}`)
    setQuery('')
  }
  return (
    <form onSubmit={submit} className="relative hidden xl:block" role="search">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search plate, customer or ID"
        aria-label="Search inspections"
        className="h-11 w-60 rounded-xl 2xl:w-72 border border-transparent bg-card pr-3 pl-10 text-sm text-ink shadow-card outline-none placeholder:text-subtle focus:border-accent"
      />
    </form>
  )
}

/** Header, bottom dock and the animated page area shared by the admin and inspector apps. */
export function AppShell(props: ShellProps & { children?: ReactNode }) {
  const { home, notices, noticeCount, searchPath } = props
  const { pathname } = useLocation()
  const session = useAuthStore((s) => s.session)
  const online = useOnline()
  const signOut = useSignOut()
  const onHome = pathname === home
  const current = props.nav.find((n) => n.match(pathname))

  return (
    <div className="theme-light min-h-dvh [--dock-h:88px] print:[--dock-h:0px]" data-theme-root="theme-light">
      <NavProgress />
      <div className="pb-[var(--dock-h)]">
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-warn-soft px-4 py-1.5 text-xs font-semibold text-warn">
            <WifiOff className="size-3.5" /> Offline. Everything you capture is still saved on this device.
          </div>
        )}
        <header className="relative z-30 mx-auto flex max-w-[1440px] items-center gap-3 px-4 pt-5 pb-2 sm:px-6 lg:px-8 lg:pt-7 print:hidden">
          <Link to={home} className="shrink-0 rounded-xl" aria-label="Go to dashboard">
            {/* on phones the mark is a tile already; a card around it would crowd the greeting */}
            {/* a plain card: no hover movement and no strip on top */}
            <Brand size="xl" className="card hidden py-2.5 pr-6 pl-3 before:hidden lg:flex" />
            <LogoMark size={44} className="lg:hidden" />
          </Link>
          <div className="min-w-0 flex-1">
            {onHome ? (
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-ink sm:text-[22px]">
                  {/* the full greeting does not fit beside the header buttons on a phone */}
                  <span className="sm:hidden">Hi</span>
                  <span className="max-sm:hidden">{greeting()}</span>, {session?.name.split(' ')[0]}!
                </h1>
                <p className="truncate text-xs text-muted max-sm:hidden sm:text-[13px]">Let's keep the roads safer together.</p>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-muted">
                {current && <current.icon className="size-[18px] shrink-0 text-accent" />}
                <span className="truncate">{current?.label}</span>
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {searchPath && <HeaderSearch path={searchPath} />}
            <ColourPicker />
            <Notifications notices={notices} count={noticeCount} />
            <span className="hidden h-11 items-center gap-2 rounded-xl bg-card px-4 text-[13px] font-semibold text-ink whitespace-nowrap shadow-card md:inline-flex">
              <CalendarDays className="size-4 text-accent" />
              {formatDate(new Date(), { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            <AccountMenu settingsPath={props.settingsPath} supportPath={props.supportPath} />
          </div>
        </header>
        <main className="relative mx-auto w-full max-w-[1440px] px-4 pt-3 pb-8 sm:px-6 lg:px-8 print:p-0">
          {props.children ?? <AnimatedOutlet />}
        </main>
        <footer className="mx-auto hidden max-w-[1440px] px-4 pb-6 sm:px-6 md:block lg:px-8 print:hidden">
          <div className="flex items-center justify-between rounded-2xl bg-card/70 px-5 py-3 text-xs text-subtle shadow-card">
            <span className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent" />
              <span className="font-bold text-ink">Motospect</span> v1.0 <span className="text-line-strong">|</span> Professional Vehicle Inspection Platform
            </span>
            <span className="font-semibold">Drive with Confidence · Inspect · Verify · Report</span>
          </div>
        </footer>
      </div>
      <DriveDock nav={props.nav} onSignOut={() => void signOut()} />
    </div>
  )
}
