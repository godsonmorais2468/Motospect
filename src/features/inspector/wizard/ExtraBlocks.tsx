import { AnimatePresence, motion } from 'framer-motion'
import { Camera, Heading, Plus, Trash2, Type } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { IconButton } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { PhotoCaptureButtons } from '@/features/photographs/PhotoCapture'
import { PhotoStrip } from '@/features/photographs/PhotoView'
import { useDebouncedCallback } from '@/hooks/useUtils'
import type { ExtraBlock, InspectionBundle, Photograph, SectionId } from '@/types'
import { nowIso, uid } from '@/utils/format'

const KINDS = [
  { type: 'heading', label: 'Heading', icon: Heading, placeholder: 'Heading text' },
  { type: 'text', label: 'Note', icon: Type, placeholder: 'Note title' },
  { type: 'image', label: 'Photo', icon: Camera, placeholder: 'Photo caption' },
] as const

function Block({ block, bundle, actions, readOnly }: { block: ExtraBlock; bundle: InspectionBundle; actions: InspectionActions; readOnly?: boolean }) {
  const kind = KINDS.find((k) => k.type === block.type)!
  const [title, setTitle] = useState(block.title)
  const [text, setText] = useState(block.text)
  const draft = useRef({ title: block.title, text: block.text })
  const save = useDebouncedCallback(() => void actions.editExtras((list) => list.map((b) => (b.id === block.id ? { ...b, ...draft.current } : b))), 400)
  const photos = block.photoIds.map((id) => bundle.photos.find((p) => p.id === id)).filter(Boolean) as Photograph[]

  useEffect(() => {
    draft.current = { title, text }
  }, [title, text])

  const change = (patch: { title?: string; text?: string }) => {
    draft.current = { ...draft.current, ...patch }
    if (patch.title !== undefined) setTitle(patch.title)
    if (patch.text !== undefined) setText(patch.text)
    save()
  }

  const remove = async () => {
    await actions.editExtras((list) => list.filter((b) => b.id !== block.id))
    for (const id of block.photoIds) await actions.removePhoto(id)
  }

  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24 }} className="card space-y-3 p-4">
      <div className="flex items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
          <kind.icon className="size-4" />
        </span>
        <input
          value={title}
          disabled={readOnly}
          onChange={(e) => change({ title: e.target.value })}
          placeholder={kind.placeholder}
          aria-label={kind.placeholder}
          className="h-10 min-w-0 flex-1 border-b-2 border-line bg-transparent text-[15px] font-bold text-ink outline-none placeholder:font-medium placeholder:text-subtle focus:border-accent"
        />
        {!readOnly && (
          <IconButton label={`Remove ${kind.label.toLowerCase()}`} size="sm" onClick={() => void remove()}>
            <Trash2 className="size-4" />
          </IconButton>
        )}
      </div>
      {block.type === 'text' && <Textarea rows={3} disabled={readOnly} value={text} onChange={(e) => change({ text: e.target.value })} placeholder="Write the note…" aria-label="Note text" />}
      {block.type === 'image' && (
        <>
          <PhotoStrip
            photos={photos}
            size={88}
            onRemove={
              readOnly
                ? undefined
                : (p) =>
                    void actions
                      .editExtras((list) => list.map((b) => (b.id === block.id ? { ...b, photoIds: b.photoIds.filter((x) => x !== p.id) } : b)))
                      .then(() => actions.removePhoto(p.id))
            }
          />
          {!readOnly && (
            <PhotoCaptureButtons
              target={{ inspectionId: bundle.inspection.id, kind: 'item', refId: block.id, caption: title || 'Additional photo' }}
              onAdded={(p) => actions.editExtras((list) => list.map((b) => (b.id === block.id ? { ...b, photoIds: [...b.photoIds, p.id] } : b)))}
            />
          )}
        </>
      )}
    </motion.div>
  )
}

/** Anything the template did not foresee: the inspector adds a heading, a note or photos to a section. */
export function ExtraBlocks({ sectionId, bundle, actions, readOnly }: { sectionId: SectionId; bundle: InspectionBundle; actions: InspectionActions; readOnly?: boolean }) {
  const blocks = (bundle.inspection.extras ?? []).filter((b) => b.sectionId === sectionId)
  const add = (type: ExtraBlock['type']) =>
    void actions.editExtras((list) => [...list, { id: uid('x_'), sectionId, type, title: '', text: '', photoIds: [], createdAt: nowIso() }])

  if (readOnly && !blocks.length) return null
  return (
    <div className="space-y-3">
      <AnimatePresence initial={false}>
        {blocks.map((b) => (
          <Block key={b.id} block={b} bundle={bundle} actions={actions} readOnly={readOnly} />
        ))}
      </AnimatePresence>
      {!readOnly && (
        <div className="rounded-xl border-2 border-dashed border-line-strong p-3">
          <div className="mb-2 text-xs font-bold text-subtle">Add to this section</div>
          <div className="grid grid-cols-3 gap-2">
            {KINDS.map((k) => (
              <button key={k.type} type="button" onClick={() => add(k.type)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-card text-[13px] font-bold text-ink transition active:scale-95 hover:border-ink">
                <Plus className="size-3.5 text-accent" />
                {k.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
