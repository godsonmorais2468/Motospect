import { AnimatePresence, motion } from 'framer-motion'
import { CircleCheck, Cpu, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Field'
import { OBD_DICTIONARY } from '@/data/catalog'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import type { InspectionBundle, ObdCode } from '@/types'
import { cn, uid } from '@/utils/format'

const STATUS_TONE = { active: 'danger', pending: 'warn', history: 'neutral' } as const

export function ObdPanel({ bundle, actions, readOnly }: { bundle: InspectionBundle; actions: InspectionActions; readOnly?: boolean }) {
  const { obdScanDone, obdCodes } = bundle.inspection
  const [code, setCode] = useState('')
  const [desc, setDesc] = useState('')
  const [status, setStatus] = useState<ObdCode['status']>('active')
  const valid = /^[PCBU][0-9A-F]{4}$/.test(code)

  const add = async () => {
    if (!valid) return
    await actions.setObd({ obdCodes: [...obdCodes, { id: uid('obd_'), code, description: desc.trim() || OBD_DICTIONARY[code] || 'Manufacturer-specific code', status }] })
    setCode('')
    setDesc('')
    setStatus('active')
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink">
          <Cpu className="size-4 text-accent-ink" /> Diagnostic scan
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { v: true, label: 'Scan completed' },
            { v: false, label: 'Not performed' },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              disabled={readOnly}
              onClick={() => void actions.setObd({ obdScanDone: o.v })}
              className={cn(
                'h-12 rounded-xl border text-sm font-bold transition-all active:scale-[0.97]',
                obdScanDone === o.v ? (o.v ? 'border-ok bg-ok text-white' : 'border-subtle bg-subtle text-white') : 'border-line-strong bg-surface text-muted',
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        {obdScanDone === false && <p className="mt-3 text-xs text-muted">OBD codes are excluded from the score when the scan was not performed. Explain why in the final summary.</p>}
      </div>

      <AnimatePresence initial={false}>
        {obdScanDone && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="rounded-2xl border border-line bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-ink">Fault codes</span>
                <Badge tone={obdCodes.length ? 'warn' : 'ok'} size="sm">
                  {obdCodes.length ? `${obdCodes.length} recorded` : 'No faults'}
                </Badge>
              </div>
              {obdCodes.length === 0 && (
                <div className="mb-3 flex items-center gap-2 rounded-xl border border-ok/30 bg-ok-soft px-3 py-2.5 text-[13px] font-medium text-ok">
                  <CircleCheck className="size-4" /> No stored, pending or active codes.
                </div>
              )}
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {obdCodes.map((c) => (
                    <motion.div key={c.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -16 }} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
                      <span className="tnum rounded-lg bg-elevated px-2 py-1 font-mono text-sm font-bold text-ink">{c.code}</span>
                      <div className="min-w-0 flex-1 text-[13px] text-muted">{c.description}</div>
                      <Badge tone={STATUS_TONE[c.status]} size="sm">
                        {c.status}
                      </Badge>
                      {!readOnly && (
                        <IconButton label="Remove code" size="sm" onClick={() => void actions.setObd({ obdCodes: obdCodes.filter((x) => x.id !== c.id) })}>
                          <Trash2 className="size-4" />
                        </IconButton>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              {!readOnly && (
                <div className="mt-4 space-y-2 border-t border-line pt-4">
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <Input
                      list="obd-codes"
                      value={code}
                      onChange={(e) => {
                        const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
                        setCode(v)
                        if (OBD_DICTIONARY[v]) setDesc(OBD_DICTIONARY[v])
                      }}
                      placeholder="Code, e.g. P0420"
                      className="tnum font-mono uppercase"
                    />
                    <Select value={status} onChange={(e) => setStatus(e.target.value as ObdCode['status'])} className="w-32">
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="history">History</option>
                    </Select>
                    <datalist id="obd-codes">
                      {Object.entries(OBD_DICTIONARY).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description (auto-filled for common codes)" />
                  <Button block variant="subtle" icon={<Plus className="size-4" />} disabled={!valid} onClick={add}>
                    Add fault code
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
