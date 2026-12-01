import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Download, Eye, FilePlus2, FileText, FilterX, Play, Plus, Search, SearchX, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, IconButton } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/Card'
import { Input, Select } from '@/components/ui/Field'
import { EmptyState, Skeleton } from '@/components/ui/Misc'
import { Tabs } from '@/components/ui/Tabs'
import { InspectionTable, type SortKey, type SortState } from '@/components/workspace/InspectionTable'
import { STATUS_META, VERDICT_META } from '@/data/catalog'
import { useCategories, useInspectors } from '@/hooks/useData'
import { appointmentKey, rolePaths, statusCounts, useCoverPhotos, useScopedSummaries } from '@/hooks/useWorkspace'
import { toast } from '@/store/appStore'
import type { InspectionStatus, InspectionSummary, Role } from '@/types'
import { cn, downloadText, toCsv, toDateKey } from '@/utils/format'

const PAGE_SIZE = 10
const ORDER: InspectionStatus[] = ['assigned', 'in_progress', 'submitted', 'sent_back', 'approved']

function sortValue(s: InspectionSummary, key: SortKey): string | number {
  switch (key) {
    case 'vehicle':
      return `${s.booking.vehicle.make} ${s.booking.vehicle.model}`
    case 'customer':
      return s.booking.customer.name
    case 'inspector':
      return s.inspector?.name ?? ''
    case 'date':
      return appointmentKey(s)
    case 'status':
      return ORDER.indexOf(s.inspection.status)
    case 'score':
      return s.inspection.score?.overall ?? -1
  }
}

