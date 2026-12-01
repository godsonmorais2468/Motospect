import { Check, Palette, Pipette } from 'lucide-react'
import { ACCENTS, customAccent } from '@/data/accents'
import { useThemeStore } from '@/store/themeStore'
import { cn } from '@/utils/format'
import { Menu } from './Menu'

/** The palette button: recolours the whole app, including the car on the splash and sign-in screens. */
export function ColourPicker({ className }: { className?: string }) {
  const colour = useThemeStore((s) => s.colour)
  const setColour = useThemeStore((s) => s.setColour)
  return (
    <Menu
      // on phones the panel spans the screen: hung from the button it would run off the left edge
      width="w-[272px] max-sm:fixed max-sm:inset-x-3 max-sm:top-[76px] max-sm:w-auto"
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label="App colour"
          title="App colour"
          className={cn('relative grid size-11 place-items-center rounded-xl bg-card text-muted shadow-card transition-colors hover:text-accent', className)}
        >
          <Palette className="size-[19px]" />
          <span className="brand-gradient absolute right-1.5 bottom-1.5 size-2.5 rounded-full ring-2 ring-card" aria-hidden />
        </button>
      )}
    >
      <div className="px-2 pt-1.5 pb-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-bold text-ink">App colour</span>
          <span className="truncate text-xs text-subtle">{colour.name}</span>
        </div>
        <div role="radiogroup" aria-label="App colour" className="mt-3 grid grid-cols-5 justify-items-center gap-2.5">
          {ACCENTS.map((a) => {
            const on = colour.id === a.id
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={a.name}
                title={a.name}
                onClick={() => setColour(a)}
                className={cn('grid size-10 place-items-center rounded-full text-white transition-transform hover:scale-110', on && 'ring-2 ring-ink ring-offset-2 ring-offset-card')}
                style={{ background: `linear-gradient(135deg, ${a.accent}, ${a.primary})` }}
              >
                {on && <Check className="size-4" strokeWidth={3} />}
              </button>
            )
          })}
        </div>
        <label className={cn('mt-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-line px-3 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-line-strong', colour.id === 'custom' && 'border-accent')}>
          <Pipette className="size-4 text-accent" />
          <span className="flex-1">Any other colour</span>
          <input type="color" value={colour.primary} onChange={(e) => setColour(customAccent(e.target.value))} aria-label="Custom colour" className="h-7 w-10 cursor-pointer rounded-md border-0 bg-transparent p-0" />
        </label>
        <p className="mt-2 text-[11px] leading-snug text-subtle">Reports always use the standard blue.</p>
      </div>
    </Menu>
  )
}
