import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useBodyScrollLock } from '@/hooks/useUtils'
import { cn } from '@/utils/format'
import { IconButton } from './Button'

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
}

/** Re-applies the theme class inside portals so tokens resolve correctly. */
function themeOf() {
  if (typeof document === 'undefined') return 'theme-light'
  const el = document.querySelector('[data-theme-root]')
  return el?.getAttribute('data-theme-root') ?? 'theme-light'
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  icon,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  icon?: ReactNode
}) {
  useEscape(open, onClose)
  useBodyScrollLock(open)
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size]
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={cn('fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6', themeOf())} style={{ background: 'transparent' }}>
          <motion.div
            className="absolute inset-0 bg-black/65 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
            className={cn('relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-card shadow-pop sm:rounded-3xl', width)}
          >
            {(title || description) && (
              <div className="flex items-start gap-3 px-5 pt-5 pb-3 sm:px-6">
                {icon && <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">{icon}</div>}
                <div className="min-w-0 flex-1">
                  {title && <h2 className="text-lg font-bold text-ink">{title}</h2>}
                  {description && <p className="mt-1 text-sm text-muted">{description}</p>}
                </div>
                <IconButton label="Close" size="sm" onClick={onClose} className="-mr-1">
                  <X className="size-4" />
                </IconButton>
              </div>
            )}
            {children ? <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div> : <div className="h-2" />}
            {footer && <div className="safe-bottom flex flex-col-reverse gap-2 border-t border-line bg-surface px-5 pt-3 sm:flex-row sm:justify-end sm:px-6 sm:pb-4">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  headerAside,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
  headerAside?: ReactNode
}) {
  useEscape(open, onClose)
  useBodyScrollLock(open)
  const dragControls = useDragControls()
  const onDragEnd =(_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) onClose()
  }
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={cn('fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6', themeOf())} style={{ background: 'transparent' }}>
          <motion.div
            className="absolute inset-0 bg-black/65 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            dragListener={false}
            dragControls={dragControls}
            onDragEnd={onDragEnd}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-card shadow-pop sm:max-w-lg sm:rounded-3xl"
          >
            <div
              className="flex cursor-grab touch-none justify-center pt-2.5 pb-1 active:cursor-grabbing sm:hidden"
              onPointerDown={(e) => dragControls.start(e)}
            >
              <span className="h-1.5 w-11 rounded-full bg-line-strong" />
            </div>
            <div className="flex items-start gap-3 px-5 pt-2 pb-3 sm:pt-5">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-ink">{title}</h2>
                {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
              </div>
              {headerAside}
              <IconButton label="Close" size="sm" variant="secondary" onClick={onClose}>
                <X className="size-4" />
              </IconButton>
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
            {footer && <div className="safe-bottom flex gap-2 border-t border-line bg-card px-5 pt-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
