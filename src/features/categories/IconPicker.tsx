import { motion } from 'framer-motion'
import { CategoryIcon, SectionIcon } from '@/components/ui/Brand'
import { cn } from '@/utils/format'

export function IconPicker({ value, onChange, keys, kind = 'head' }: { value: string; onChange: (key: string) => void; keys: string[]; kind?: 'head' | 'category' }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5" role="radiogroup">
      {keys.map((k) => {
        const active = k === value
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={k}
            title={k}
            onClick={() => onChange(k)}
            className={cn(
              'relative grid aspect-square place-items-center rounded-xl border transition-colors duration-150',
              active ? 'border-accent text-white' : 'border-line bg-card text-muted hover:border-line-strong hover:text-ink',
            )}
          >
            {active && <motion.span layoutId={`icon-pick-${kind}`} className="absolute inset-0 rounded-xl bg-accent" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
            <span className="relative">{kind === 'category' ? <CategoryIcon icon={k} className="size-5" /> : <SectionIcon icon={k} className="size-5" />}</span>
          </button>
        )
      })}
    </div>
  )
}
