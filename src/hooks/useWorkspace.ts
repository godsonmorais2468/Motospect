import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from '@/database/db'
import { useAuthStore } from '@/store/authStore'
import type { InspectionStatus, InspectionSummary, Photograph, Role, StatusHistoryEntry } from '@/types'
import { useInspectionSummaries } from './useData'

/** Inspections the signed-in user works with: everything for an admin, their own for an inspector. */
export function useScopedSummaries() {
  const session = useAuthStore((s) => s.session)
  const all = useInspectionSummaries()
  return useMemo(() => (all ? (session?.role === 'admin' ? all : all.filter((s) => s.inspection.inspectorId === session?.inspectorId)) : undefined), [all, session])
}

/** Where things live for each role, so shared screens link to the right place. */
export function rolePaths(role: Role) {
  if (role === 'admin')
    return {
      dashboard: '/admin/dashboard',
      inspections: '/admin/inspections',
      reports: '/admin/reports',
      templates: '/admin/categories',
      newInspection: '/admin/inspections/new',
      open: (s: InspectionSummary) => `/admin/inspections/${s.inspection.id}/review`,
      report: (s: InspectionSummary) => `/admin/reports/${s.inspection.id}`,
    }
  return {
    dashboard: '/inspector/jobs',
    inspections: '/inspector/inspections',
    reports: '/inspector/reports',
    templates: '/inspector/templates',
    newInspection: '/inspector/new',
    open: (s: InspectionSummary) => {
      const base = `/inspector/jobs/${s.inspection.id}`
      if (s.inspection.status === 'approved') return `${base}/report`
      if (s.inspection.status === 'in_progress') return `${base}/inspection`
      return base
    },
    report: (s: InspectionSummary) => `/inspector/jobs/${s.inspection.id}/report`,
  }
}

export const appointmentKey = (s: InspectionSummary) => `${s.booking.appointmentDate}${s.booking.appointmentTime}`

/** The job to do next: corrections first, then work in progress, then the earliest appointment. */
export function nextInspection(list: InspectionSummary[]) {
  const rank = (s: InspectionSummary) => (s.inspection.status === 'sent_back' ? 0 : s.inspection.status === 'in_progress' ? 1 : 2)
  return list.filter((s) => ['assigned', 'in_progress', 'sent_back'].includes(s.inspection.status)).sort((a, b) => rank(a) - rank(b) || appointmentKey(a).localeCompare(appointmentKey(b)))[0]
}

export function statusCounts(list: InspectionSummary[] | undefined) {
  const c: Record<InspectionStatus, number> = { assigned: 0, in_progress: 0, submitted: 0, sent_back: 0, approved: 0 }
  for (const s of list ?? []) c[s.inspection.status]++
  return c
}

/** Status changes of the last `days` days for the given inspections, oldest first. */
export function useRecentActivity(ids: string[] | undefined, days = 7) {
  const key = ids?.join(',')
  return useLiveQuery(async () => {
    if (!ids) return undefined
    const since = new Date(Date.now() - days * 86400000).toISOString()
    const set = new Set(ids)
    return (await db.statusHistory.where('at').above(since).toArray()).filter((h) => set.has(h.inspectionId))
  }, [key, days])
}

/** Daily counts of one kind of status change over the last `days` days (for the small trend lines). */
export function dailySeries(entries: StatusHistoryEntry[] | undefined, to: InspectionStatus, days = 7) {
  const out = Array.from({ length: days }, () => 0)
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  for (const e of entries ?? []) {
    if (e.to !== to) continue
    const i = Math.floor((new Date(e.at).getTime() - start.getTime()) / 86400000)
    if (i >= 0 && i < days) out[i]++
  }
  return out
}

const COVER_SLOTS = ['front_left', 'front', 'front_right', 'left', 'right', 'rear_left']

/** A real captured photo of each vehicle where one exists (seeded demo photos have no picture). */
export function useCoverPhotos(ids: string[] | undefined) {
  const key = ids?.join(',')
  return useLiveQuery(async () => {
    const map = new Map<string, Photograph>()
    if (!ids?.length) return map
    const photos = await db.photographs.where('inspectionId').anyOf(ids).filter((p) => p.kind === 'mandatory' && Boolean(p.blob)).toArray()
    for (const id of ids) {
      const mine = photos.filter((p) => p.inspectionId === id)
      const best = COVER_SLOTS.map((slot) => mine.find((p) => p.slotId === slot)).find(Boolean) ?? mine[0]
      if (best) map.set(id, best)
    }
    return map
  }, [key])
}
