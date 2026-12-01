import { zodResolver } from '@hookform/resolvers/zod'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Camera, ChevronLeft, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { CategoryIcon } from '@/components/ui/Brand'
import { Button, IconButton } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Field'
import { Skeleton } from '@/components/ui/Misc'
import { FUEL_OPTIONS, TRANSMISSION_OPTIONS } from '@/data/catalog'
import { inspectionRepo } from '@/database/repositories'
import { useCategories } from '@/hooks/useData'
import { startInspection } from '@/services/workflowService'
import { toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import type { FuelType, TransmissionType, VehicleCategory } from '@/types'
import { formatRegistration, isValidRegistration, mapsUrlFor, toDateKey } from '@/utils/format'

const thisYear = new Date().getFullYear()

const schema = z.object({
  registration: z.string().trim().refine(isValidRegistration, 'Use a valid number, e.g. KL 07 CD 7218'),
  make: z.string().trim().min(2, 'Enter the make'),
  model: z.string().trim().min(1, 'Enter the model'),
  variant: z.string().trim(),
  year: z.coerce.number().int().min(1990, 'Year looks too old').max(thisYear, `Not after ${thisYear}`),
  fuel: z.enum(['petrol', 'diesel', 'cng', 'electric', 'hybrid']),
  transmission: z.enum(['manual', 'automatic']),
  odometer: z.string().trim().regex(/^\d{1,6}$/, 'Enter the reading in km'),
  color: z.string().trim(),
  customerName: z.string().trim().min(2, 'Enter the customer name'),
  phone: z.union([z.literal(''), z.string().trim().regex(/^(\+?\d[\d\s-]{8,15}\d)$/, 'Enter a valid phone number')]),
  location: z.string().trim().min(3, 'Enter the inspection location'),
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

function CategoryCard({ category, index, onPick }: { category: VehicleCategory; index: number; onPick: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onPick}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
      className="card card-hover blueprint group relative min-w-0 overflow-hidden text-left max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-3 max-sm:p-3.5 sm:p-5"
    >
      <span className="absolute top-3 right-4 font-display text-4xl font-extrabold text-line-strong max-sm:hidden">{String(index + 1).padStart(2, '0')}</span>
      <span className="tyre m-1 grid size-12 place-items-center max-sm:row-span-3 sm:size-14 rounded-full border border-line-strong bg-chrome-3 text-pop-text">
        <CategoryIcon icon={category.icon} className="size-7" />
      </span>
      <CategoryIcon icon={category.icon} className="pointer-events-none absolute top-6 right-3 size-28 text-accent opacity-[0.07] transition-transform duration-500 group-hover:-translate-x-3 max-sm:hidden" />
      <span className="block text-base font-extrabold tracking-tight text-ink sm:mt-4 sm:text-xl">{category.name}</span>
      <span className="line-clamp-1 block text-xs text-muted max-sm:col-start-2 sm:mt-1 sm:line-clamp-2 sm:min-h-10 sm:text-[13px]">{category.description}</span>
      <span className="flex items-center gap-4 text-xs font-bold text-subtle max-sm:col-start-2 max-sm:mt-1.5 sm:mt-4 sm:border-t sm:border-line sm:pt-3">
        <span className="inline-flex items-center gap-1.5">
          <ListChecks className="size-4" /> {category.items.filter((i) => i.type !== 'heading').length} fields
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Camera className="size-4" /> {category.photoSlots.length} photos
        </span>
        <ArrowRight className="ml-auto size-5 text-accent transition-transform group-hover:translate-x-1 max-sm:absolute max-sm:top-1/2 max-sm:right-3.5 max-sm:-translate-y-1/2" />
      </span>
    </motion.button>
  )
}

function VehicleForm({ category, onBack }: { category: VehicleCategory; onBack: () => void }) {
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)!
  const [saving, setSaving] = useState(false)
  const { register, handleSubmit, formState } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { registration: '', make: '', model: '', variant: '', year: thisYear - 3, fuel: 'petrol', transmission: 'manual', odometer: '', color: '', customerName: '', phone: '', location: '' },
  })
  const e = formState.errors

  const start = async (v: FormOut) => {
    setSaving(true)
    try {
      const actor = { name: session.name, role: 'inspector' as const }
      const now = new Date()
      const created = await inspectionRepo.createBooking(
        {
          customer: { name: v.customerName, phone: v.phone, email: '', location: v.location, mapsUrl: mapsUrlFor(v.location) },
          vehicle: { registration: formatRegistration(v.registration), make: v.make, model: v.model, variant: v.variant, year: v.year, fuel: v.fuel as FuelType, transmission: v.transmission as TransmissionType, odometer: Number(v.odometer), color: v.color },
          appointmentDate: toDateKey(now),
          appointmentTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
          inspectorId: session.inspectorId!,
          categoryId: category.id,
          notes: '',
        },
        actor,
      )
      const bundle = await inspectionRepo.getBundle(created.id)
      if (bundle) await startInspection(bundle, actor)
      navigate(`/inspector/jobs/${created.id}/inspection`, { replace: true })
    } catch (err) {
      toast.error('Could not start the inspection', (err as Error).message)
      setSaving(false)
    }
  }

  return (
    <motion.form onSubmit={handleSubmit(start)} noValidate initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.28 }} className="space-y-4">
      <button type="button" onClick={onBack} className="card flex w-full items-center gap-3 p-3 text-left">
        <span className="grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
          <CategoryIcon icon={category.icon} className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold text-subtle uppercase">Template</span>
          <span className="block truncate text-base font-extrabold text-ink">{category.name}</span>
        </span>
        <span className="text-[13px] font-bold text-accent-ink">Change</span>
      </button>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="card p-5">
        <h2 className="mb-4 text-base font-extrabold text-ink">Vehicle</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Registration number" required error={e.registration?.message} className="sm:col-span-2">
            <Input inputSize="lg" autoCapitalize="characters" placeholder="KL 07 CD 7218" className="font-extrabold tracking-widest uppercase" aria-invalid={!!e.registration} {...register('registration')} />
          </Field>
          <Field label="Make" required error={e.make?.message}>
            <Input placeholder="e.g. BMW" aria-invalid={!!e.make} {...register('make')} />
          </Field>
          <Field label="Model" required error={e.model?.message}>
            <Input placeholder="e.g. X5" aria-invalid={!!e.model} {...register('model')} />
          </Field>
          <Field label="Variant">
            <Input placeholder="e.g. xDrive30d" {...register('variant')} />
          </Field>
          <Field label="Colour">
            <Input placeholder="e.g. White" {...register('color')} />
          </Field>
          <Field label="Model year" required error={e.year?.message}>
            <Input type="number" inputMode="numeric" {...register('year')} />
          </Field>
          <Field label="Odometer (km)" required error={e.odometer?.message}>
            <Input inputMode="numeric" placeholder="31556" aria-invalid={!!e.odometer} {...register('odometer')} />
          </Field>
          <Field label="Fuel">
            <Select {...register('fuel')}>
              {FUEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Transmission">
            <Select {...register('transmission')}>
              {TRANSMISSION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-base font-extrabold text-ink">Customer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name" required error={e.customerName?.message}>
            <Input aria-invalid={!!e.customerName} {...register('customerName')} />
          </Field>
          <Field label="Phone" error={e.phone?.message}>
            <Input type="tel" inputMode="tel" aria-invalid={!!e.phone} {...register('phone')} />
          </Field>
          <Field label="Inspection location" required error={e.location?.message} className="sm:col-span-2">
            <Input placeholder="Area, city" aria-invalid={!!e.location} {...register('location')} />
          </Field>
        </div>
      </section>
      </div>

      <Button type="submit" size="xl" block loading={saving} iconRight={<ArrowRight className="size-5" />}>
        Start inspection
      </Button>
    </motion.form>
  )
}

