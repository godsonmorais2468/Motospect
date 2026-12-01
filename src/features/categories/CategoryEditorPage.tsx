import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  Copy,
  GripVertical,
  Info,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Shapes,
  ShieldAlert,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { CategoryIcon, SectionIcon } from '@/components/ui/Brand'
import { Button, IconButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Menu } from '@/components/ui/Menu'
import { EmptyState, Skeleton, Switch } from '@/components/ui/Misc'
import { Dialog } from '@/components/ui/Overlay'
import { Tabs } from '@/components/ui/Tabs'
import { MEASUREMENT_UNITS, RED_FLAG_INDEX } from '@/data/catalog'
import { categoryRepo } from '@/database/repositories'
import { useCategory, useCategoryUsage } from '@/hooks/useData'
import { HEAD_KIND_META, groupByCategory } from '@/services/templateService'
import { confirmDialog, toast } from '@/store/appStore'
import type { FieldType, HeadKind, PhotoSlot, TemplateItem, TemplateSection, VehicleCategory } from '@/types'
import { cn, relativeTime, uid } from '@/utils/format'
import { HeadDialog, ItemDialog, PhotoSlotDialog } from './EditorDialogs'
import { FIELD_TYPES } from './fieldTypes'
import { IconPicker } from './IconPicker'
import { CATEGORY_ICON_KEYS, categoryProblems, fingerprint } from './categoryUtils'

type TabId = 'checklist' | 'photos' | 'details'

const sortHeads = (heads: TemplateSection[]) => [...heads].sort((a, b) => a.order - b.order)
const renumber = (heads: TemplateSection[]) => heads.map((h, i) => ({ ...h, order: i + 1 }))

