import { useLiveQuery } from 'dexie-react-hooks'
import { ClipboardList, FileText, LayoutDashboard, LayoutTemplate, LifeBuoy, Settings, UsersRound } from 'lucide-react'
import { useMatches } from 'react-router-dom'
import { AppShell, type NavItem, type ShellNotice } from '@/components/layout/AppShell'
import { db } from '@/database/db'
import { useAuthStore } from '@/store/authStore'
import { relativeTime } from '@/utils/format'
import { AnimatedOutlet } from './RouteStates'

/** What the inspector should know about: new assignments and work sent back. */
function useInspectorNotices(inspectorId: string | undefined) {
  return useLiveQuery(async () => {
    if (!inspectorId) return { notices: [] as ShellNotice[], count: 0 }
    const mine = await db.inspections.where('inspectorId').equals(inspectorId).toArray()
    const ids = new Set(mine.map((i) => i.id))
    const since = new Date(Date.now() - 14 * 86400000).toISOString()
    const entries = (await db.statusHistory.where('at').above(since).toArray())
      .filter((h) => ids.has(h.inspectionId) && (h.to === 'assigned' || h.to === 'sent_back') && h.byRole === 'admin')
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 10)
    const bookings = await db.bookings.bulkGet(entries.map((e) => e.inspectionId))
    const notices: ShellNotice[] = entries.map((e, i) => ({
      id: e.id,
      title: `${bookings[i]?.vehicle.make ?? ''} ${bookings[i]?.vehicle.model ?? ''} · ${bookings[i]?.vehicle.registration ?? ''}`,
      detail: `${e.to === 'sent_back' ? 'Sent back for corrections' : 'New inspection assigned'} · ${relativeTime(e.at)}`,
      tone: e.to === 'sent_back' ? 'danger' : 'accent',
      to: `/inspector/jobs/${e.inspectionId}`,
    }))
    const count = mine.filter((i) => i.status === 'sent_back').length + mine.filter((i) => i.status === 'assigned' && i.createdAt > since).length
    return { notices, count }
  }, [inspectorId])
}

export function InspectorLayout() {
  const matches = useMatches()
  const chrome = !matches.some((m) => (m.handle as { chrome?: boolean } | undefined)?.chrome === false)
  const session = useAuthStore((s) => s.session)
  const activity = useInspectorNotices(session?.inspectorId)

  // The inspection form, preview and finished report are full-screen workspaces.
  if (!chrome)
    return (
      <div className="theme-light min-h-dvh" data-theme-root="theme-light">
        <AnimatedOutlet />
      </div>
    )

  const nav: NavItem[] = [
    { to: '/inspector/jobs', label: 'Dashboard', icon: LayoutDashboard, match: (p) => p === '/inspector/jobs' || p === '/inspector/dashboard' },
    { to: '/inspector/inspections', label: 'Inspections', icon: ClipboardList, match: (p) => p.startsWith('/inspector/inspections') || p.startsWith('/inspector/new') || /^\/inspector\/jobs\/[^/]+$/.test(p) },
    { to: '/inspector/reports', label: 'Reports', icon: FileText, match: (p) => p.startsWith('/inspector/reports') },
    { to: '/inspector/clients', label: 'Clients', icon: UsersRound, match: (p) => p.startsWith('/inspector/clients') },
    { to: '/inspector/templates', label: 'Templates', icon: LayoutTemplate, match: (p) => p.startsWith('/inspector/templates') },
    { to: '/inspector/settings', label: 'Settings', icon: Settings, match: (p) => p.startsWith('/inspector/settings') },
    { to: '/inspector/support', label: 'Support', icon: LifeBuoy, match: (p) => p.startsWith('/inspector/support') },
  ]
  return <AppShell nav={nav} home="/inspector/jobs" settingsPath="/inspector/settings" supportPath="/inspector/support" searchPath="/inspector/inspections" notices={activity?.notices} noticeCount={activity?.count ?? 0} />
}
