import { useEffect, useState } from 'react'
import { LogoMark } from '@/components/ui/Brand'

const AWAY_AT_LEAST = 1200 // ms in another window before coming back is worth an effect

/**
 * The screen transition for switching windows. A hidden tab (another tab, minimised) is veiled
 * while away and unveils on return. A window that was only left unfocused may still be in view,
 * so it is never covered: a band of light sweeps across it when it is picked up again.
 */
export function ReturnEffect() {
  const [effect, setEffect] = useState<'away' | 'unveil' | 'sweep' | null>(null)

  useEffect(() => {
    let leftAt = 0
    let hidden = false
    const onVisibility = () => {
      if (document.hidden) {
        hidden = true
        setEffect('away')
      } else if (hidden) {
        hidden = false
        leftAt = 0
        setEffect('unveil')
      }
    }
    const onBlur = () => {
      leftAt = Date.now()
    }
    const onFocus = () => {
      if (!hidden && leftAt && Date.now() - leftAt > AWAY_AT_LEAST) setEffect('sweep')
      leftAt = 0
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  if (!effect) return null
  // never takes a click: the screen underneath is usable from the first moment
  return (
    <div className="pointer-events-none fixed inset-0 z-[300] overflow-hidden print:hidden" aria-hidden>
      {effect === 'sweep' ? (
        <div className="screen-sweep absolute inset-y-0 left-0 w-1/2" onAnimationEnd={() => setEffect(null)} />
      ) : (
        <div
          className={effect === 'unveil' ? 'screen-unveil absolute inset-0 grid place-items-center bg-canvas' : 'absolute inset-0 grid place-items-center bg-canvas'}
          onAnimationEnd={(e) => e.target === e.currentTarget && setEffect(null)}
        >
          <LogoMark size={72} />
        </div>
      )}
    </div>
  )
}