export default function CategoryEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const stored = useCategory(id)
  const usage = useCategoryUsage() ?? {}
  const [draft, setDraft] = useState<VehicleCategory | null>(null)
  const [tab, setTab] = useState<TabId>('checklist')
  const [headId, setHeadId] = useState<string | null>(null)
  const [headDialog, setHeadDialog] = useState<{ open: boolean; head: TemplateSection | null }>({ open: false, head: null })
  const [itemDialog, setItemDialog] = useState<{ open: boolean; item: TemplateItem | null; group?: string; type?: FieldType }>({ open: false, item: null })
  const [photoDialog, setPhotoDialog] = useState<{ open: boolean; slot: PhotoSlot | null }>({ open: false, slot: null })
  const [renaming, setRenaming] = useState<{ from: string; to: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [flagged, setFlagged] = useState<Set<string>>(new Set())
  const loadedId = useRef<string | null>(null)
  const itemsPanel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!stored || loadedId.current === stored.id) return
    loadedId.current = stored.id
    setDraft(structuredClone(stored))
    setHeadId(sortHeads(stored.heads)[0]?.id ?? null)
  }, [stored])

  const dirty = Boolean(draft && stored && fingerprint(draft) !== fingerprint(stored))
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    void confirmDialog({ title: 'Leave without saving?', description: 'Your changes to this checklist will be lost.', confirmLabel: 'Discard changes', tone: 'danger' }).then((ok) =>
      ok ? blocker.proceed() : blocker.reset(),
    )
  }, [blocker])
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const heads = useMemo(() => (draft ? sortHeads(draft.heads) : []), [draft])
  const head = heads.find((h) => h.id === headId) ?? heads[0]
  const headItems = useMemo(() => (draft && head ? draft.items.filter((i) => i.section === head.id) : []), [draft, head])
  const groups = useMemo(() => groupByCategory(headItems), [headItems])
  const totalWeight = heads.reduce((a, h) => a + (h.weight || 0), 0)

  if (stored === undefined || (stored && !draft))
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-3xl" />
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
          <Skeleton className="h-[520px] rounded-3xl" />
          <Skeleton className="h-[520px] rounded-3xl" />
        </div>
      </div>
    )
  if (stored === null || !draft)
    return (
      <EmptyState
        icon={<TriangleAlert className="size-6" />}
        title="Category not found"
        description="It may have been deleted."
        action={
          <Link to="/admin/categories">
            <Button>Back to categories</Button>
          </Link>
        }
      />
    )

  const patch = (p: Partial<VehicleCategory>) => setDraft((d) => (d ? { ...d, ...p } : d))
  const setItems = (items: TemplateItem[]) => patch({ items })
  const used = usage[draft.id] ?? 0
  const mandatory = draft.items.filter((i) => i.mandatory).length
  const redFlags = draft.items.filter((i) => i.redFlag).length

  /* ---------- heads ---------- */
  const saveHead = (h: TemplateSection) => {
    const exists = draft.heads.some((x) => x.id === h.id)
    patch({ heads: exists ? draft.heads.map((x) => (x.id === h.id ? h : x)) : [...draft.heads, h] })
    setHeadDialog({ open: false, head: null })
    setHeadId(h.id)
    if (!exists) toast.success('Head added', h.kind === 'checklist' ? 'Now add its checkpoints' : `${HEAD_KIND_META[h.kind].label} enabled`)
  }
  const moveHead = (h: TemplateSection, dir: -1 | 1) => {
    const i = heads.findIndex((x) => x.id === h.id)
    const j = i + dir
    if (j < 0 || j >= heads.length) return
    const next = [...heads]
    ;[next[i], next[j]] = [next[j], next[i]]
    patch({ heads: renumber(next) })
  }
  const deleteHead = async (h: TemplateSection) => {
    const n = draft.items.filter((i) => i.section === h.id).length
    const ok = await confirmDialog({
      title: `Delete ${h.title}?`,
      description: n ? `Its ${n} checkpoint${n > 1 ? 's are' : ' is'} removed too. Nothing is saved until you press Save.` : 'Nothing is saved until you press Save.',
      confirmLabel: 'Delete head',
      tone: 'danger',
    })
    if (!ok) return
    const rest = heads.filter((x) => x.id !== h.id)
    patch({ heads: renumber(rest), items: draft.items.filter((i) => i.section !== h.id) })
    setHeadId(rest[0]?.id ?? null)
  }

  /* ---------- items ---------- */
  const saveItem = (item: TemplateItem, another: boolean) => {
    const exists = draft.items.some((x) => x.id === item.id)
    setDraft((d) => (d ? { ...d, items: exists ? d.items.map((x) => (x.id === item.id ? item : x)) : [...d.items, item] } : d))
    if (!another) setItemDialog({ open: false, item: null })
    else toast.success('Field added', item.label)
  }
  const reorderGroup = (group: string, ordered: TemplateItem[]) => {
    if (!head) return
    const rebuilt = groups.flatMap((g) => (g.category === group ? ordered : g.items))
    setItems([...draft.items.filter((i) => i.section !== head.id), ...rebuilt])
  }
  const moveGroup = (group: string, dir: -1 | 1) => {
    if (!head) return
    const i = groups.findIndex((g) => g.category === group)
    const j = i + dir
    if (j < 0 || j >= groups.length) return
    const next = [...groups]
    ;[next[i], next[j]] = [next[j], next[i]]
    setItems([...draft.items.filter((x) => x.section !== head.id), ...next.flatMap((g) => g.items)])
  }
  const deleteGroup = async (group: string, count: number) => {
    const ok = await confirmDialog({ title: `Delete group “${group}”?`, description: `${count} checkpoint${count > 1 ? 's' : ''} will be removed.`, confirmLabel: 'Delete group', tone: 'danger' })
    if (ok && head) setItems(draft.items.filter((i) => !(i.section === head.id && i.category === group)))
  }
  const renameGroup = () => {
    if (!renaming || !head || !renaming.to.trim()) return
    setItems(draft.items.map((i) => (i.section === head.id && i.category === renaming.from ? { ...i, category: renaming.to.trim() } : i)))
    setRenaming(null)
  }
  const duplicateItem = (item: TemplateItem) => {
    const idx = draft.items.findIndex((i) => i.id === item.id)
    const copy = { ...item, id: uid('it_'), label: `${item.label} (copy)` }
    const next = [...draft.items]
    next.splice(idx + 1, 0, copy)
    setItems(next)
  }

  /* ---------- save ---------- */
  const save = async () => {
    const problems = categoryProblems(draft)
    if (problems.length) {
      setFlagged(new Set(problems.map((p) => p.headId).filter(Boolean) as string[]))
      const first = problems.find((p) => p.headId)
      if (first?.headId) {
        setTab('checklist')
        setHeadId(first.headId)
      }
      toast.error(`${problems.length} thing${problems.length > 1 ? 's' : ''} to fix before saving`, problems[0].message)
      return
    }
    setSaving(true)
    try {
      const saved = await categoryRepo.save({ ...draft, heads: renumber(heads) })
      setDraft(structuredClone(saved))
      setFlagged(new Set())
      toast.success('Checklist saved', `${saved.name} · version ${saved.version}`)
    } catch (e) {
      toast.error('Could not save', (e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  const discard = async () => {
    const ok = await confirmDialog({ title: 'Discard changes?', description: 'The checklist goes back to the last saved version.', confirmLabel: 'Discard', tone: 'danger' })
    if (ok && stored) {
      setDraft(structuredClone(stored))
      setFlagged(new Set())
    }
  }

  const usedKinds = draft.heads.filter((h) => h.kind !== 'checklist').map((h) => h.kind) as HeadKind[]
  const photoGroups = [...new Set(draft.photoSlots.map((s) => s.group))]

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="secondary" className="px-3" onClick={() => navigate('/admin/categories')} aria-label="Back to categories">
            <ArrowLeft className="size-4" />
          </Button>
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
            <CategoryIcon icon={draft.icon} className="size-7" />
          </span>
          <div className="min-w-0">
            <div className="eyebrow">Vehicle category · v{stored?.version}</div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight text-ink">
              <span className="truncate">{draft.name || 'Untitled'}</span>
              {draft.status === 'archived' && <Badge size="sm">Archived</Badge>}
            </h1>
            <p className="text-[13px] text-muted">
              {used ? `Used by ${used} booking${used > 1 ? 's' : ''}` : 'Not used yet'} · saved {relativeTime(stored?.updatedAt)}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2 xl:w-[460px]">
          {[
            { label: 'Heads', value: heads.length },
            { label: 'Fields', value: draft.items.length },
            { label: 'Mandatory', value: mandatory },
            { label: 'Red flags', value: redFlags },
          ].map((s) => (
            <div key={s.label} className="min-w-0 rounded-2xl border border-line bg-card px-2 py-2 shadow-card max-sm:text-center sm:px-3">
              <motion.div key={s.value} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="tnum text-lg font-extrabold text-ink">
                {s.value}
              </motion.div>
              <div className="text-[11px] font-medium text-subtle">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-[13px] text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-accent-ink" />
        Changes apply to new bookings and to assigned jobs that have not started. Inspections already in progress and published reports keep the checklist they started with.
      </div>

      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'checklist', label: 'Sections & fields', icon: <ListChecks className="size-4" />, count: draft.items.length },
          { id: 'photos', label: 'Photos', icon: <Camera className="size-4" />, count: draft.photoSlots.length },
          { id: 'details', label: 'Details', icon: <Settings2 className="size-4" /> },
        ]}
      />

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
          {tab === 'checklist' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
              {/* Heads */}
              <Card className="overflow-hidden lg:sticky lg:top-24 lg:self-start">
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <div>
                    <h2 className="text-sm font-bold text-ink">Heads</h2>
                    <p className="text-xs text-subtle">Drag to reorder · weight share in %</p>
                  </div>
                  <Button size="sm" variant="subtle" icon={<Plus className="size-4" />} onClick={() => setHeadDialog({ open: true, head: null })}>
                    Head
                  </Button>
                </div>
                <Reorder.Group axis="y" values={heads} onReorder={(next) => patch({ heads: renumber(next) })} className="scroll-thin max-h-[52vh] space-y-1 overflow-y-auto p-2 lg:max-h-[calc(100dvh-260px)]" layoutScroll>
                  {heads.map((h, i) => (
                    <HeadRow
                      key={h.id}
                      head={h}
                      index={i}
                      count={draft.items.filter((x) => x.section === h.id).length}
                      share={totalWeight ? Math.round((h.weight / totalWeight) * 100) : 0}
                      active={h.id === head?.id}
                      flagged={flagged.has(h.id)}
                      first={i === 0}
                      last={i === heads.length - 1}
                      onSelect={() => {
                        setHeadId(h.id)
                        if (window.innerWidth < 1024) itemsPanel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }}
                      onEdit={() => setHeadDialog({ open: true, head: h })}
                      onMove={(d) => moveHead(h, d)}
                      onDelete={() => void deleteHead(h)}
                    />
                  ))}
                </Reorder.Group>
              </Card>

              {/* Checkpoints */}
              <div ref={itemsPanel} className="min-w-0 scroll-mt-24">
                {!head ? (
                  <Card>
                    <EmptyState icon={<Shapes className="size-6" />} title="No heads yet" description="Add the first head, such as Engine or Body." action={<Button icon={<Plus className="size-4" />} onClick={() => setHeadDialog({ open: true, head: null })}>Add head</Button>} />
                  </Card>
                ) : (
                  <AnimatePresence mode="wait">
                    <motion.div key={head.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }} className="space-y-4">
                      <Card className="p-4 sm:p-5">
                        <div className="flex flex-wrap items-start gap-3 sm:gap-4">
                          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-white shadow-glow">
                            <SectionIcon icon={head.icon} className="size-6" />
                          </span>
                          <div className="min-w-0 flex-1 max-sm:basis-2/3">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-lg font-extrabold tracking-tight text-ink">{head.title}</h2>
                              {head.kind !== 'checklist' && (
                                <Badge tone="violet" size="sm">
                                  {HEAD_KIND_META[head.kind].label}
                                </Badge>
                              )}
                            </div>
                            <p className="text-[13px] text-muted">{head.description || 'No description'}</p>
                            <p className="mt-1 text-xs text-subtle">
                              Weight {head.weight} · {totalWeight ? Math.round((head.weight / totalWeight) * 100) : 0}% of the overall score · {headItems.length} checkpoint{headItems.length === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
                            <Button size="sm" variant="secondary" icon={<Pencil className="size-3.5" />} onClick={() => setHeadDialog({ open: true, head })}>
                              Edit head
                            </Button>
                            <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setItemDialog({ open: true, item: null, group: groups[groups.length - 1]?.category })}>
                              Checkpoint
                            </Button>
                          </div>
                        </div>
                        {head.kind !== 'checklist' && (
                          <div className="mt-4 rounded-xl border border-violet/30 bg-violet-soft px-3 py-2 text-[13px] text-violet">
                            Inspectors get the {HEAD_KIND_META[head.kind].label.toLowerCase()} here. Checkpoints below are optional extras.
                          </div>
                        )}
                      </Card>

                      {groups.length === 0 && (
                        <Card>
                          <EmptyState
                            icon={<ListChecks className="size-6" />}
                            title="No checkpoints in this head"
                            description={head.kind === 'checklist' ? 'Add at least one checkpoint — an empty head cannot be saved.' : 'Optional: add extra checks next to the tool.'}
                            action={
                              <Button icon={<Plus className="size-4" />} onClick={() => setItemDialog({ open: true, item: null })}>
                                Add checkpoint
                              </Button>
                            }
                          />
                        </Card>
                      )}

                      {groups.map((g, gi) => (
                        <Card key={g.category} className="overflow-hidden">
                          <div className="flex items-center gap-2 border-b border-line bg-surface/60 px-4 py-2.5">
                            <h3 className="eyebrow min-w-0 flex-1 truncate">{g.category}</h3>
                            <span className="tnum text-xs font-semibold text-subtle">{g.items.length}</span>
                            <Menu
                              trigger={({ toggle }) => (
                                <IconButton label={`${g.category} group actions`} size="sm" onClick={toggle}>
                                  <MoreHorizontal className="size-4" />
                                </IconButton>
                              )}
                              items={[
                                { label: 'Add checkpoint here', icon: <Plus className="size-4" />, onSelect: () => setItemDialog({ open: true, item: null, group: g.category }) },
                                { label: 'Rename group', icon: <Pencil className="size-4" />, onSelect: () => setRenaming({ from: g.category, to: g.category }) },
                                { label: 'Move up', icon: <ArrowUp className="size-4" />, disabled: gi === 0, onSelect: () => moveGroup(g.category, -1) },
                                { label: 'Move down', icon: <ArrowDown className="size-4" />, disabled: gi === groups.length - 1, onSelect: () => moveGroup(g.category, 1) },
                                { label: 'Delete group', icon: <Trash2 className="size-4" />, danger: true, onSelect: () => void deleteGroup(g.category, g.items.length) },
                              ]}
                            />
                          </div>
                          <Reorder.Group axis="y" values={g.items} onReorder={(next) => reorderGroup(g.category, next)} className="divide-y divide-line">
                            {g.items.map((item) => (
                              <ItemRow
                                key={item.id}
                                item={item}
                                onEdit={() => setItemDialog({ open: true, item })}
                                onDuplicate={() => duplicateItem(item)}
                                onDelete={() => setItems(draft.items.filter((x) => x.id !== item.id))}
                              />
                            ))}
                          </Reorder.Group>
                          <button
                            type="button"
                            onClick={() => setItemDialog({ open: true, item: null, group: g.category })}
                            className="flex w-full items-center justify-center gap-1.5 border-t border-dashed border-line py-2.5 text-[13px] font-semibold text-accent-ink transition-colors hover:bg-accent-soft"
                          >
                            <Plus className="size-4" /> Add to {g.category}
                          </button>
                        </Card>
                      ))}

                      {head && (
                        <div className="rounded-xl border-2 border-dashed border-line-strong p-3">
                          <div className="mb-2 text-xs font-bold text-subtle">Add a field</div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {FIELD_TYPES.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setItemDialog({ open: true, item: null, type: t.id, group: groups[groups.length - 1]?.category })}
                                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line-strong bg-card text-[13px] font-bold text-ink transition hover:border-ink active:scale-95"
                              >
                                <t.icon className="size-4 text-accent" /> {t.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {groups.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setItemDialog({ open: true, item: null, group: '' })}
                          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent-ink"
                        >
                          <Plus className="size-4" /> New group
                        </button>
                      )}
                    </motion.div>
                  </AnimatePresence>
                )}
              </div>
            </div>
          )}

          {tab === 'photos' && (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-sm font-bold text-ink">Required photographs</h2>
                  <p className="text-xs text-muted">Captured in the last wizard step and shown in the report gallery. Drag to reorder.</p>
                </div>
                <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setPhotoDialog({ open: true, slot: null })}>
                  Photo
                </Button>
              </div>
              {draft.photoSlots.length === 0 ? (
                <EmptyState icon={<Camera className="size-6" />} title="No photos" description="Without photos the wizard skips the photograph step." />
              ) : (
                <Reorder.Group axis="y" values={draft.photoSlots} onReorder={(photoSlots) => patch({ photoSlots })} className="divide-y divide-line">
                  {draft.photoSlots.map((s) => (
                    <PhotoRow
                      key={s.id}
                      slot={s}
                      onEdit={() => setPhotoDialog({ open: true, slot: s })}
                      onToggle={(required) => patch({ photoSlots: draft.photoSlots.map((x) => (x.id === s.id ? { ...x, required } : x)) })}
                      onDelete={() => patch({ photoSlots: draft.photoSlots.filter((x) => x.id !== s.id) })}
                    />
                  ))}
                </Reorder.Group>
              )}
            </Card>
          )}

          {tab === 'details' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="space-y-4 p-5">
                <Field label="Category name" required error={draft.name.trim().length < 2 ? 'Enter a name' : undefined}>
                  <Input value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
                </Field>
                <Field label="Description">
                  <Textarea rows={3} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
                </Field>
                <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3">
                  <div>
                    <div className="text-sm font-semibold text-ink">Available for new bookings</div>
                    <div className="text-xs text-muted">Archived categories are hidden from the booking form</div>
                  </div>
                  <Switch checked={draft.status === 'active'} onChange={(b) => patch({ status: b ? 'active' : 'archived' })} label="Active" />
                </div>
              </Card>
              <Card className="p-5">
                <Field label="Icon">
                  <IconPicker value={draft.icon} onChange={(icon) => patch({ icon })} keys={CATEGORY_ICON_KEYS} kind="category" />
                </Field>
              </Card>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Save bar */}
      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="fixed inset-x-0 bottom-[var(--dock-h,0px)] z-50 px-4 pb-2"
          >
            <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-full bg-navy p-2 pl-5 text-white shadow-pop">
              <span className="relative flex size-2.5 shrink-0">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-warn opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-warn" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-bold">Unsaved changes</span>
              <Button variant="ghost" size="sm" className="text-white/80 hover:bg-white/10 hover:text-white" icon={<RotateCcw className="size-3.5" />} onClick={discard}>
                Discard
              </Button>
              <Button size="sm" icon={<Save className="size-3.5" />} loading={saving} onClick={save}>
                Save checklist
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <HeadDialog open={headDialog.open} head={headDialog.head} usedKinds={usedKinds} nextOrder={heads.length + 1} onClose={() => setHeadDialog({ open: false, head: null })} onSave={saveHead} />
      {head && (
        <ItemDialog
          open={itemDialog.open}
          item={itemDialog.item}
          headId={head.id}
          headTitle={head.title}
          groups={groups.map((g) => g.category)}
          defaultGroup={itemDialog.group}
          defaultType={itemDialog.type}
          onClose={() => setItemDialog({ open: false, item: null })}
          onSave={saveItem}
        />
      )}
      <PhotoSlotDialog
        open={photoDialog.open}
        slot={photoDialog.slot}
        groups={photoGroups}
        onClose={() => setPhotoDialog({ open: false, slot: null })}
        onSave={(s) => {
          const exists = draft.photoSlots.some((x) => x.id === s.id)
          patch({ photoSlots: exists ? draft.photoSlots.map((x) => (x.id === s.id ? s : x)) : [...draft.photoSlots, s] })
          setPhotoDialog({ open: false, slot: null })
        }}
      />
      <Dialog
        open={!!renaming}
        onClose={() => setRenaming(null)}
        title="Rename group"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button disabled={!renaming?.to.trim()} onClick={renameGroup}>
              Rename
            </Button>
          </>
        }
      >
        <Input value={renaming?.to ?? ''} onChange={(e) => setRenaming((r) => (r ? { ...r, to: e.target.value } : r))} onKeyDown={(e) => e.key === 'Enter' && renameGroup()} autoFocus />
      </Dialog>
    </div>
  )
}

