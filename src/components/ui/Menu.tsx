import { AnimatePresence, motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { useClickOutside } from '@/hooks/useUtils'
import { cn } from '@/utils/format'

export interface MenuItem {
  label: ReactNode
  icon?: ReactNode
  onSelect: () => void
  disabled?: boolean
  danger?: boolean
  hint?: ReactNode
}

export function Menu({
  trigger,
  items,
  align = 'end',
  width = 'w-56',
  header,
  children,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode
  items?: MenuItem[]
  align?: 'start' | 'end'
  width?: string
  header?: ReactNode
  children?: ReactNode | ((close: () => void) => ReactNode)
}) {
  const [open, setOpen] = useState(false)
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false), open)
  const close = () => setOpen(false)
  return (
    <div ref={ref} className="relative inline-flex">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            className={cn(
              'tokens-light absolute top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-line bg-card p-1.5 shadow-pop',
              align === 'end' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
              width,
            )}
          >
            {header}
            {typeof children === 'function' ? children(close) : children}
            {items?.map((item, i) => (
              <button
                key={i}
                disabled={item.disabled}
                onClick={() => {
                  close()
                  item.onSelect()
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors disabled:opacity-40',
                  item.danger ? 'text-danger hover:bg-danger-soft' : 'text-ink hover:bg-elevated',
                )}
              >
                {item.icon && <span className={cn('shrink-0', item.danger ? 'text-danger' : 'text-muted')}>{item.icon}</span>}
                <span className="flex-1">{item.label}</span>
                {item.hint && <span className="text-xs text-subtle">{item.hint}</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
