import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import { Briefcase, Camera, CircleCheck, Mail, MoreHorizontal, Pencil, Phone, Power, Search, UserPlus, Users } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Badge, ScorePill, StatusBadge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Card, PageHeader } from '@/components/ui/Card'
import { Field, Input, Select } from '@/components/ui/Field'
import { Menu } from '@/components/ui/Menu'
import { Avatar, EmptyState, Skeleton } from '@/components/ui/Misc'
import { Dialog } from '@/components/ui/Overlay'
import { ProgressBar } from '@/components/ui/Progress'
import { Tabs } from '@/components/ui/Tabs'
import { db } from '@/database/db'
import { userRepo } from '@/database/repositories'
import { useInspectionSummaries, useInspectors } from '@/hooks/useData'
import { imageToDataUrl } from '@/services/imageService'
import { confirmDialog, toast } from '@/store/appStore'
import type { Inspector, InspectionSummary } from '@/types'
import { formatDate, formatScore, nowIso, uid } from '@/utils/format'

const schema = z.object({
  name: z.string().trim().min(2, 'Enter the full name'),
  email: z.string().trim().email('Enter a valid email'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?\d[\d\s-]{8,15}\d)$/, 'Enter a valid phone number'),
  employeeId: z.string().trim().min(3, 'Enter the employee ID'),
  city: z.string().trim().min(2, 'Enter the base city'),
  status: z.enum(['active', 'inactive']),
})
type Values = z.infer<typeof schema>

function InspectorForm({ initial, onClose }: { initial: Inspector | null; onClose: () => void }) {
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null)
  const fileRef = useRef<HTMLInputElement>(null)
  const { register, handleSubmit, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? { name: initial.name, email: initial.email, phone: initial.phone, employeeId: initial.employeeId, city: initial.city, status: initial.status }
      : { name: '', email: '', phone: '+91 ', employeeId: `MS-INS-${1060 + Math.floor(Math.random() * 900)}`, city: 'Kochi', status: 'active' },
  })
  const e = formState.errors

  const submit = async (v: Values) => {
    const clash = await db.inspectors.where('email').equalsIgnoreCase(v.email).first()
    const userClash = await db.users.where('email').equalsIgnoreCase(v.email).first()
    if ((clash && clash.id !== initial?.id) || (userClash && userClash.inspectorId !== initial?.id)) {
      setError('email', { message: 'This email is already in use' })
      return
    }
    const record: Inspector = { id: initial?.id ?? uid('ins_'), joinedAt: initial?.joinedAt ?? nowIso(), photo, ...v }
    await userRepo.saveInspector(record)
    toast.success(initial ? 'Inspector updated' : 'Inspector added', initial ? v.name : `${v.name} can sign in with password Inspector@123`)
    onClose()
  }

  return (
    <form id="inspector-form" onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div className="flex items-center gap-4">
        <Avatar name={initial?.name ?? 'New Inspector'} src={photo} size={64} />
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<Camera className="size-4" />} onClick={() => fileRef.current?.click()}>
            {photo ? 'Change photo' : 'Upload photo'}
          </Button>
          {photo && (
            <Button variant="ghost" size="sm" onClick={() => setPhoto(null)}>
              Remove
            </Button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (ev) => {
            const f = ev.target.files?.[0]
            if (f) setPhoto(await imageToDataUrl(f, 256))
          }}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required error={e.name?.message}>
          <Input aria-invalid={!!e.name} {...register('name')} />
        </Field>
        <Field label="Employee ID" required error={e.employeeId?.message}>
          <Input className="font-mono" aria-invalid={!!e.employeeId} {...register('employeeId')} />
        </Field>
        <Field label="Email" required error={e.email?.message}>
          <Input type="email" aria-invalid={!!e.email} {...register('email')} />
        </Field>
        <Field label="Phone" required error={e.phone?.message}>
          <Input type="tel" aria-invalid={!!e.phone} {...register('phone')} />
        </Field>
        <Field label="Base city" required error={e.city?.message}>
          <Input aria-invalid={!!e.city} {...register('city')} />
        </Field>
        <Field label="Status">
          <Select {...register('status')}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </Field>
      </div>
      {!initial && <p className="rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-xs text-muted">A login is created with the default prototype password Inspector@123.</p>}
    </form>
  )
}

