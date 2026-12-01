import { useEffect, useRef, useState } from 'react'
import { introName, loadIntroVideo, prefersStill } from '@/components/feedback/introVideo'
import { useCarPaint } from '@/store/themeStore'
import { cn } from '@/utils/format'

const CAR_STOPS_AT = 2.4 // seconds, as in the intro film
const REST_FOR = 2600 // ms the parked car is held before the drift plays again
const FADE = 450 // ms

const READINGS = [
  { label: 'Paint depth', value: '118 µm', note: 'Factory finish', place: 'top-0 left-0' },
  { label: 'Tyre tread', value: '6.4 mm', note: 'Front left · 82%', place: 'top-0 right-0' },
  { label: 'Overall', value: '8.7 / 10', note: 'Recommended', place: 'bottom-0 left-0', pop: true },
  { label: 'OBD scan', value: 'No faults', note: 'All monitors ready', place: 'right-0 bottom-0' },
]

/**
 * The splash film again, as a loop: the same pre-rendered 3D drift, so it is as smooth as
 * the intro on any device. Readings appear around the car once it has parked. Fills whatever
 * room its parent has, and disappears when there is too little.
 */
export function LoginFilm({ readings }: { readings?: boolean }) {
  const light = true
  return (
    <div className="absolute inset-0 grid place-items-center [container-type:size]">
      {/* keyed: a theme switch starts the matching film afresh */}
      <Film key={light ? 'light' : 'dark'} light={light} readings={readings} />
    </div>
  )
}

function Film({ light, readings }: { light: boolean; readings?: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const paint = useCarPaint()
  const timer = useRef<number>(0)
  const [src, setSrc] = useState<string>()
  const [still, setStill] = useState(() => prefersStill() || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(false)
  const [parked, setParked] = useState(still)

  useEffect(() => {
    if (still) return
    const abort = new AbortController()
    let url: string | undefined
    loadIntroVideo('landscape', light, abort.signal)
      .then((u) => {
        url = u
        if (abort.signal.aborted) URL.revokeObjectURL(u)
        else setSrc(u)
      })
      .catch(() => !abort.signal.aborted && setStill(true))
    return () => {
      abort.abort()
      window.clearTimeout(timer.current)
      if (url) URL.revokeObjectURL(url)
    }
  }, [still, light])

  const play = () => {
    const v = video.current
    if (!v) return
    v.muted = true // set on the element: some browsers ignore the JSX attribute for autoplay
    v.play().catch((e: Error) => e.name !== 'AbortError' && setStill(true))
  }
  useEffect(() => {
    if (src) play()
  }, [src])

  // hold the parked car, fade out, rewind, drift in again
  const replay = () => {
    timer.current = window.setTimeout(() => {
      setVisible(false)
      setParked(false)
      timer.current = window.setTimeout(() => {
        if (video.current) video.current.currentTime = 0
        play()
      }, FADE)
    }, REST_FOR)
  }

  const shown = still || visible
  // The picture is enlarged around the car, and its edges melt into the page.
  const picture = cn(
    'absolute inset-0 size-full origin-[50%_42%] scale-[1.35] object-cover transition-opacity ease-out',
    '[mask-image:radial-gradient(ellipse_37%_40%_at_50%_44%,#000_55%,transparent_100%)]',
    shown ? 'opacity-100' : 'opacity-0',
  )

  return (
    <div className="relative aspect-video w-[min(100cqw,177.7cqh)] [@container(max-height:120px)]:hidden" aria-hidden>
      {still ? (
        <img src={`/intro/${introName('landscape', light)}.webp`} alt="" className={picture} style={{ filter: paint }} />
      ) : (
        <video
          ref={video}
          src={src}
          className={picture}
          style={{ transitionDuration: `${FADE}ms`, filter: paint }}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          onPlaying={() => setVisible(true)}
          onTimeUpdate={(e) => e.currentTarget.currentTime >= CAR_STOPS_AT && setParked(true)}
          onEnded={replay}
          onError={() => src && setStill(true)}
        />
      )}
      {readings &&
        READINGS.map((r, i) => (
          <div
            key={r.label}
            className={cn('absolute transition-[opacity,transform] duration-500 ease-out', r.place, parked ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-90 opacity-0')}
            style={{ transitionDelay: parked ? `${i * 90}ms` : '0ms' }}
          >
            <div className={cn('rounded-2xl px-3.5 py-2.5', r.pop ? 'bg-pop text-pop-ink shadow-[0_14px_30px_-18px_rgba(0,0,0,0.6)]' : 'glass text-ink')}>
              <div className={cn('text-[10px] font-bold tracking-[0.14em] uppercase', r.pop ? 'text-pop-ink/70' : 'text-chrome-muted')}>{r.label}</div>
              <div className="tnum text-base leading-tight font-extrabold">{r.value}</div>
              <div className={cn('text-[11px] font-semibold', r.pop ? 'text-pop-ink/80' : 'text-accent-ink')}>{r.note}</div>
            </div>
          </div>
        ))}
    </div>
  )
}