/** Every inspection the user can see, with status tabs, search, filters, sorting and pages. */
export function InspectionsBrowser({ role }: { role: Role }) {
  const admin = role === 'admin'
  const navigate = useNavigate()
  const paths = rolePaths(role)
  const [params, setParams] = useSearchParams()
  const list = useScopedSummaries()
  const inspectors = useInspectors()
  const categories = useCategories()
  const [sort, setSort] = useState<SortState>({ key: 'date', dir: 'desc' })
  const [page, setPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(() => ['inspector', 'category', 'from', 'to'].some((k) => params.has(k)))

  const q = params.get('q') ?? ''
  const status = (params.get('status') ?? 'all') as InspectionStatus | 'all'
  const inspector = params.get('inspector') ?? 'all'
  const category = params.get('category') ?? 'all'
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (!value || value === 'all') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
    setPage(1)
  }
  const counts = statusCounts(list)

  const rows = useMemo(() => {
    if (!list) return []
    const needle = q.trim().toLowerCase().replace(/\s+/g, '')
    return list
      .filter((s) => {
        if (status !== 'all' && s.inspection.status !== status) return false
        if (inspector !== 'all' && s.inspection.inspectorId !== inspector) return false
        if (category !== 'all' && s.booking.categoryId !== category) return false
        if (from && s.booking.appointmentDate < from) return false
        if (to && s.booking.appointmentDate > to) return false
        if (needle) {
          const hay = [s.booking.vehicle.registration, s.booking.customer.name, s.inspection.reportId, s.booking.vehicle.make, s.booking.vehicle.model, s.booking.customer.phone, s.booking.customer.location].join('|').toLowerCase().replace(/\s+/g, '')
          if (!hay.includes(needle)) return false
        }
        return true
      })
      .sort((a, b) => {
        const av = sortValue(a, sort.key)
        const bv = sortValue(b, sort.key)
        const r = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv))
        return sort.dir === 'asc' ? r : -r
      })
  }, [list, q, status, inspector, category, from, to, sort])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const photos = useCoverPhotos(useMemo(() => pageRows.map((s) => s.inspection.id), [pageRows]))
  const hasFilters = Boolean(q || status !== 'all' || inspector !== 'all' || category !== 'all' || from || to)
  const extraFilters = Number(inspector !== 'all') + Number(category !== 'all') + Number(Boolean(from)) + Number(Boolean(to))

  const onSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'date' || key === 'score' ? 'desc' : 'asc' }))

  const exportCsv = () => {
    const data = [
      ['Report ID', 'Category', 'Registration', 'Make', 'Model', 'Variant', 'Year', 'Fuel', 'Customer', 'Phone', 'Location', 'Inspector', 'Appointment date', 'Time', 'Status', 'Score', 'Verdict', 'Submitted at', 'Completed at'],
      ...rows.map((s) => [
        s.inspection.reportId,
        s.inspection.template.categoryName,
        s.booking.vehicle.registration,
        s.booking.vehicle.make,
        s.booking.vehicle.model,
        s.booking.vehicle.variant,
        s.booking.vehicle.year,
        s.booking.vehicle.fuel,
        s.booking.customer.name,
        s.booking.customer.phone,
        s.booking.customer.location,
        s.inspector?.name ?? '',
        s.booking.appointmentDate,
        s.booking.appointmentTime,
        STATUS_META[s.inspection.status].adminLabel,
        s.inspection.score?.overall ?? '',
        s.inspection.score?.verdict ? VERDICT_META[s.inspection.score.verdict].label : '',
        s.inspection.submittedAt ?? '',
        s.inspection.approvedAt ?? '',
      ]),
    ]
    downloadText(`motospect-inspections-${toDateKey(new Date())}.csv`, toCsv(data))
    toast.success('Export ready', `${rows.length} inspections exported to CSV`)
  }

  const open = (s: InspectionSummary) => navigate(paths.open(s))
  const actions = (s: InspectionSummary) => {
    const st = s.inspection.status
    if (admin)
      return [
        { label: st === 'submitted' ? 'Review inspection' : 'View inspection', icon: st === 'submitted' ? <ShieldCheck className="size-4" /> : <Eye className="size-4" />, onSelect: () => open(s) },
        { label: st === 'approved' ? 'Report & download' : 'Draft report', icon: <FileText className="size-4" />, onSelect: () => navigate(paths.report(s)) },
      ]
    return [
      { label: st === 'assigned' ? 'Start inspection' : st === 'in_progress' ? 'Continue' : st === 'sent_back' ? 'Fix & resubmit' : 'View', icon: st === 'approved' ? <Eye className="size-4" /> : <Play className="size-4" />, onSelect: () => open(s) },
      { label: 'Job details', icon: <Eye className="size-4" />, onSelect: () => navigate(`/inspector/jobs/${s.inspection.id}`) },
      ...(st === 'approved' ? [{ label: 'Report & download', icon: <FileText className="size-4" />, onSelect: () => navigate(paths.report(s)) }] : []),
    ]
  }

  return (
    <div>
      <PageHeader
        title="Inspections"
        subtitle={admin ? 'Every booking from assignment to finished report.' : 'Your assigned, ongoing and completed inspections.'}
        actions={
          admin ? (
            <>
              <Button variant="secondary" icon={<Download className="size-4" />} onClick={exportCsv} disabled={!rows.length}>
                Export CSV
              </Button>
              <Button icon={<FilePlus2 className="size-4" />} onClick={() => navigate(paths.newInspection)}>
                New booking
              </Button>
            </>
          ) : (
            <Button icon={<Plus className="size-4" />} onClick={() => navigate(paths.newInspection)}>
              New inspection
            </Button>
          )
        }
      />

      <section className="card">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 2xl:flex-row 2xl:items-center">
          <Tabs
            variant="pill"
            className="2xl:max-w-[62%]"
            value={status}
            onChange={(v) => setParam('status', v)}
            items={[{ id: 'all' as const, label: 'All', count: list?.length ?? 0 }, ...ORDER.map((st) => ({ id: st, label: STATUS_META[st].adminLabel, count: counts[st] }))]}
          />
          <div className="flex flex-1 items-center gap-2 2xl:justify-end">
            <div className="relative min-w-0 flex-1 md:max-w-96 2xl:max-w-80">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
              <Input value={q} onChange={(e) => setParam('q', e.target.value)} placeholder="Plate, customer, ID…" className="h-11 pl-10" aria-label="Search inspections" />
            </div>
            <Button variant="secondary" icon={<SlidersHorizontal className="size-4" />} onClick={() => setFiltersOpen((o) => !o)} className="h-11" aria-expanded={filtersOpen}>
              <span className="max-sm:hidden">Filters</span>
              {extraFilters > 0 && <span className="tnum grid size-5 place-items-center rounded-full bg-accent text-[11px] text-white">{extraFilters}</span>}
            </Button>
          </div>
        </div>
        <motion.div initial={false} animate={{ height: filtersOpen ? 'auto' : 0, opacity: filtersOpen ? 1 : 0 }} className="overflow-hidden">
          <div className="grid gap-3 border-b border-line bg-surface/60 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
            <Select value={category} onChange={(e) => setParam('category', e.target.value)} aria-label="Filter by template">
              <option value="all">All templates</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            {admin ? (
              <Select value={inspector} onChange={(e) => setParam('inspector', e.target.value)} aria-label="Filter by inspector">
                <option value="all">All inspectors</option>
                {inspectors?.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </Select>
            ) : (
              <span className="max-lg:hidden" />
            )}
            <Input type="date" value={from} onChange={(e) => setParam('from', e.target.value)} aria-label="From date" />
            <Input type="date" value={to} onChange={(e) => setParam('to', e.target.value)} aria-label="To date" />
            <Button variant="ghost" icon={<FilterX className="size-4" />} disabled={!hasFilters} onClick={() => setParams({}, { replace: true })} className="h-12">
              Clear all
            </Button>
          </div>
        </motion.div>

        <div className="px-2 pb-2 sm:px-3">
          {!list ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<SearchX className="size-6" />}
              title={hasFilters ? 'No inspections match' : 'No inspections yet'}
              description={hasFilters ? 'Try another search or clear the filters.' : admin ? 'Create the first booking to get started.' : 'Start a new inspection when a vehicle arrives.'}
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={() => setParams({}, { replace: true })}>
                    Clear filters
                  </Button>
                ) : (
                  <Button onClick={() => navigate(paths.newInspection)}>{admin ? 'New booking' : 'New inspection'}</Button>
                )
              }
            />
          ) : (
            <div key={`${current}-${status}-${sort.key}-${sort.dir}`} className="stagger pt-2">
              <InspectionTable rows={pageRows} photos={photos} onOpen={open} actions={actions} audience={role} showInspector={admin} showCustomer={admin} showScore sort={sort} onSort={onSort} />
            </div>
          )}
        </div>

        {rows.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm sm:flex-row">
            <span className="text-muted">
              Showing <span className="tnum font-semibold text-ink">{(current - 1) * PAGE_SIZE + 1}</span>–<span className="tnum font-semibold text-ink">{Math.min(current * PAGE_SIZE, rows.length)}</span> of{' '}
              <span className="tnum font-semibold text-ink">{rows.length}</span>
            </span>
            <div className="flex items-center gap-1">
              <IconButton label="Previous page" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
                <ChevronLeft className="size-4" />
              </IconButton>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button key={n} onClick={() => setPage(n)} className={cn('tnum size-8 rounded-lg text-[13px] font-semibold transition-colors', n === current ? 'bg-accent text-white' : 'text-muted hover:bg-elevated hover:text-ink')}>
                  {n}
                </button>
              ))}
              <IconButton label="Next page" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>
                <ChevronRight className="size-4" />
              </IconButton>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