interface Row {
  inspector: Inspector
  jobs: InspectionSummary[]
  open: number
  completed: number
  avg: number | null
  rate: number
}

export default function InspectorsPage() {
  const inspectors = useInspectors()
  const summaries = useInspectionSummaries()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'active' | 'inactive' | 'all'>('active')
  const [editing, setEditing] = useState<Inspector | null | 'new'>(null)
  const [viewing, setViewing] = useState<Row | null>(null)

  const rows = useMemo<Row[]>(() => {
    if (!inspectors || !summaries) return []
    return inspectors.map((inspector) => {
      const jobs = summaries.filter((s) => s.inspection.inspectorId === inspector.id)
      const done = jobs.filter((s) => s.inspection.status === 'approved')
      const avg = done.length ? done.reduce((a, s) => a + (s.inspection.score?.overall ?? 0), 0) / done.length : null
      return {
        inspector,
        jobs: jobs.sort((a, b) => b.booking.appointmentDate.localeCompare(a.booking.appointmentDate)),
        open: jobs.filter((s) => s.inspection.status !== 'approved').length,
        completed: done.length,
        avg,
        rate: jobs.length ? Math.round(((done.length + jobs.filter((s) => s.inspection.status === 'submitted').length) / jobs.length) * 100) : 0,
      }
    })
  }, [inspectors, summaries])

  const visible = rows.filter(
    (r) =>
      (tab === 'all' || r.inspector.status === tab) &&
      [r.inspector.name, r.inspector.email, r.inspector.employeeId, r.inspector.city].join(' ').toLowerCase().includes(query.toLowerCase()),
  )

  const toggleStatus = async (i: Inspector) => {
    const deactivate = i.status === 'active'
    const ok = await confirmDialog({
      title: deactivate ? `Deactivate ${i.name}?` : `Reactivate ${i.name}?`,
      description: deactivate ? 'They will no longer be able to sign in or receive new assignments. Existing inspections are preserved.' : 'They will be able to sign in and receive new assignments again.',
      confirmLabel: deactivate ? 'Deactivate' : 'Reactivate',
      tone: deactivate ? 'danger' : 'primary',
    })
    if (!ok) return
    await userRepo.setInspectorStatus(i.id, deactivate ? 'inactive' : 'active')
    toast.success(deactivate ? 'Inspector deactivated' : 'Inspector reactivated', i.name)
  }

  return (
    <div>
      <PageHeader
        eyebrow="Management"
        title="Inspectors"
        subtitle="Manage your field team, their access and performance."
        actions={
          <Button icon={<UserPlus className="size-4" />} onClick={() => setEditing('new')}>
            Add inspector
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          variant="pill"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'active', label: 'Active', count: rows.filter((r) => r.inspector.status === 'active').length },
            { id: 'inactive', label: 'Inactive', count: rows.filter((r) => r.inspector.status === 'inactive').length },
            { id: 'all', label: 'All', count: rows.length },
          ]}
        />
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search inspectors…" className="pl-10" />
        </div>
      </div>

      {!inspectors || !summaries ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState icon={<Users className="size-6" />} title="No inspectors found" description="Adjust the search or add a new inspector to your team." action={<Button onClick={() => setEditing('new')}>Add inspector</Button>} />
        </Card>
      ) : (
        <motion.div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" initial="h" animate="s" variants={{ h: {}, s: { transition: { staggerChildren: 0.05 } } }}>
          {visible.map((r) => (
            <motion.div key={r.inspector.id} variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0 } }}>
              <Card hover className="flex h-full flex-col p-4 sm:p-5">
                {/* driving-licence band */}
                <div className="-mx-5 -mt-5 mb-4 flex max-sm:hidden items-center justify-between rounded-[11px_29px_0_0] bg-gradient-to-r from-navy to-brand-700 py-2 pr-6 pl-5 text-[10px] font-bold tracking-[0.14em] text-white uppercase">
                  Inspector licence
                  <span className="h-4 w-6 rounded-[4px] bg-gradient-to-br from-[#ffe9a3] to-[#d9ab3f]" aria-hidden />
                </div>
                <div className="flex items-start gap-3">
                  <Avatar name={r.inspector.name} src={r.inspector.photo} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-base font-bold text-ink">{r.inspector.name}</h3>
                    </div>
                    <div className="font-mono text-xs text-subtle">{r.inspector.employeeId}</div>
                    <div className="mt-1 sm:mt-1.5">
                      <Badge tone={r.inspector.status === 'active' ? 'ok' : 'neutral'} size="sm" dot>
                        {r.inspector.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </div>
                  <Menu
                    trigger={({ toggle }) => (
                      <IconButton label="Inspector actions" size="sm" onClick={toggle}>
                        <MoreHorizontal className="size-4" />
                      </IconButton>
                    )}
                    items={[
                      { label: 'Edit details', icon: <Pencil className="size-4" />, onSelect: () => setEditing(r.inspector) },
                      { label: 'View jobs', icon: <Briefcase className="size-4" />, onSelect: () => setViewing(r) },
                      { label: r.inspector.status === 'active' ? 'Deactivate' : 'Reactivate', icon: <Power className="size-4" />, danger: r.inspector.status === 'active', onSelect: () => void toggleStatus(r.inspector) },
                    ]}
                  />
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-muted sm:mt-4 sm:text-[13px]">
                  <div className="flex items-center gap-2 truncate">
                    <Mail className="size-3.5 shrink-0 text-subtle" /> {r.inspector.email}
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="size-3.5 shrink-0 text-subtle" /> {r.inspector.phone} · {r.inspector.city}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-line bg-surface/50 p-2 text-center sm:mt-5 sm:p-3">
                  <div>
                    <div className="tnum text-lg font-extrabold text-ink">{r.open}</div>
                    <div className="text-[11px] text-subtle">Open jobs</div>
                  </div>
                  <div>
                    <div className="tnum text-lg font-extrabold text-ink">{r.completed}</div>
                    <div className="text-[11px] text-subtle">Completed</div>
                  </div>
                  <div>
                    <div className="tnum text-lg font-extrabold text-ink">{formatScore(r.avg)}</div>
                    <div className="text-[11px] text-subtle">Avg score</div>
                  </div>
                </div>
                <div className="mt-3 sm:mt-4">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-muted">Completion rate</span>
                    <span className="tnum font-semibold text-ink">{r.rate}%</span>
                  </div>
                  <ProgressBar value={r.rate} tone={r.rate >= 75 ? 'ok' : r.rate >= 50 ? 'warn' : 'accent'} height="h-2" />
                </div>
                <div className="mt-auto pt-3 sm:pt-4">
                  <Button variant="secondary" size="sm" block icon={<Briefcase className="size-4" />} onClick={() => setViewing(r)}>
                    View {r.jobs.length} jobs
                  </Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add inspector' : 'Edit inspector'}
        description={editing === 'new' ? 'Create a field inspector profile and login.' : 'Update profile and access status.'}
        icon={<UserPlus className="size-5" />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="inspector-form" icon={<CircleCheck className="size-4" />}>
              Save inspector
            </Button>
          </>
        }
      >
        {editing !== null && <InspectorForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      </Dialog>

      <Dialog open={!!viewing} onClose={() => setViewing(null)} title={viewing?.inspector.name} description={`${viewing?.jobs.length ?? 0} inspections assigned`} size="lg" icon={<Briefcase className="size-5" />}>
        {viewing && (
          <div className="-mx-2 divide-y divide-line">
            {viewing.jobs.length === 0 && <p className="py-8 text-center text-sm text-muted">No inspections assigned yet.</p>}
            {viewing.jobs.map((s) => (
              <button
                key={s.inspection.id}
                onClick={() => navigate(s.inspection.status === 'approved' ? `/admin/reports/${s.inspection.id}` : `/admin/inspections/${s.inspection.id}/review`)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-elevated"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-ink">
                    <span className="font-mono">{s.booking.vehicle.registration}</span> · {s.booking.vehicle.make} {s.booking.vehicle.model}
                  </div>
                  <div className="text-xs text-subtle">
                    {s.inspection.reportId} · {formatDate(s.booking.appointmentDate)} · {s.booking.customer.name}
                  </div>
                </div>
                <StatusBadge status={s.inspection.status} size="sm" />
                <ScorePill score={s.inspection.score?.overall} />
              </button>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  )
}
