import { ArrowDown, ArrowUp, ArrowUpDown, MoreVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import { ScorePill, StatusBadge } from '@/components/ui/Badge'
import { IconButton } from '@/components/ui/Button'
import { Menu, type MenuItem } from '@/components/ui/Menu'
import { Avatar } from '@/components/ui/Misc'
import { NumberPlate } from '@/components/vehicle/NumberPlate'
import type { InspectionSummary, Photograph } from '@/types'
import { cn, formatDate, formatTime } from '@/utils/format'
import { VehicleThumb } from './VehicleThumb'

export type SortKey = 'vehicle' | 'customer' | 'inspector' | 'date' | 'status' | 'score'
export interface SortState {
  key: SortKey
  dir: 'asc' | 'desc'
}

interface Props {
  rows: InspectionSummary[]
  photos?: Map<string, Photograph>
  onOpen: (s: InspectionSummary) => void
  actions: (s: InspectionSummary) => MenuItem[]
  audience: 'admin' | 'inspector'
  showInspector?: boolean
  showCustomer?: boolean
  showScore?: boolean
  sort?: SortState
  onSort?: (key: SortKey) => void
  dense?: boolean
}

function Head({ k, sort, onSort, children, className }: { k?: SortKey; sort?: SortState; onSort?: (k: SortKey) => void; children: ReactNode; className?: string }) {
  if (!k || !onSort) return <th className={cn('px-4 py-3 text-left text-xs font-semibold text-subtle', className)}>{children}</th>
  const active = sort?.key === k
  return (
    <th className={cn('px-4 py-3 text-left text-xs font-semibold text-subtle', className)} aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button onClick={() => onSort(k)} className={cn('inline-flex items-center gap-1 transition-colors hover:text-ink', active && 'text-accent')}>
        {children}
        {active ? sort!.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
      </button>
    </th>
  )
}

/** Inspections as a table on wide screens and as stacked rows on phones. */
export function InspectionTable({ rows, photos, onOpen, actions, audience, showInspector, showCustomer, showScore, sort, onSort, dense }: Props) {
  const menu = (s: InspectionSummary) => (
    <div onClick={(e) => e.stopPropagation()}>
      <Menu
        trigger={({ toggle }) => (
          <IconButton label={`Actions for ${s.booking.vehicle.registration}`} size="sm" onClick={toggle}>
            <MoreVertical className="size-4" />
          </IconButton>
        )}
        items={actions(s)}
      />
    </div>
  )
  const when = (s: InspectionSummary) => (
    <>
      <div className="tnum text-[13px] font-medium whitespace-nowrap text-ink">{formatDate(s.booking.appointmentDate, { day: '2-digit', month: 'short', year: 'numeric' })}</div>
      <div className="tnum text-xs text-subtle">{formatTime(s.booking.appointmentTime)}</div>
    </>
  )

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className={cn('w-full border-separate border-spacing-0', dense ? 'min-w-[560px]' : 'min-w-[720px]')}>
          <thead>
            <tr className="bg-surface">
              <Head k="vehicle" sort={sort} onSort={onSort} className="rounded-l-xl">
                Vehicle
              </Head>
              {showCustomer && (
                <Head k="customer" sort={sort} onSort={onSort}>
                  Customer
                </Head>
              )}
              {showInspector && (
                <Head k="inspector" sort={sort} onSort={onSort}>
                  Inspector
                </Head>
              )}
              <Head k="date" sort={sort} onSort={onSort}>
                Inspection date
              </Head>
              <Head className={showCustomer ? 'hidden 2xl:table-cell' : undefined}>Location</Head>
              <Head k="status" sort={sort} onSort={onSort}>
                Status
              </Head>
              {showScore && (
                <Head k="score" sort={sort} onSort={onSort}>
                  Score
                </Head>
              )}
              <Head className="rounded-r-xl text-right">Action</Head>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.inspection.id} onClick={() => onOpen(s)} className="group cursor-pointer transition-colors hover:bg-surface/70">
                <td className={cn('border-b border-line px-4', dense ? 'py-2.5' : 'py-3')}>
                  <div className="flex min-w-0 items-center gap-3">
                    <VehicleThumb summary={s} photo={photos?.get(s.inspection.id)} className="h-11 w-16" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink group-hover:text-accent">
                        {s.booking.vehicle.make} {s.booking.vehicle.model}
                      </div>
                      <div className="mt-1 flex min-w-0 items-center gap-2">
                        <NumberPlate value={s.booking.vehicle.registration} className="shrink-0" />
                        <span className="tnum truncate text-xs text-subtle">{s.inspection.reportId}</span>
                      </div>
                    </div>
                  </div>
                </td>
                {showCustomer && (
                  <td className="border-b border-line px-4">
                    <div className="max-w-[180px] truncate text-[13px] font-medium text-ink">{s.booking.customer.name}</div>
                    <div className="max-w-[180px] truncate text-xs text-subtle">{s.booking.customer.phone}</div>
                  </td>
                )}
                {showInspector && (
                  <td className="border-b border-line px-4">
                    <span className="flex items-center gap-2">
                      <Avatar name={s.inspector?.name ?? '?'} src={s.inspector?.photo} size={26} className="rounded-full" />
                      <span className="max-w-[140px] truncate text-[13px] text-muted">{s.inspector?.name}</span>
                    </span>
                  </td>
                )}
                <td className="border-b border-line px-4">{when(s)}</td>
                <td className={cn('border-b border-line px-4', showCustomer && 'hidden 2xl:table-cell')}>
                  <div className="max-w-[180px] truncate text-[13px] text-muted">{s.booking.customer.location}</div>
                </td>
                <td className="border-b border-line px-4">
                  <StatusBadge status={s.inspection.status} audience={audience} size="sm" />
                </td>
                {showScore && (
                  <td className="border-b border-line px-4">
                    <ScorePill score={s.inspection.score?.overall} />
                  </td>
                )}
                <td className="border-b border-line px-4 text-right">{menu(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-line md:hidden">
        {rows.map((s) => (
          <div key={s.inspection.id} role="link" tabIndex={0} onClick={() => onOpen(s)} onKeyDown={(e) => e.key === 'Enter' && onOpen(s)} className="flex items-center gap-3 py-3">
            <VehicleThumb summary={s} photo={photos?.get(s.inspection.id)} className="h-12 w-16" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-ink">
                {s.booking.vehicle.make} {s.booking.vehicle.model}
              </div>
              <div className="tnum text-xs leading-snug text-subtle">
                {s.booking.vehicle.registration} ·{' '}
                <span className="whitespace-nowrap">
                  {formatDate(s.booking.appointmentDate, { day: 'numeric', month: 'short' })}, {formatTime(s.booking.appointmentTime)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusBadge status={s.inspection.status} audience={audience} size="sm" />
                {showInspector && <span className="truncate text-xs text-subtle">{s.inspector?.name}</span>}
              </div>
            </div>
            {menu(s)}
          </div>
        ))}
      </div>
    </>
  )
}
