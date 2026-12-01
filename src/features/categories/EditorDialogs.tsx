import { motion } from 'framer-motion'
import { Camera, ListChecks, Shapes } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { Chip, Switch } from '@/components/ui/Misc'
import { Dialog } from '@/components/ui/Overlay'
import { MEASUREMENT_UNITS, RED_FLAGS } from '@/data/catalog'
import { HEAD_KIND_META } from '@/services/templateService'
import type { FieldType, HeadKind, MeasurementType, PhotoSlot, RedFlagKey, TemplateItem, TemplateSection, VehicleTag } from '@/types'
import { cn, uid } from '@/utils/format'
import { IconPicker } from './IconPicker'
import { FIELD_TYPES } from './fieldTypes'
import { HEAD_ICON_KEYS } from './categoryUtils'

function Segmented<T extends string | number>({ value, options, onChange, name }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; name: string }) {
  return (
    <div className="relative flex rounded-xl border border-line bg-surface p-1" role="radiogroup">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn('relative h-9 flex-1 rounded-lg px-2 text-[13px] font-semibold transition-colors', active ? 'text-white' : 'text-muted hover:text-ink')}
          >
            {active && <motion.span layoutId={`seg-${name}`} className="absolute inset-0 rounded-lg bg-accent shadow-sm" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------------- Head ---------------- */

export function HeadDialog({
  open,
  head,
  usedKinds,
  nextOrder,
  onClose,
  onSave,
}: {
  open: boolean
  head: TemplateSection | null
  usedKinds: HeadKind[]
  nextOrder: number
  onClose: () => void
  onSave: (h: TemplateSection) => void
}) {
  return (
    <Dialog open={open} onClose={onClose} title={head ? 'Edit head' : 'New head'} description="A head is one section of the inspection, such as Engine or Body." icon={<Shapes className="size-5" />} size="lg">
      {open && <HeadForm key={head?.id ?? 'new'} head={head} usedKinds={usedKinds} nextOrder={nextOrder} onClose={onClose} onSave={onSave} />}
    </Dialog>
  )
}

function HeadForm({ head, usedKinds, nextOrder, onClose, onSave }: { head: TemplateSection | null; usedKinds: HeadKind[]; nextOrder: number; onClose: () => void; onSave: (h: TemplateSection) => void }) {
  const [title, setTitle] = useState(head?.title ?? '')
  const [shortTitle, setShortTitle] = useState(head?.shortTitle ?? '')
  const [description, setDescription] = useState(head?.description ?? '')
  const [weight, setWeight] = useState(String(head?.weight ?? 8))
  const [kind, setKind] = useState<HeadKind>(head?.kind ?? 'checklist')
  const [icon, setIcon] = useState(head?.icon ?? 'ClipboardCheck')
  const w = Number(weight)
  const valid = title.trim().length >= 2 && w > 0 && w <= 100

  const save = () => {
    onSave({
      id: head?.id ?? uid('hd_'),
      order: head?.order ?? nextOrder,
      title: title.trim(),
      shortTitle: shortTitle.trim() || title.trim().split(/\s+(and|&)\s+/i)[0].slice(0, 18),
      description: description.trim(),
      weight: w,
      kind,
      icon,
    })
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <Field label="Head title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Engine and Transmission" autoFocus />
        </Field>
        <Field label="Short title" hint="Shown on step chips">
          <Input value={shortTitle} onChange={(e) => setShortTitle(e.target.value)} placeholder={title.split(' ')[0] || 'Engine'} maxLength={18} />
        </Field>
      </div>
      <Field label="Description">
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What the inspector checks in this head" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <Field label="Score weight" required hint="Share of the overall score" error={weight && !(w > 0 && w <= 100) ? '1 – 100' : undefined}>
          <Input type="number" inputMode="numeric" min={1} max={100} value={weight} onChange={(e) => setWeight(e.target.value)} />
        </Field>
        <Field label="Inspection tool" hint={HEAD_KIND_META[kind].description}>
          <Select value={kind} onChange={(e) => setKind(e.target.value as HeadKind)}>
            {(Object.keys(HEAD_KIND_META) as HeadKind[]).map((k) => (
              <option key={k} value={k} disabled={k !== 'checklist' && k !== head?.kind && usedKinds.includes(k)}>
                {HEAD_KIND_META[k].label}
                {k !== 'checklist' && k !== head?.kind && usedKinds.includes(k) ? ' — used by another head' : ''}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Icon">
        <IconPicker value={icon} onChange={setIcon} keys={HEAD_ICON_KEYS} />
      </Field>
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!valid} onClick={save}>
          {head ? 'Update head' : 'Add head'}
        </Button>
      </div>
    </div>
  )
}

/* ---------------- Checkpoint ---------------- */

const TAGS: { id: VehicleTag; label: string }[] = [
  { id: 'ice', label: 'Engine (non-EV)' },
  { id: 'petrol', label: 'Petrol' },
  { id: 'diesel', label: 'Diesel' },
  { id: 'cng', label: 'CNG' },
  { id: 'electric', label: 'Electric' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'manual', label: 'Manual' },
  { id: 'automatic', label: 'Automatic' },
]

type Requirement = 'mandatory' | 'optional' | 'equipped'

const NAME_HINT: Record<FieldType, string> = { check: 'e.g. Clutch operation', heading: 'e.g. Under the bonnet', text: 'e.g. Service history', image: 'e.g. Engine bay close-up' }

export function ItemDialog({
  open,
  item,
  headId,
  headTitle,
  groups,
  defaultGroup,
  defaultType,
  onClose,
  onSave,
}: {
  defaultType?: FieldType
  open: boolean
  item: TemplateItem | null
  headId: string
  headTitle: string
  groups: string[]
  defaultGroup?: string
  onClose: () => void
  onSave: (item: TemplateItem, another: boolean) => void
}) {
  const [round, setRound] = useState(0)
  return (
    <Dialog open={open} onClose={onClose} title={item ? 'Edit field' : 'New field'} description={`In ${headTitle}`} icon={<ListChecks className="size-5" />} size="lg">
      {open && (
        <ItemForm
          key={`${item?.id ?? 'new'}-${round}`}
          item={item}
          headId={headId}
          groups={groups}
          defaultGroup={defaultGroup}
          defaultType={defaultType}
          onClose={onClose}
          onSave={(i, another) => {
            onSave(i, another)
            if (another) setRound((r) => r + 1)
          }}
        />
      )}
    </Dialog>
  )
}

function ItemForm({ item, headId, groups, defaultGroup, defaultType, onClose, onSave }: { defaultType?: FieldType; item: TemplateItem | null; headId: string; groups: string[]; defaultGroup?: string; onClose: () => void; onSave: (item: TemplateItem, another: boolean) => void }) {
  const [type, setType] = useState<FieldType>(item ? (item.type ?? 'check') : (defaultType ?? 'check'))
  const isCheck = type === 'check'
  const [label, setLabel] = useState(item?.label ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [group, setGroup] = useState(item?.category ?? defaultGroup ?? groups[0] ?? 'General')
  const [weight, setWeight] = useState(item?.weight ?? 3)
  const [req, setReq] = useState<Requirement>(item ? (item.ifEquipped ? 'equipped' : item.mandatory ? 'mandatory' : 'optional') : 'mandatory')
  const [measurement, setMeasurement] = useState<MeasurementType>(item?.measurementType ?? 'none')
  const [tags, setTags] = useState<VehicleTag[]>(item?.applicableVehicleTypes ?? ['all'])
  const [redFlag, setRedFlag] = useState<RedFlagKey | ''>(item?.redFlag ?? '')
  const valid = label.trim().length >= 2 && group.trim().length > 0
  const all = tags.includes('all')

  const toggleTag = (t: VehicleTag) => {
    const base: VehicleTag[] = tags.filter((x) => x !== 'all')
    const next = base.includes(t) ? base.filter((x) => x !== t) : [...base, t]
    setTags(next.length ? next : ['all'])
  }

  const build = (): TemplateItem => ({
    type: isCheck ? undefined : type,
    id: item?.id ?? uid('it_'),
    section: headId,
    category: group.trim(),
    label: label.trim(),
    description: type === 'heading' ? '' : description.trim(),
    weight,
    mandatory: type !== 'heading' && req === 'mandatory',
    ifEquipped: (isCheck && req === 'equipped') || undefined,
    measurementType: isCheck ? measurement : 'none',
    applicableVehicleTypes: tags,
    redFlag: (isCheck && redFlag) || undefined,
  })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Field type">
        {FIELD_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={type === t.id}
            onClick={() => setType(t.id)}
            className={cn('rounded-xl border-2 p-3 text-left transition-colors', type === t.id ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong')}
          >
            <t.icon className={cn('size-5', type === t.id ? 'text-accent' : 'text-muted')} />
            <span className="mt-2 block text-[13px] font-bold text-ink">{t.label}</span>
            <span className="block text-[11px] leading-tight text-subtle">{t.hint}</span>
          </button>
        ))}
      </div>
      <Field label={type === 'heading' ? 'Heading text' : 'Field name'} required>
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={NAME_HINT[type]} autoFocus />
      </Field>
      {type !== 'heading' && (
        <Field label="Instruction for the inspector">
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" className="min-h-16" />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Group" required hint="Fields are grouped under this name">
          <Input list="item-groups" value={group} onChange={(e) => setGroup(e.target.value)} placeholder="e.g. Transmission" />
          <datalist id="item-groups">
            {groups.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
        </Field>
        {isCheck && (
        <Field label="Measurement" hint="Optional reading the inspector can enter">
          <Select value={measurement} onChange={(e) => setMeasurement(e.target.value as MeasurementType)}>
            {(Object.keys(MEASUREMENT_UNITS) as MeasurementType[]).map((m) => (
              <option key={m} value={m}>
                {m === 'none' ? 'No reading' : `${MEASUREMENT_UNITS[m]!.label} (${MEASUREMENT_UNITS[m]!.unit})`}
              </option>
            ))}
          </Select>
        </Field>
        )}
      </div>
      <div className={cn('grid gap-4 sm:grid-cols-2', type === 'heading' && 'hidden')}>
        {isCheck && (
        <Field label="Weight" hint="How much this check counts inside its head">
          <Segmented name="weight" value={weight} onChange={setWeight} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: n }))} />
        </Field>
        )}
        <Field label="Requirement" hint={req === 'equipped' ? 'Inspector marks N/A when the feature is absent' : req === 'optional' ? 'Can be skipped' : 'Must be recorded before submission'}>
          <Segmented
            name="req"
            value={req}
            onChange={setReq}
            options={[
              { value: 'mandatory', label: 'Mandatory' },
              { value: 'optional', label: 'Optional' },
              ...(isCheck ? [{ value: 'equipped' as const, label: 'If fitted' }] : []),
            ]}
          />
        </Field>
      </div>
      <Field label="Applies to" hint={all ? 'Shown for every vehicle in this category' : 'Shown when the vehicle matches any selected tag'}>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={all} onClick={() => setTags(['all'])}>
            All vehicles
          </Chip>
          {TAGS.map((t) => (
            <Chip key={t.id} active={!all && tags.includes(t.id)} onClick={() => toggleTag(t.id)}>
              {t.label}
            </Chip>
          ))}
        </div>
      </Field>
      {isCheck && (
      <Field label="Critical red flag" hint={redFlag ? 'Marking this check Major forces a Not Recommended verdict' : 'Leave off for normal checks'}>
        <Select value={redFlag} onChange={(e) => setRedFlag(e.target.value as RedFlagKey | '')}>
          <option value="">None</option>
          {RED_FLAGS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </Select>
      </Field>
      )}
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        {!item && (
          <Button variant="outline" disabled={!valid} onClick={() => onSave(build(), true)}>
            Save &amp; add another
          </Button>
        )}
        <Button disabled={!valid} onClick={() => onSave(build(), false)}>
          {item ? 'Update field' : 'Add field'}
        </Button>
      </div>
    </div>
  )
}

/* ---------------- Photo slot ---------------- */

export function PhotoSlotDialog({ open, slot, groups, onClose, onSave }: { open: boolean; slot: PhotoSlot | null; groups: string[]; onClose: () => void; onSave: (s: PhotoSlot) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={slot ? 'Edit photo' : 'New photo'} description="Photos the inspector must capture for this category." icon={<Camera className="size-5" />}>
      {open && <PhotoForm key={slot?.id ?? 'new'} slot={slot} groups={groups} onClose={onClose} onSave={onSave} />}
    </Dialog>
  )
}

function PhotoForm({ slot, groups, onClose, onSave }: { slot: PhotoSlot | null; groups: string[]; onClose: () => void; onSave: (s: PhotoSlot) => void }) {
  const [label, setLabel] = useState(slot?.label ?? '')
  const [hint, setHint] = useState(slot?.hint ?? '')
  const [group, setGroup] = useState(slot?.group ?? groups[0] ?? 'Exterior')
  const [required, setRequired] = useState(slot?.required ?? true)
  const valid = label.trim().length >= 2 && group.trim().length > 0
  return (
    <div className="space-y-4">
      <Field label="Photo name" required>
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Engine bay" autoFocus />
      </Field>
      <Field label="Capture hint">
        <Input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="e.g. Bonnet open, full engine bay" />
      </Field>
      <Field label="Group" required>
        <Input list="photo-groups" value={group} onChange={(e) => setGroup(e.target.value)} />
        <datalist id="photo-groups">
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
      </Field>
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3">
        <div>
          <div className="text-sm font-semibold text-ink">Required</div>
          <div className="text-xs text-muted">Submission is blocked until it is captured</div>
        </div>
        <Switch checked={required} onChange={setRequired} label="Required photo" />
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!valid} onClick={() => onSave({ id: slot?.id ?? uid('ps_'), label: label.trim(), hint: hint.trim(), group: group.trim(), required })}>
          {slot ? 'Update photo' : 'Add photo'}
        </Button>
      </div>
    </div>
  )
}
