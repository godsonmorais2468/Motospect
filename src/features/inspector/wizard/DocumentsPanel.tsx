import { FileCheck2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { KeyValue } from '@/components/ui/Card'
import { Field, Input, Select } from '@/components/ui/Field'
import { Switch } from '@/components/ui/Misc'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { useDebouncedCallback } from '@/hooks/useUtils'
import type { InspectionBundle, VehicleDocuments } from '@/types'
import { cn, formatKm } from '@/utils/format'

function TextDoc({
  label,
  field,
  docs,
  onSave,
  required,
  type = 'text',
  placeholder,
  transform,
  mono,
  readOnly,
}: {
  label: string
  field: keyof VehicleDocuments
  docs: Partial<VehicleDocuments>
  onSave: (patch: Partial<VehicleDocuments>) => void
  required?: boolean
  type?: string
  placeholder?: string
  transform?: (v: string) => string
  mono?: boolean
  readOnly?: boolean
}) {
  const external = (docs[field] as string | undefined) ?? ''
  const [value, setValue] = useState(external)
  const [focused, setFocused] = useState(false)
  const dirty = useRef(false)
  useEffect(() => {
    if (external === value) dirty.current = false
    if (!focused && !dirty.current) setValue(external)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [external, focused])
  const save = useDebouncedCallback((v: string) => onSave({ [field]: v } as Partial<VehicleDocuments>), 450)
  const inputId = `doc-${field}`
  return (
    <Field label={label} required={required} htmlFor={inputId}>
      <Input
        id={inputId}
        type={type}
        value={value}
        disabled={readOnly}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const v = transform ? transform(e.target.value) : e.target.value
          dirty.current = true
          setValue(v)
          save(v)
        }}
        className={cn(mono && 'tnum font-mono tracking-wide', required && !value.trim() && 'border-warn/60')}
      />
    </Field>
  )
}

function Stepper({ label, value, onChange, options, required, readOnly }: { label: string; value: number | null | undefined; onChange: (v: number) => void; options: number[]; required?: boolean; readOnly?: boolean }) {
  return (
    <Field label={label} required={required}>
      <div className="grid grid-cols-4 gap-2">
        {options.map((n) => (
          <button
            key={n}
            type="button"
            disabled={readOnly}
            onClick={() => onChange(n)}
            className={cn(
              'tnum h-11 rounded-xl border text-[15px] font-bold transition-all active:scale-95',
              value === n ? 'border-accent bg-accent text-white' : 'border-line-strong bg-surface text-muted hover:text-ink',
            )}
          >
            {n === options[options.length - 1] ? `${n}+` : n}
          </button>
        ))}
      </div>
    </Field>
  )
}

export function DocumentsPanel({ bundle, actions, readOnly }: { bundle: InspectionBundle; actions: InspectionActions; readOnly?: boolean }) {
  const docs = bundle.inspection.documents
  const v = bundle.booking.vehicle
  const save = (patch: Partial<VehicleDocuments>) => void actions.setDocuments(patch)
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink">
          <FileCheck2 className="size-4 text-accent-ink" /> Booking details
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <KeyValue label="Registration" value={v.registration} mono />
          <KeyValue label="Make & model" value={`${v.make} ${v.model}`} />
          <KeyValue label="Variant" value={v.variant} />
          <KeyValue label="Year" value={v.year} />
          <KeyValue label="Fuel · Transmission" value={`${v.fuel} · ${v.transmission}`} className="capitalize" />
          <KeyValue label="Odometer (booking)" value={formatKm(v.odometer)} />
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-4 text-[13px] font-semibold text-ink">Identity &amp; registration</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextDoc label="VIN / chassis number" field="vin" docs={docs} onSave={save} required mono placeholder="17 characters" transform={(s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17)} readOnly={readOnly} />
          <TextDoc label="Engine number" field="engineNumber" docs={docs} onSave={save} required mono transform={(s) => s.toUpperCase()} readOnly={readOnly} />
          <TextDoc label="Registration date" field="registrationDate" docs={docs} onSave={save} required type="date" readOnly={readOnly} />
          <TextDoc label="Manufacturing month" field="manufacturingDate" docs={docs} onSave={save} placeholder="e.g. Apr 2018" readOnly={readOnly} />
          <TextDoc label="Registering authority (RTO)" field="rto" docs={docs} onSave={save} readOnly={readOnly} />
          <TextDoc label="Body colour" field="color" docs={docs} onSave={save} readOnly={readOnly} />
          <Stepper label="Number of owners" required value={docs.ownerCount} options={[1, 2, 3, 4]} onChange={(n) => save({ ownerCount: n })} readOnly={readOnly} />
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-4 text-[13px] font-semibold text-ink">Insurance, tax &amp; finance</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Insurance type">
            <Select value={docs.insuranceType ?? ''} disabled={readOnly} onChange={(e) => save({ insuranceType: e.target.value })}>
              <option value="">Not recorded</option>
              <option>Comprehensive</option>
              <option>Zero depreciation</option>
              <option>Third party</option>
              <option>Expired</option>
            </Select>
          </Field>
          <TextDoc label="Insurance valid until" field="insuranceExpiry" docs={docs} onSave={save} type="date" readOnly={readOnly} />
          <TextDoc label="Road tax validity" field="roadTaxValidity" docs={docs} onSave={save} placeholder="e.g. One-time (15 years)" readOnly={readOnly} />
          <TextDoc label="PUC valid until" field="pucExpiry" docs={docs} onSave={save} type="date" readOnly={readOnly} />
          <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 sm:col-span-2">
            <div>
              <div className="text-sm font-semibold text-ink">Hypothecation</div>
              <div className="text-xs text-muted">Vehicle is financed / under loan</div>
            </div>
            <Switch checked={!!docs.hypothecation} onChange={(b) => save({ hypothecation: b })} label="Hypothecation" disabled={readOnly} />
          </div>
          {docs.hypothecation && <TextDoc label="Financer" field="financer" docs={docs} onSave={save} placeholder="Bank / NBFC" readOnly={readOnly} />}
        </div>
      </div>
    </div>
  )
}
