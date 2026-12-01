import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/utils/format'

/** Ruled fields: white box, ink border and an orange underline while editing. */
const control =
  'w-full rounded-xl border border-line bg-field text-ink placeholder:text-subtle outline-none transition-[border-color,box-shadow] duration-150 hover:border-line-strong focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand-primary)_12%,transparent)] disabled:opacity-60 disabled:bg-surface aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-soft'

export function Input({ className, inputSize = 'md', ...rest }: ComponentProps<'input'> & { inputSize?: 'md' | 'lg' }) {
  return <input className={cn(control, inputSize === 'lg' ? 'h-13 px-4.5 text-base' : 'h-12 px-4 text-[15px]', className)} {...rest} />
}

export function Textarea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cn(control, 'min-h-24 resize-y px-3.5 py-3 text-[15px] leading-relaxed', className)} {...rest} />
}

export function Select({ className, children, ...rest }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select className={cn(control, 'h-12 cursor-pointer appearance-none pr-10 pl-4 text-[15px]', className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-subtle" />
    </div>
  )
}

export function InputAffix({ children, affix, className }: { children: ReactNode; affix: ReactNode; className?: string }) {
  return (
    <div className={cn('relative', className)}>
      {children}
      <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-medium text-subtle">{affix}</span>
    </div>
  )
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
  htmlFor,
  aside,
}: {
  label?: ReactNode
  hint?: ReactNode
  error?: string
  required?: boolean
  children: ReactNode
  className?: string
  htmlFor?: string
  aside?: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {(label || aside) && (
        <div className="flex items-center justify-between gap-3">
          {label && (
            <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink/80">
              {label}
              {required && <span className="ml-0.5 text-danger">*</span>}
            </label>
          )}
          {aside}
        </div>
      )}
      {children}
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p
            key="err"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16 }}
            className="text-xs font-medium text-danger"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-xs text-subtle">
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
