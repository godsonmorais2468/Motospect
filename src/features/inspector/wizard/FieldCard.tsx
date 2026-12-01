import { memo, useEffect, useRef, useState } from 'react'
import { Textarea } from '@/components/ui/Field'
import type { InspectionActions } from '@/features/inspections/useInspectionActions'
import { PhotoCaptureButtons } from '@/features/photographs/PhotoCapture'
import { PhotoStrip } from '@/features/photographs/PhotoView'
import { useDebouncedCallback } from '@/hooks/useUtils'
import { fieldType } from '@/services/templateService'
import type { InspectionItemResult, Photograph, TemplateItem } from '@/types'
import { cn } from '@/utils/format'

interface Props {
  item: TemplateItem
  result: InspectionItemResult | undefined
  photos: Photograph[]
  inspectionId: string
  actions: InspectionActions
  highlight?: boolean
  focused?: boolean
  readOnly?: boolean
}

/** The non-check fields of a template: sub-heading, written answer and camera photos. */
function FieldCardBase({ item, result, photos, inspectionId, actions, highlight, focused, readOnly }: Props) {
  const type = fieldType(item)
  const [text, setText] = useState(result?.note ?? '')
  const editing = useRef(false)
  const card = useRef<HTMLDivElement>(null)
  const save = useDebouncedCallback((v: string) => void actions.setItem(item.id, { note: v }), 500)

  useEffect(() => {
    if (!editing.current) setText(result?.note ?? '')
  }, [result?.note])
  useEffect(() => {
    if (focused) card.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focused])

  if (type === 'heading')
    return (
      <div className="flex items-center gap-3 pt-3">
        <span className="h-5 w-1.5 rounded-sm bg-accent" />
        <h3 className="text-base font-extrabold tracking-tight text-ink">{item.label}</h3>
        <span className="h-px flex-1 bg-line-strong" />
      </div>
    )

  const empty = type === 'text' ? !text.trim() : photos.length === 0
  const missing = item.mandatory && empty

  return (
    <div ref={card} id={`item-${item.id}`} className={cn('card p-4', focused && 'ring-2 ring-accent', highlight && missing && 'border-warn')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-[15px] font-bold text-ink">{item.label}</h4>
          {item.description && <p className="mt-0.5 text-[13px] leading-snug text-muted">{item.description}</p>}
        </div>
        <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase', missing ? 'bg-warn-soft text-warn' : 'bg-elevated text-subtle')}>
          {item.mandatory ? 'Required' : 'Optional'}
        </span>
      </div>
      {type === 'text' ? (
        <Textarea
          rows={2}
          className="mt-3 min-h-20"
          disabled={readOnly}
          value={text}
          onFocus={() => (editing.current = true)}
          onBlur={() => (editing.current = false)}
          onChange={(e) => {
            setText(e.target.value)
            save(e.target.value)
          }}
          placeholder="Type here…"
          aria-label={item.label}
        />
      ) : (
        <div className="mt-3 space-y-3">
          <PhotoStrip photos={photos} size={88} onRemove={readOnly ? undefined : (p) => void actions.removeItemPhoto(item.id, p.id)} />
          {!readOnly && (
            <PhotoCaptureButtons target={{ inspectionId, kind: 'item', refId: item.id, caption: item.label }} onAdded={(p) => actions.addItemPhoto(item.id, p.id).then(() => undefined)} />
          )}
        </div>
      )}
    </div>
  )
}

export const FieldCard = memo(
  FieldCardBase,
  (a, b) =>
    a.item === b.item &&
    a.result?.updatedAt === b.result?.updatedAt &&
    a.photos.length === b.photos.length &&
    a.photos.every((p, i) => p.id === b.photos[i]?.id) &&
    a.highlight === b.highlight &&
    a.focused === b.focused &&
    a.readOnly === b.readOnly &&
    a.actions === b.actions,
)
