import { AnimatePresence, motion } from 'framer-motion'
import { Archive, ArchiveRestore, Camera, Copy, ListChecks, MoreHorizontal, Pencil, Plus, Shapes, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { CategoryIcon, SectionIcon } from '@/components/ui/Brand'
import { Button, IconButton } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/Card'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { Menu } from '@/components/ui/Menu'
import { Chip, EmptyState, Skeleton } from '@/components/ui/Misc'
import { Dialog } from '@/components/ui/Overlay'
import { categoryRepo } from '@/database/repositories'
import { useCategories, useCategoryUsage } from '@/hooks/useData'
import { confirmDialog, toast } from '@/store/appStore'
import type { VehicleCategory } from '@/types'
import { nowIso, relativeTime, uid } from '@/utils/format'
import { IconPicker } from './IconPicker'
import { CATEGORY_ICON_KEYS, cloneCategory } from './categoryUtils'

type Filter = 'active' | 'archived'

export default function CategoriesPage() {
  const navigate = useNavigate()
  const categories = useCategories()
  const usage = useCategoryUsage() ?? {}
  const [filter, setFilter] = useState<Filter>('active')
  const [creating, setCreating] = useState(false)

  const list = (categories ?? []).filter((c) => c.status === filter)
  const archivedCount = (categories ?? []).filter((c) => c.status === 'archived').length

  const duplicate = async (c: VehicleCategory) => {
    const copy = await categoryRepo.save(cloneCategory(c, `${c.name} (copy)`))
    toast.success('Category duplicated', `${copy.name} is ready to edit`)
    navigate(`/admin/categories/${copy.id}`)
  }

  const setStatus = async (c: VehicleCategory, status: VehicleCategory['status']) => {
    if (status === 'archived') {
      const ok = await confirmDialog({
        title: `Archive ${c.name}?`,
        description: 'It disappears from new bookings. Existing inspections and reports keep their checklist.',
        confirmLabel: 'Archive',
      })
      if (!ok) return
    }
    await categoryRepo.save({ ...c, status })
    toast.success(status === 'archived' ? 'Category archived' : 'Category restored', c.name)
  }

  const remove = async (c: VehicleCategory) => {
    const ok = await confirmDialog({
      title: `Delete ${c.name}?`,
      description: 'The category and its checklist are removed permanently. This cannot be undone.',
      confirmLabel: 'Delete category',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await categoryRepo.remove(c.id)
      toast.success('Category deleted', c.name)
    } catch (e) {
      toast.error('Cannot delete', (e as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Checklists"
        title="Vehicle categories"
        subtitle="Master templates, one per vehicle type: sections with checkpoints, headings, text and photo fields. The inspector picks one and fills it."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            New category
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Chip active={filter === 'active'} onClick={() => setFilter('active')}>
          Active
        </Chip>
        <Chip active={filter === 'archived'} onClick={() => setFilter('archived')}>
          Archived{archivedCount ? ` · ${archivedCount}` : ''}
        </Chip>
      </div>

      {categories === undefined ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-64 rounded-3xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Shapes className="size-6" />}
          title={filter === 'active' ? 'No active categories' : 'Nothing archived'}
          description={filter === 'active' ? 'Create a category such as Car, Bus or Truck and add its heads.' : 'Archived categories appear here and can be restored any time.'}
          action={
            filter === 'active' ? (
              <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
                New category
              </Button>
            ) : undefined
          }
        />
      ) : (
        <motion.div layout className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {list.map((c, i) => {
              const used = usage[c.id] ?? 0
              const special = c.heads.filter((h) => h.kind !== 'checklist').length
              return (
                <motion.article
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: i * 0.05, duration: 0.32, ease: [0.2, 0.8, 0.2, 1] } }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
                  className="group card card-hover blueprint relative flex flex-col overflow-hidden"
                >
                  <button type="button" onClick={() => navigate(`/admin/categories/${c.id}`)} className="flex flex-1 flex-col p-4 text-left sm:p-5" aria-label={`Edit ${c.name}`}>
                    <div className="flex items-start gap-3 sm:gap-4">
                      <span className="tyre m-1 grid size-11 sm:size-14 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                        <CategoryIcon icon={c.icon} className="size-6 sm:size-7" />
                      </span>
                      <div className="min-w-0 flex-1 pr-8">
                        <div className="flex items-center gap-2">
                          <h2 className="truncate text-lg font-extrabold tracking-tight text-ink">{c.name}</h2>
                          {c.status === 'archived' && <Badge size="sm">Archived</Badge>}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{c.description || 'No description'}</p>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:mt-5">
                      {[
                        { icon: <Shapes className="size-3.5" />, value: c.heads.length, label: 'heads' },
                        { icon: <ListChecks className="size-3.5" />, value: c.items.filter((i) => i.type !== 'heading').length, label: 'fields' },
                        { icon: <Camera className="size-3.5" />, value: c.photoSlots.length, label: 'photos' },
                      ].map((s) => (
                        <div key={s.label} className="flex flex-wrap items-baseline justify-center gap-x-1 rounded-xl bg-surface px-1 py-1.5 sm:block sm:px-3 sm:py-2">
                          <div className="tnum text-sm font-extrabold text-ink sm:text-lg">{s.value}</div>
                          <div className="flex items-center gap-1 text-[11px] font-medium text-subtle [&>svg]:max-sm:hidden">
                            {s.icon} {s.label}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-1.5 max-sm:hidden">
                      {c.heads
                        .slice()
                        .sort((a, b) => a.order - b.order)
                        .slice(0, 7)
                        .map((h) => (
                          <span key={h.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2 py-0.5 text-[11px] font-semibold text-muted">
                            <SectionIcon icon={h.icon} className="size-3" /> {h.shortTitle}
                          </span>
                        ))}
                      {c.heads.length > 7 && <span className="rounded-full px-1.5 py-0.5 text-[11px] font-semibold text-subtle">+{c.heads.length - 7}</span>}
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-xs text-subtle sm:px-5 sm:py-3">
                    <span>
                      {used ? `${used} booking${used > 1 ? 's' : ''}` : 'Not used yet'}
                      {special ? ` · ${special} tool${special > 1 ? 's' : ''}` : ''}
                    </span>
                    <span>v{c.version} · {relativeTime(c.updatedAt)}</span>
                  </div>
                  <div className="absolute top-4 right-4">
                    <Menu
                      trigger={({ toggle }) => (
                        <IconButton label={`${c.name} actions`} size="sm" variant="ghost" onClick={toggle}>
                          <MoreHorizontal className="size-4" />
                        </IconButton>
                      )}
                      items={[
                        { label: 'Edit checklist', icon: <Pencil className="size-4" />, onSelect: () => navigate(`/admin/categories/${c.id}`) },
                        { label: 'Duplicate', icon: <Copy className="size-4" />, onSelect: () => void duplicate(c) },
                        c.status === 'active'
                          ? { label: 'Archive', icon: <Archive className="size-4" />, onSelect: () => void setStatus(c, 'archived') }
                          : { label: 'Restore', icon: <ArchiveRestore className="size-4" />, onSelect: () => void setStatus(c, 'active') },
                        { label: 'Delete', icon: <Trash2 className="size-4" />, danger: true, disabled: used > 0, hint: used > 0 ? 'In use' : undefined, onSelect: () => void remove(c) },
                      ]}
                    />
                  </div>
                </motion.article>
              )
            })}
          </AnimatePresence>
        </motion.div>
      )}

      <NewCategoryDialog open={creating} onClose={() => setCreating(false)} categories={categories ?? []} onCreated={(id) => navigate(`/admin/categories/${id}`)} />
    </div>
  )
}

function NewCategoryDialog({ open, onClose, categories, onCreated }: { open: boolean; onClose: () => void; categories: VehicleCategory[]; onCreated: (id: string) => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState('Truck')
  const [source, setSource] = useState('')
  const [busy, setBusy] = useState(false)
  const taken = categories.some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())

  const create = async () => {
    setBusy(true)
    try {
      const base = categories.find((c) => c.id === source)
      const at = nowIso()
      const draft: VehicleCategory = base
        ? { ...cloneCategory(base, name.trim()), description: description.trim(), icon }
        : {
            id: uid('cat_'),
            name: name.trim(),
            description: description.trim(),
            icon,
            status: 'active',
            version: 0,
            heads: [{ id: uid('hd_'), order: 1, title: 'General condition', shortTitle: 'General', description: 'Overall condition checks', weight: 10, kind: 'checklist', icon: 'ClipboardCheck' }],
            items: [],
            photoSlots: [],
            createdAt: at,
            updatedAt: at,
          }
      if (!base) draft.items = [{ id: uid('it_'), section: draft.heads[0].id, category: 'General', label: 'Overall condition', description: 'General condition of the vehicle', weight: 3, mandatory: true, measurementType: 'none', applicableVehicleTypes: ['all'] }]
      const saved = await categoryRepo.save(draft)
      toast.success('Category created', base ? `Copied ${base.items.length} fields from ${base.name}` : 'Add heads and checkpoints next')
      onClose()
      setName('')
      setDescription('')
      setSource('')
      onCreated(saved.id)
    } catch (e) {
      toast.error('Could not create category', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New vehicle category"
      description="Start blank or copy the checklist of an existing category."
      icon={<Shapes className="size-5" />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={create} loading={busy} disabled={name.trim().length < 2 || taken} icon={<Plus className="size-4" />}>
            Create category
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Category name" required error={taken ? 'A category with this name already exists' : undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Truck, Limousine" autoFocus />
        </Field>
        <Field label="Description">
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Which vehicles this checklist is for" className="min-h-16" />
        </Field>
        <Field label="Icon">
          <IconPicker value={icon} onChange={setIcon} keys={CATEGORY_ICON_KEYS} kind="category" />
        </Field>
        <Field label="Start from" hint={source ? 'Heads, checkpoints and photo list are copied — edit them freely afterwards.' : 'One starter head is created for you.'}>
          <Select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">Blank checklist</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                Copy of {c.name} ({c.items.length} fields)
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Dialog>
  )
}

