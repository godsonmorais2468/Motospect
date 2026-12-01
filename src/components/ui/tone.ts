import type { Tone } from '@/data/catalog'

export const TONE: Record<Tone, { text: string; bg: string; border: string; dot: string; solid: string }> = {
  accent: { text: 'text-accent-ink', bg: 'bg-accent-soft', border: 'border-accent/30', dot: 'bg-accent', solid: 'bg-accent text-white' },
  cyan: { text: 'text-info', bg: 'bg-info-soft', border: 'border-info/25', dot: 'bg-info', solid: 'bg-info text-white' },
  ok: { text: 'text-ok', bg: 'bg-ok-soft', border: 'border-ok/30', dot: 'bg-ok', solid: 'bg-ok text-white' },
  warn: { text: 'text-warn', bg: 'bg-warn-soft', border: 'border-warn/30', dot: 'bg-warn', solid: 'bg-warn text-white' },
  danger: { text: 'text-danger', bg: 'bg-danger-soft', border: 'border-danger/30', dot: 'bg-danger', solid: 'bg-danger text-white' },
  violet: { text: 'text-violet', bg: 'bg-violet-soft', border: 'border-violet/30', dot: 'bg-violet', solid: 'bg-violet text-white' },
  neutral: { text: 'text-muted', bg: 'bg-elevated', border: 'border-line-strong', dot: 'bg-subtle', solid: 'bg-subtle text-white' },
}
