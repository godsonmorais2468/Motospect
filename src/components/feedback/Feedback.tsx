import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Overlay'
import { useAppStore, type ToastTone } from '@/store/appStore'
import { cn } from '@/utils/format'

const TOAST_ICON: Record<ToastTone, { icon: typeof Info; tile: string; bar: string }> = {
  success: { icon: CircleCheck, tile: 'bg-pop text-pop-ink', bar: 'bg-pop' },
  error: { icon: CircleAlert, tile: 'bg-[#ff5c72] text-white', bar: 'bg-[#ff5c72]' },
  warning: { icon: TriangleAlert, tile: 'bg-[#fbbf4d] text-[#2a1a00]', bar: 'bg-[#fbbf4d]' },
  info: { icon: Info, tile: 'brand-gradient text-white', bar: 'bg-accent-2' },
}

export function Toaster() {
  const toasts = useAppStore((s) => s.toasts)
  const dismiss = useAppStore((s) => s.dismissToast)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:top-5 sm:right-5 sm:items-end">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const { icon: Icon, tile, bar } = TOAST_ICON[t.tone]
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
              className="chrome pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl p-3 pr-2.5 shadow-[0_24px_60px_-18px_rgba(12,13,24,0.75)] ring-1 ring-line"
            >
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', tile)}>
                <Icon className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-bold text-ink">{t.title}</p>
                {t.description && <p className="mt-0.5 text-[13px] leading-snug text-chrome-muted">{t.description}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="grid size-7 shrink-0 place-items-center rounded-lg text-chrome-muted hover:bg-elevated hover:text-ink" aria-label="Dismiss">
                <X className="size-4" />
              </button>
              <motion.span className={cn('absolute bottom-0 left-0 h-[3px] rounded-full', bar)} initial={{ width: '100%' }} animate={{ width: '0%' }} transition={{ duration: t.tone === 'error' ? 6 : 4, ease: 'linear' }} />
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

export function ConfirmHost() {
  const confirm = useAppStore((s) => s.confirm)
  const close = useAppStore((s) => s.closeConfirm)
  return (
    <Dialog
      open={confirm.open}
      onClose={() => close(false)}
      size="sm"
      title={confirm.title}
      description={confirm.description}
      icon={confirm.tone === 'danger' ? <TriangleAlert className="size-5 text-danger" /> : <CircleCheck className="size-5" />}
      footer={
        <>
          <Button variant="secondary" onClick={() => close(false)}>
            {confirm.cancelLabel ?? 'Cancel'}
          </Button>
          <Button variant={confirm.tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
            {confirm.confirmLabel ?? 'Confirm'}
          </Button>
        </>
      }
    />
  )
}
