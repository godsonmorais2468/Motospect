import type { TyreCondition } from '@/types'

export const CONDITION_META: Record<TyreCondition, { label: string; tone: 'ok' | 'warn' | 'danger' }> = {
  good: { label: 'Good', tone: 'ok' },
  attention: { label: 'Attention', tone: 'warn' },
  replace: { label: 'Replace', tone: 'danger' },
}

export function dotAge(dot: string) {
  const m = dot.match(/^(\d{2})(\d{2})$/)
  if (!m) return null
  const week = Number(m[1])
  const year = 2000 + Number(m[2])
  if (week < 1 || week > 53) return null
  const made = new Date(year, 0, 1 + (week - 1) * 7)
  const years = (Date.now() - made.getTime()) / (365.25 * 86400000)
  return years < 0 ? null : Math.round(years * 10) / 10
}
