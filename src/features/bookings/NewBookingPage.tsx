import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import { CalendarClock, Car, Check, CircleCheck, ClipboardCheck, MapPin, Sparkles, User, UserCheck } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Badge } from '@/components/ui/Badge'
import { CategoryIcon } from '@/components/ui/Brand'
import { Button } from '@/components/ui/Button'
import { Card, KeyValue, PageHeader } from '@/components/ui/Card'
import { Field, Input, InputAffix, Select, Textarea } from '@/components/ui/Field'
import { Avatar } from '@/components/ui/Misc'
import { Dialog } from '@/components/ui/Overlay'
import { FUEL_OPTIONS, TRANSMISSION_OPTIONS } from '@/data/catalog'
import { inspectionRepo } from '@/database/repositories'
import { useCategories, useInspectionSummaries, useInspectors } from '@/hooks/useData'
import { toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import { LUXURY_MAKES } from '@/data/luxury'
import type { FuelType, TransmissionType } from '@/types'
import { cn, formatDate, formatKm, formatRegistration, formatTime, isValidRegistration, mapsUrlFor, toDateKey } from '@/utils/format'

const ALL_MAKES = [...new Set(Object.values(LUXURY_MAKES).flat())].sort()
const MAKE_HINT: Record<string, string> = { cat_bus: 'e.g. Volvo', cat_two_wheeler: 'e.g. Ducati' }
const thisYear = new Date().getFullYear()

const schema = z.object({
  customerName: z.string().trim().min(2, 'Enter the customer name'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?\d[\d\s-]{8,15}\d)$/, 'Enter a valid phone number'),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email')]),
  location: z.string().trim().min(3, 'Enter the inspection location'),
  mapsUrl: z.union([z.literal(''), z.string().trim().url('Enter a valid URL')]),
  date: z.string().min(1, 'Select a date'),
  time: z.string().min(1, 'Select a time'),
  registration: z.string().trim().refine(isValidRegistration, 'Use a valid format, e.g. KL 07 CD 7218'),
  make: z.string().trim().min(2, 'Enter the make'),
  model: z.string().trim().min(1, 'Enter the model'),
  variant: z.string().trim().min(1, 'Enter the variant'),
  year: z.coerce.number().int().min(1990, 'Year looks too old').max(thisYear, `Year cannot be after ${thisYear}`),
  fuel: z.enum(['petrol', 'diesel', 'cng', 'electric', 'hybrid']),
  transmission: z.enum(['manual', 'automatic']),
  odometer: z.coerce.number().int().min(0, 'Invalid reading').max(999999, 'Invalid reading'),
  color: z.string().trim().optional(),
  inspectorId: z.string().min(1, 'Assign an inspector'),
  categoryId: z.string().min(1, 'Choose a vehicle category'),
  notes: z.string().max(500, 'Keep notes under 500 characters').optional(),
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

function Section({ icon, title, subtitle, children, delay = 0 }: { icon: ReactNode; title: string; subtitle: string; children: ReactNode; delay?: number }) {
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">{icon}</div>
          <div>
            <h2 className="text-base font-bold text-ink">{title}</h2>
            <p className="text-[13px] text-muted">{subtitle}</p>
          </div>
        </div>
        {children}
      </Card>
    </motion.section>
  )
}

export default function NewBookingPage() {
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const inspectors = useInspectors()
  const categories = useCategories()
  const summaries = useInspectionSummaries()
  const [confirm, setConfirm] = useState<{ values: FormOut; reportId: string } | null>(null)
  const [saving, setSaving] = useState(false)

  const { register, handleSubmit, formState, control, setValue } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerName: '',
      phone: '+91 ',
      email: '',
      location: '',
      mapsUrl: '',
      date: toDateKey(new Date(Date.now() + 86400000)),
      time: '10:30',
      registration: '',
      make: '',
      model: '',
      variant: '',
      year: thisYear - 3,
      fuel: 'petrol',
      transmission: 'manual',
      odometer: '' as unknown as number,
      color: '',
      inspectorId: '',
      categoryId: '',
      notes: '',
    },
  })
  const e = formState.errors
  const [date, inspectorId, location, notes, categoryId] = useWatch({ control, name: ['date', 'inspectorId', 'location', 'notes', 'categoryId'] })
  const activeCategories = useMemo(() => (categories ?? []).filter((c) => c.status === 'active'), [categories])
  const category = activeCategories.find((c) => c.id === categoryId)
  useEffect(() => {
    if (!categoryId && activeCategories.length) setValue('categoryId', activeCategories[0].id)
  }, [categoryId, activeCategories, setValue])

  const availability = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of summaries ?? []) if (s.booking.appointmentDate === date && s.inspection.status !== 'approved') map.set(s.inspection.inspectorId, (map.get(s.inspection.inspectorId) ?? 0) + 1)
    return map
  }, [summaries, date])

  const onValid = async (values: FormOut) => setConfirm({ values, reportId: await inspectionRepo.nextReportId() })

  const create = async () => {
    if (!confirm || !session) return
    const v = confirm.values
    setSaving(true)
    try {
      const inspection = await inspectionRepo.createBooking(
        {
          customer: { name: v.customerName, phone: v.phone, email: v.email, location: v.location, mapsUrl: v.mapsUrl || mapsUrlFor(v.location) },
          vehicle: {
            registration: formatRegistration(v.registration),
            make: v.make,
            model: v.model,
            variant: v.variant,
            year: v.year,
            fuel: v.fuel as FuelType,
            transmission: v.transmission as TransmissionType,
            odometer: v.odometer,
            color: v.color,
          },
          appointmentDate: v.date,
          appointmentTime: v.time,
          inspectorId: v.inspectorId,
          categoryId: v.categoryId,
          notes: v.notes ?? '',
        },
        { name: session.name, role: 'admin' },
      )
      toast.success('Booking created', `${inspection.reportId} assigned to ${inspectors?.find((i) => i.id === v.inspectorId)?.name}`)
      navigate('/admin/inspections')
    } catch (err) {
      toast.error('Could not create booking', (err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const active = (inspectors ?? []).filter((i) => i.status === 'active')
  const cv = confirm?.values

  return (
    <div>
      <PageHeader eyebrow="Operations" title="New inspection booking" subtitle="Capture customer and vehicle details, then assign a field inspector." />
      <form onSubmit={handleSubmit(onValid)} noValidate className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <Section icon={<User className="size-5" />} title="Customer" subtitle="Who requested the inspection and where it takes place">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Customer name" required error={e.customerName?.message}>
                <Input placeholder="e.g. Anoop Krishnan" aria-invalid={!!e.customerName} {...register('customerName')} />
              </Field>
              <Field label="Phone" required error={e.phone?.message}>
                <Input type="tel" inputMode="tel" placeholder="+91 98470 12345" aria-invalid={!!e.phone} {...register('phone')} />
              </Field>
              <Field label="Email" error={e.email?.message}>
                <Input type="email" placeholder="customer@example.com" aria-invalid={!!e.email} {...register('email')} />
              </Field>
              <Field label="Inspection location" required error={e.location?.message}>
                <Input placeholder="Area, city" aria-invalid={!!e.location} {...register('location')} />
              </Field>
              <Field
                label="Google Maps location URL"
                className="sm:col-span-2"
                error={e.mapsUrl?.message}
                hint={location ? 'Leave empty to auto-generate a Maps search link from the location.' : undefined}
              >
                <div className="relative">
                  <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
                  <Input placeholder="https://maps.google.com/…" className="pl-10" aria-invalid={!!e.mapsUrl} {...register('mapsUrl')} />
                </div>
              </Field>
            </div>
          </Section>

          <Section icon={<CalendarClock className="size-5" />} title="Appointment" subtitle="When the inspector should arrive" delay={0.05}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Inspection date" required error={e.date?.message}>
                <Input type="date" min={toDateKey(new Date())} {...register('date')} />
              </Field>
              <Field label="Inspection time" required error={e.time?.message}>
                <Input type="time" step={900} {...register('time')} />
              </Field>
            </div>
          </Section>

          <Section icon={<Car className="size-5" />} title="Vehicle" subtitle="Pick the category — the inspector gets its checklist" delay={0.1}>
            <div className="mb-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-muted">
                  Vehicle category <span className="text-danger">*</span>
                </span>
                <Link to="/admin/categories" className="text-xs font-semibold text-accent-ink hover:underline">
                  Manage categories
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {activeCategories.map((c) => {
                  const selected = categoryId === c.id
                  return (
                    <label
                      key={c.id}
                      className={cn(
                        'relative flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition-all duration-200',
                        selected ? 'border-accent bg-accent-soft shadow-glow' : 'border-line bg-card hover:-translate-y-0.5 hover:border-line-strong hover:shadow-card',
                      )}
                    >
                      <input type="radio" value={c.id} className="sr-only" {...register('categoryId')} />
                      <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl transition-colors', selected ? 'bg-accent text-white' : 'bg-elevated text-muted')}>
                        <CategoryIcon icon={c.icon} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-ink">{c.name}</span>
                        <span className="block text-xs text-subtle">
                          {c.heads.length} heads · {c.items.length} checks
                        </span>
                      </span>
                      {selected && (
                        <motion.span layoutId="category-check" className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-white">
                          <Check className="size-3.5" strokeWidth={3} />
                        </motion.span>
                      )}
                    </label>
                  )
                })}
              </div>
              {e.categoryId && <p className="mt-1.5 text-xs font-medium text-danger">{e.categoryId.message}</p>}
              {categories && !activeCategories.length && (
                <p className="rounded-xl border border-dashed border-line-strong p-3 text-[13px] text-muted">No active categories. Create one under Categories first.</p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Registration number" required error={e.registration?.message} className="lg:col-span-1">
                <Input
                  placeholder="KL 07 CD 7218"
                  className="tnum font-mono tracking-wide uppercase"
                  aria-invalid={!!e.registration}
                  {...register('registration', { onBlur: (ev) => setValue('registration', formatRegistration(ev.target.value), { shouldValidate: true }) })}
                />
              </Field>
              <Field label="Make" required error={e.make?.message}>
                <Input list="makes" placeholder={MAKE_HINT[categoryId ?? ''] ?? 'e.g. BMW'} aria-invalid={!!e.make} {...register('make')} />
                <datalist id="makes">
                  {(LUXURY_MAKES[categoryId ?? ''] ?? ALL_MAKES).map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </Field>
              <Field label="Model" required error={e.model?.message}>
                <Input placeholder="e.g. Creta" aria-invalid={!!e.model} {...register('model')} />
              </Field>
              <Field label="Variant" required error={e.variant?.message}>
                <Input placeholder="e.g. SX(O) 1.5 CRDi AT" aria-invalid={!!e.variant} {...register('variant')} />
              </Field>
              <Field label="Manufacturing year" required error={e.year?.message}>
                <Input type="number" inputMode="numeric" aria-invalid={!!e.year} {...register('year')} />
              </Field>
              <Field label="Colour">
                <Input placeholder="e.g. Polar White" {...register('color')} />
              </Field>
              <Field label="Fuel type" required>
                <Select {...register('fuel')}>
                  {FUEL_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Transmission" required>
                <Select {...register('transmission')}>
                  {TRANSMISSION_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Odometer reading" required error={e.odometer?.message}>
                <InputAffix affix="km">
                  <Input type="number" inputMode="numeric" placeholder="45000" className="pr-12" aria-invalid={!!e.odometer} {...register('odometer')} />
                </InputAffix>
              </Field>
            </div>
          </Section>
        </div>

        <div className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <Section icon={<UserCheck className="size-5" />} title="Assignment" subtitle={`Availability for ${formatDate(date)}`} delay={0.15}>
            <div className="space-y-2">
              {active.map((i) => {
                const load = availability.get(i.id) ?? 0
                const state = load >= 4 ? { label: 'Fully booked', tone: 'danger' as const } : load >= 2 ? { label: `${load} jobs`, tone: 'warn' as const } : { label: load ? '1 job' : 'Available', tone: 'ok' as const }
                const selected = inspectorId === i.id
                return (
                  <label
                    key={i.id}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all duration-150',
                      selected ? 'border-accent bg-accent-soft shadow-glow' : 'border-line hover:border-line-strong hover:bg-elevated/60',
                    )}
                  >
                    <input type="radio" value={i.id} className="sr-only" {...register('inspectorId')} />
                    <Avatar name={i.name} src={i.photo} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-ink">{i.name}</div>
                      <div className="text-xs text-subtle">
                        {i.employeeId} · {i.city}
                      </div>
                    </div>
                    <Badge tone={state.tone} size="sm" dot>
                      {state.label}
                    </Badge>
                  </label>
                )
              })}
              {e.inspectorId && <p className="text-xs font-medium text-danger">{e.inspectorId.message}</p>}
            </div>
            <Field label="Booking notes" className="mt-4" hint={`${notes?.length ?? 0}/500`} error={e.notes?.message}>
              <Textarea rows={3} placeholder="Access instructions, customer preferences…" {...register('notes')} />
            </Field>
          </Section>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="flex gap-2">
            <Button variant="secondary" size="lg" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" size="lg" block icon={<ClipboardCheck className="size-4" />} loading={formState.isSubmitting}>
              Review booking
            </Button>
          </motion.div>
        </div>
      </form>

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title="Confirm booking"
        description="Review the details before the inspector is notified."
        icon={<Sparkles className="size-5" />}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Edit details
            </Button>
            <Button onClick={create} loading={saving} icon={<CircleCheck className="size-4" />}>
              Create booking
            </Button>
          </>
        }
      >
        {cv && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-accent/30 bg-accent-soft px-4 py-3">
              <span className="text-sm text-muted">Report ID</span>
              <span className="font-mono text-sm font-bold text-accent-ink">{confirm.reportId}</span>
            </div>
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-line p-4">
              <KeyValue label="Category" value={category?.name} />
              <KeyValue label="Checklist" value={category ? `${category.heads.length} heads · ${category.items.length} checks` : undefined} />
              <KeyValue label="Vehicle" value={`${cv.make} ${cv.model}`} />
              <KeyValue label="Registration" value={formatRegistration(cv.registration)} mono />
              <KeyValue label="Variant" value={`${cv.variant} · ${cv.year}`} />
              <KeyValue label="Odometer" value={formatKm(cv.odometer)} />
              <KeyValue label="Customer" value={cv.customerName} />
              <KeyValue label="Phone" value={cv.phone} />
              <KeyValue label="Appointment" value={`${formatDate(cv.date)}, ${formatTime(cv.time)}`} />
              <KeyValue label="Inspector" value={inspectors?.find((i) => i.id === cv.inspectorId)?.name} />
              <KeyValue label="Location" value={cv.location} className="col-span-2" />
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