/** Inspector's own inspection: pick the template, enter the vehicle, go. */
export default function NewInspectionPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const categories = useCategories()?.filter((c) => c.status === 'active')
  const selected = categories?.find((c) => c.id === params.get('category'))
  const step = selected ? 2 : 1

  return (
    <div className="pb-6">
      <div className="mb-6 flex items-center gap-3">
        <IconButton label="Back" variant="secondary" onClick={() => (selected ? setParams({}, { replace: true }) : navigate('/inspector/jobs'))}>
          <ChevronLeft className="size-5" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">New inspection</h1>
          <p className="text-[13px] font-semibold text-muted">{selected ? 'Step 2 of 2 · Vehicle and customer' : 'Step 1 of 2 · Choose a template'}</p>
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {[1, 2].map((n) => (
            <motion.span key={n} animate={{ width: n === step ? 32 : 12 }} className={n <= step ? 'h-1.5 rounded-sm bg-accent' : 'h-1.5 rounded-sm bg-line-strong'} />
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {selected ? (
          <div key="form" className="max-w-5xl">
            <VehicleForm category={selected} onBack={() => setParams({}, { replace: true })} />
          </div>
        ) : (
          <motion.div key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -40 }} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {!categories
              ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-xl" />)
              : categories.map((c, i) => <CategoryCard key={c.id} category={c} index={i} onPick={() => setParams({ category: c.id }, { replace: true })} />)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
