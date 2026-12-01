import { cn } from '@/utils/format'

/** The registration drawn as an Indian number plate. */
export function NumberPlate({ value, size = 'sm', className }: { value: string; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span className={cn('inline-flex max-w-full items-stretch overflow-hidden rounded-[5px] border-[1.5px] border-navy/80 bg-white align-middle', className)}>
      <span className={cn('grid place-items-center bg-accent font-bold text-white', size === 'md' ? 'px-1.5 text-[9px]' : 'px-1 text-[7px]')} aria-hidden>
        IND
      </span>
      <span className={cn('tnum truncate font-bold tracking-[0.06em] whitespace-nowrap text-navy uppercase', size === 'md' ? 'px-2.5 py-0.5 text-[14px]' : 'px-1.5 text-[11px] leading-[17px]')}>{value}</span>
    </span>
  )
}
