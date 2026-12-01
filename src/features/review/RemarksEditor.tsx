import { AnimatePresence, motion } from 'framer-motion'
import { Check, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Select, Textarea } from '@/components/ui/Field'
import { groupRemarks } from '@/services/remarksService'
import { headsOf } from '@/services/templateService'
import type { ChecklistTemplate, Remark, RemarkSeverity, SectionId } from '@/types'
import { cn, uid } from '@/utils/format'

const DOT: Record<RemarkSeverity, string> = { critical: 'bg-danger ring-2 ring-danger/30', major: 'bg-danger', minor: 'bg-warn' }

export function RemarksEditor({
  remarks,
  overridden,
  editable,
  onChange,
  onReset,
  template,
}: {
  template: ChecklistTemplate
  remarks: Remark[]
  overridden: boolean
  editable: boolean
  onChange: (next: Remark[]) => void
  onReset: () => void
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const heads = headsOf(template)
  const [newSection, setNewSection] = useState<SectionId>(heads[0]?.id ?? '')
  const [newSeverity, setNewSeverity] = useState<RemarkSeverity>('minor')
  const groups = groupRemarks(remarks, template)

  const commit = (id: string) => {
    if (!text.trim()) return
    onChange(remarks.map((r) => (r.id === id ? { ...r, text: text.trim() } : r)))
    setEditing(null)
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-ink">Key findings</h3>
          {overridden && (
            <Badge tone="violet" size="sm">
              Edited
            </Badge>
          )}
        </div>
        {editable && overridden && (
          <Button size="xs" variant="ghost" icon={<RotateCcw className="size-3.5" />} onClick={onReset}>
            Regenerate
          </Button>
        )}
      </div>
      {groups.length === 0 && <p className="rounded-xl border border-dashed border-line-strong px-3 py-4 text-center text-[13px] text-muted">No defects recorded.</p>}
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.section.id}>
            <div className="eyebrow mb-1.5">{g.section.title}</div>
            <ul className="space-y-1">
              <AnimatePresence initial={false}>
                {g.remarks.map((r) => (
                  <motion.li key={r.id} layout initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -12 }} className="group rounded-lg">
                    {editing === r.id ? (
                      <div className="space-y-1.5 rounded-lg border border-accent/40 bg-surface p-2">
                        <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} autoFocus className="min-h-16 text-[13px]" />
                        <div className="flex justify-end gap-1">
                          <IconButton label="Cancel" size="sm" onClick={() => setEditing(null)}>
                            <X className="size-4" />
                          </IconButton>
                          <IconButton label="Save remark" size="sm" variant="subtle" onClick={() => commit(r.id)}>
                            <Check className="size-4" />
                          </IconButton>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 rounded-lg px-1 py-1 hover:bg-elevated/60">
                        <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOT[r.severity])} />
                        <span className="flex-1 text-[13px] leading-snug text-ink">{r.text}</span>
                        {editable && (
                          <span className="flex shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-lg:opacity-100">
                            <button
                              className="grid size-6 place-items-center rounded-md text-subtle hover:text-accent-ink"
                              aria-label="Edit remark"
                              onClick={() => {
                                setEditing(r.id)
                                setText(r.text)
                              }}
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button className="grid size-6 place-items-center rounded-md text-subtle hover:text-danger" aria-label="Delete remark" onClick={() => onChange(remarks.filter((x) => x.id !== r.id))}>
                              <Trash2 className="size-3.5" />
                            </button>
                          </span>
                        )}
                      </div>
                    )}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        ))}
      </div>
      {editable && (
        <div className="mt-3">
          {adding ? (
            <div className="space-y-2 rounded-xl border border-line bg-surface p-3">
              <div className="grid grid-cols-2 gap-2">
                <Select value={newSection} onChange={(e) => setNewSection(e.target.value as SectionId)} className="h-9 text-[13px]">
                  {heads.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortTitle}
                    </option>
                  ))}
                </Select>
                <Select value={newSeverity} onChange={(e) => setNewSeverity(e.target.value as RemarkSeverity)} className="h-9 text-[13px]">
                  <option value="minor">Minor</option>
                  <option value="major">Major</option>
                  <option value="critical">Critical</option>
                </Select>
              </div>
              <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Reviewer finding…" className="min-h-16 text-[13px]" />
              <div className="flex justify-end gap-2">
                <Button size="xs" variant="ghost" onClick={() => setAdding(false)}>
                  Cancel
                </Button>
                <Button
                  size="xs"
                  disabled={!text.trim()}
                  onClick={() => {
                    onChange([...remarks, { id: uid('rm_'), sectionId: newSection, severity: newSeverity, text: text.trim(), source: 'manual' }])
                    setText('')
                    setAdding(false)
                  }}
                >
                  Add finding
                </Button>
              </div>
            </div>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              icon={<Plus className="size-4" />}
              onClick={() => {
                setText('')
                setAdding(true)
              }}
            >
              Add finding
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