/* ---------------- rows ---------------- */

function DragHandle({ onPointerDown, label }: { onPointerDown: (e: ReactPointerEvent) => void; label: string }) {
  return (
    <span
      role="button"
      tabIndex={-1}
      aria-label={label}
      onPointerDown={onPointerDown}
      className="grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-subtle transition-colors hover:bg-elevated hover:text-ink active:cursor-grabbing"
    >
      <GripVertical className="size-4" />
    </span>
  )
}

function HeadRow({
  head,
  index,
  count,
  share,
  active,
  flagged,
  first,
  last,
  onSelect,
  onEdit,
  onMove,
  onDelete,
}: {
  head: TemplateSection
  index: number
  count: number
  share: number
  active: boolean
  flagged: boolean
  first: boolean
  last: boolean
  onSelect: () => void
  onEdit: () => void
  onMove: (d: -1 | 1) => void
  onDelete: () => void
}) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={head}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.02, boxShadow: '0 18px 40px -18px rgba(40,40,90,0.35)', zIndex: 5 }}
      className={cn(
        'relative flex items-center gap-1.5 rounded-xl border px-1.5 py-1.5 transition-colors',
        active ? 'border-accent/40 bg-accent-soft' : 'border-transparent bg-card hover:bg-surface',
        flagged && 'border-danger/50',
      )}
    >
      {active && <motion.span layoutId="head-active" className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-accent" />}
      <DragHandle label={`Reorder ${head.title}`} onPointerDown={(e) => controls.start(e)} />
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg transition-colors', active ? 'bg-accent text-white' : 'bg-elevated text-muted')}>
          <SectionIcon icon={head.icon} className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="tnum text-[11px] font-bold text-subtle">{index + 1}</span>
            <span className="text-[13px] leading-snug font-bold text-ink sm:truncate">{head.title || 'Untitled head'}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-subtle">
            {count} check{count === 1 ? '' : 's'}
            {head.kind !== 'checklist' && <span className="rounded bg-violet-soft px-1 font-semibold text-violet">{HEAD_KIND_META[head.kind].label.split(' ')[0]}</span>}
            {flagged && <TriangleAlert className="size-3 text-danger" />}
          </span>
        </span>
        <span className="tnum shrink-0 text-xs font-bold text-muted">{share}%</span>
      </button>
      <Menu
        trigger={({ toggle }) => (
          <IconButton label={`${head.title} actions`} size="sm" onClick={toggle}>
            <MoreHorizontal className="size-4" />
          </IconButton>
        )}
        items={[
          { label: 'Edit head', icon: <Pencil className="size-4" />, onSelect: onEdit },
          { label: 'Move up', icon: <ArrowUp className="size-4" />, disabled: first, onSelect: () => onMove(-1) },
          { label: 'Move down', icon: <ArrowDown className="size-4" />, disabled: last, onSelect: () => onMove(1) },
          { label: 'Delete head', icon: <Trash2 className="size-4" />, danger: true, onSelect: onDelete },
        ]}
      />
    </Reorder.Item>
  )
}

