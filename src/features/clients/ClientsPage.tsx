import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Mail, MapPin, Navigation, Phone, Search, SearchX, UsersRound, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { StatusBadge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Field'
import { VehicleThumb } from '@/components/workspace/VehicleThumb'
import { Avatar, EmptyState, Skeleton } from '@/components/ui/Misc'
import { BottomSheet } from '@/components/ui/Overlay'
import { useMediaQuery } from '@/hooks/useUtils'
import { appointmentKey, rolePaths, useScopedSummaries } from '@/hooks/useWorkspace'
import { useAuthStore } from '@/store/authStore'
import type { InspectionSummary } from '@/types'
import { formatDate } from '@/utils/format'

interface Client {
  key: string
  name: string
  phone: string
  email: string
  location: string
  mapsUrl: string
  inspections: InspectionSummary[]
  vehicles: string[]
  last: string
}

/** Customers are taken from the bookings: one client per phone number (or name when there is none). */
function groupClients(list: InspectionSummary[]): Client[] {
  const map = new Map<string, Client>()
  for (const s of list) {
    const c = s.booking.customer
    const key = (c.phone.replace(/\D/g, '') || c.name.toLowerCase()).trim()
    const entry = map.get(key) ?? { key, name: c.name, phone: c.phone, email: c.email, location: c.location, mapsUrl: c.mapsUrl, inspections: [], vehicles: [], last: '' }
    entry.inspections.push(s)
    if (!entry.vehicles.includes(s.booking.vehicle.registration)) entry.vehicles.push(s.booking.vehicle.registration)
    if (appointmentKey(s) > entry.last) {
      entry.last = appointmentKey(s)
      entry.location = c.location
      entry.email = c.email || entry.email
    }
    map.set(key, entry)
  }
  return [...map.values()].sort((a, b) => b.last.localeCompare(a.last))
}

export default function ClientsPage() {
  const navigate = useNavigate()
  const role = useAuthStore((s) => s.session?.role ?? 'inspector')
  const paths = rolePaths(role)
  const list = useScopedSummaries()
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const clients = useMemo(() => groupClients(list ?? []), [list])
  const shown = clients.filter((c) => !q || `${c.name} ${c.phone} ${c.email} ${c.location} ${c.vehicles.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  const client = clients.find((c) => c.key === selected)
  // phones have no room beside the list, so a client opens as a sheet over it
  const beside = useMediaQuery('(min-width: 1024px)')

  const details = (c: Client) => (
    <>
      <div className="space-y-2.5 text-sm text-ink">
        {c.phone && (
          <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="flex items-center gap-2.5 hover:text-accent">
            <Phone className="size-4 text-accent" /> {c.phone}
          </a>
        )}
        {c.email && (
          <a href={`mailto:${c.email}`} className="flex items-center gap-2.5 truncate hover:text-accent">
            <Mail className="size-4 shrink-0 text-accent" /> <span className="truncate">{c.email}</span>
          </a>
        )}
        <div className="flex items-center gap-2.5">
          <MapPin className="size-4 shrink-0 text-accent" /> {c.location}
        </div>
      </div>
      {c.mapsUrl && (
        <a href={c.mapsUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent-soft text-sm font-semibold text-accent hover:bg-brand-200">
          <Navigation className="size-4" /> Directions
        </a>
      )}
      <div className="eyebrow mt-5 mb-2">Inspections</div>
      <div className="space-y-2">
        {c.inspections.map((s) => (
          <button key={s.inspection.id} onClick={() => navigate(paths.open(s))} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition-colors hover:border-accent/30 hover:bg-surface">
            <VehicleThumb summary={s} className="h-10 w-14" iconClassName="size-4" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-ink">
                {s.booking.vehicle.make} {s.booking.vehicle.model}
              </span>
              <span className="tnum block text-[11px] text-subtle">
                {s.booking.vehicle.registration} · {formatDate(s.booking.appointmentDate)}
              </span>
            </span>
            <StatusBadge status={s.inspection.status} audience={role} size="sm" />
          </button>
        ))}
      </div>
    </>
  )
  const countsOf = (c: Client) => `${c.inspections.length} inspection${c.inspections.length === 1 ? '' : 's'} · ${c.vehicles.length} vehicle${c.vehicles.length === 1 ? '' : 's'}`

  return (
    <div>
      <PageHeader
        title="Clients"
        subtitle="Customers and their vehicles, taken from inspection bookings."
        aside={
          <span className="inline-flex h-11 items-center gap-2 rounded-xl bg-card px-4 text-sm font-semibold text-ink shadow-card">
            <UsersRound className="size-4 text-accent" /> <span className="tnum">{clients.length}</span> clients
          </span>
        }
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card">
          <div className="border-b border-line p-4 sm:p-5">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, plate or area" className="h-11 pl-10" aria-label="Search clients" />
            </div>
          </div>
          {!list ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <EmptyState icon={<SearchX className="size-6" />} title={clients.length ? 'No clients match' : 'No clients yet'} description="Clients appear when an inspection is booked." />
          ) : (
            <ul className="stagger divide-y divide-line">
              {shown.map((c) => (
                <li key={c.key}>
                  <button onClick={() => setSelected(c.key)} className={`flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-surface sm:px-5 ${selected === c.key ? 'bg-accent-soft/60' : ''}`}>
                    <Avatar name={c.name} size={42} className="rounded-full" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{c.name}</span>
                      <span className="block truncate text-xs text-subtle">
                        {c.phone || 'No phone'}
                        <span className="max-sm:hidden"> · </span>
                        <span className="max-sm:block max-sm:truncate">{c.location}</span>
                      </span>
                    </span>
                    <span className="hidden text-right text-xs text-subtle sm:block">
                      <span className="tnum block text-sm font-semibold text-ink">{c.inspections.length}</span>
                      inspection{c.inspections.length === 1 ? '' : 's'}
                    </span>
                    <ChevronRight className="size-4 text-subtle" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {beside && (
          <AnimatePresence mode="wait">
            {client ? (
              <motion.aside key={client.key} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} className="card sticky top-6 self-start p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={client.name} size={52} className="rounded-full" />
                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-bold text-ink">{client.name}</div>
                    <div className="text-xs text-subtle">{countsOf(client)}</div>
                  </div>
                  <button onClick={() => setSelected(null)} className="grid size-8 place-items-center rounded-lg text-subtle hover:bg-surface" aria-label="Close">
                    <X className="size-4" />
                  </button>
                </div>
                <div className="mt-4">{details(client)}</div>
              </motion.aside>
            ) : (
              <motion.aside key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card self-start p-8 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent-soft text-accent">
                  <UsersRound className="size-6" />
                </span>
                <div className="mt-3 font-semibold text-ink">Select a client</div>
                <p className="text-[13px] text-subtle">Contact details and inspection history appear here.</p>
              </motion.aside>
            )}
          </AnimatePresence>
        )}
      </div>
      <BottomSheet open={!beside && !!client} onClose={() => setSelected(null)} title={client?.name ?? ''} subtitle={client ? countsOf(client) : undefined}>
        {client && details(client)}
      </BottomSheet>
    </div>
  )
}