function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex h-5 items-center gap-1 rounded-md border border-line bg-surface px-1.5 text-[10.5px] font-semibold text-muted', className)}>{children}</span>
}

function ItemRow({ item, onEdit, onDuplicate, onDelete }: { item: TemplateItem; onEdit: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const controls = useDragControls()
  const unit = MEASUREMENT_UNITS[item.measurementType]
  const type = item.type ?? 'check'
  const kind = FIELD_TYPES.find((t) => t.id === type)!
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16 }}
      whileDrag={{ scale: 1.01, boxShadow: '0 18px 40px -18px rgba(40,40,90,0.35)', zIndex: 5 }}
      className="group relative flex items-start gap-2 bg-card px-3 py-3"
    >
      <DragHandle label={`Reorder ${item.label}`} onPointerDown={(e) => controls.start(e)} />
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <div className={cn('flex items-center gap-2 text-[14px] font-semibold text-ink', type === 'heading' && 'text-base font-extrabold')}>
          <kind.icon className="size-4 shrink-0 text-accent" aria-label={kind.label} />
          {item.label}
        </div>
        {item.description && <div className="text-[12.5px] text-muted">{item.description}</div>}
        <div className="mt-1.5 flex flex-wrap gap-1">
          {type !== 'check' ? (
            <Tag>{kind.label}</Tag>
          ) : (
            <Tag>
              <span className="flex gap-px">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={cn('h-2 w-1 rounded-sm', n <= item.weight ? 'bg-accent' : 'bg-line-strong')} />
                ))}
              </span>
              W{item.weight}
            </Tag>
          )}
          <Tag className={item.mandatory ? 'border-accent/30 bg-accent-soft text-accent-ink' : undefined}>{item.ifEquipped ? 'If fitted' : item.mandatory ? 'Mandatory' : 'Optional'}</Tag>
          {unit && <Tag>{unit.unit}</Tag>}
          {!item.applicableVehicleTypes.includes('all') && <Tag>{item.applicableVehicleTypes.join(' · ')}</Tag>}
          {item.redFlag && (
            <Tag className="border-danger/30 bg-danger-soft text-danger">
              <ShieldAlert className="size-3" /> {RED_FLAG_INDEX[item.redFlag].label}
            </Tag>
          )}
        </div>
      </button>
      <div className="flex shrink-0 gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
        <IconButton label="Edit checkpoint" size="sm" onClick={onEdit}>
          <Pencil className="size-3.5" />
        </IconButton>
        <IconButton label="Duplicate checkpoint" size="sm" onClick={onDuplicate}>
          <Copy className="size-3.5" />
        </IconButton>
        <IconButton label="Delete checkpoint" size="sm" className="hover:bg-danger-soft hover:text-danger" onClick={onDelete}>
          <Trash2 className="size-3.5" />
        </IconButton>
      </div>
    </Reorder.Item>
  )
}

function PhotoRow({ slot, onEdit, onToggle, onDelete }: { slot: PhotoSlot; onEdit: () => void; onToggle: (required: boolean) => void; onDelete: () => void }) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={slot}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.01, boxShadow: '0 18px 40px -18px rgba(40,40,90,0.35)', zIndex: 5 }}
      className="flex items-center gap-2 bg-card px-3 py-2.5"
    >
      <DragHandle label={`Reorder ${slot.label}`} onPointerDown={(e) => controls.start(e)} />
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
        <Camera className="size-4" />
      </span>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <span className="truncate text-[14px] font-semibold text-ink">{slot.label}</span>
          <Tag>{slot.group}</Tag>
        </div>
        <div className="truncate text-xs text-muted">{slot.hint || 'No hint'}</div>
      </button>
      <span className="hidden text-xs font-medium text-subtle sm:inline">{slot.required ? 'Required' : 'Optional'}</span>
      <Switch checked={slot.required} onChange={onToggle} label={`${slot.label} required`} />
      <IconButton label="Delete photo" size="sm" className="hover:bg-danger-soft hover:text-danger" onClick={onDelete}>
        <Trash2 className="size-3.5" />
      </IconButton>
    </Reorder.Item>
  )
}
