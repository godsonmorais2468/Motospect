import { motion, useReducedMotion } from 'framer-motion'
import { BatteryCharging, Camera, ClipboardCheck, Cpu, Disc3, Gauge, ScanLine, Wrench, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { LogoMark } from '@/components/ui/Brand'
import { useCarPaint } from '@/store/themeStore'
import { introName, loadIntroVideo, prefersStill, type IntroShape } from './introVideo'

const CAR_STOPS_AT = 2.4 // seconds into the video (DRIVE_SECONDS in tools/intro/driftScene.ts)
const VIDEO_PATIENCE = 3000 // ms to download and start the video before showing the still
const WATCH_EVERY = 500 // ms between playback health checks
const STAGE_W = 1000
const STAGE_H = 640
const RX = 360
const RY = 175

const TOOLS: { icon: LucideIcon; label: string; pop?: boolean }[] = [
  { icon: Gauge, label: 'Paint depth' },
  { icon: Disc3, label: 'Tyre tread', pop: true },
  { icon: Cpu, label: 'OBD scan' },
  { icon: Camera, label: 'Photos' },
  { icon: ClipboardCheck, label: 'Checklist', pop: true },
  { icon: Wrench, label: 'Mechanical' },
  { icon: BatteryCharging, label: 'Battery' },
  { icon: ScanLine, label: 'Body scan', pop: true },
]

/*
 * The intro follows the app theme: the same drive, filmed in a dark or a light studio,
 * with overlays to suit. The theme is already on <html> when the intro mounts.
 */
const SKIN = {
  dark: {
    screen: 'bg-[#030308] text-white',
    fade: 'from-[#030308]',
    skip: 'border-white/15 bg-white/10 text-white/80 hover:text-white',
    tile: 'border border-white/15 bg-chrome-3/90 text-white',
    pop: 'bg-pop text-pop-ink',
    label: 'text-white/85',
    tagline: 'text-chrome-muted',
  },
  light: {
    screen: 'bg-[#efeff3] text-[#14152e]',
    fade: 'from-[#e0dfe8]',
    skip: 'border-[#14152e]/15 bg-white/80 text-[#14152e]/75 hover:text-[#14152e]',
    tile: 'border border-[#14152e]/10 bg-white text-[#14152e] shadow-[0_14px_28px_-16px_rgba(40,40,120,0.55)]',
    pop: 'bg-pop text-pop-ink shadow-[0_14px_28px_-16px_rgba(60,60,0,0.6)]',
    label: 'text-[#14152e]/85',
    tagline: 'text-[#55587e]',
  },
}

// Height in the video frame where the car is centred (CAR_AT in tools/intro/driftScene.ts).
const CAR_AT = { landscape: 0.42, portrait: 0.4 }

/**
 * Finds the car on screen (the video covers the window, so it may be cropped) and
 * places the tools around it: a ring centred on the car on wide screens, two rows
 * between the car and the wordmark on tall ones.
 */
function stageLayout(shape: IntroShape) {
  const { innerWidth: w, innerHeight: h } = window
  const tall = shape === 'portrait'
  const videoHeight = Math.max(h, (w * (tall ? 16 : 9)) / (tall ? 9 : 16))
  const car = h / 2 + (CAR_AT[shape] - 0.5) * videoHeight
  const wordmarkTop = h * 0.94 - (tall ? 155 : 135)
  if (tall) {
    const below = car + videoHeight * 0.09
    const scale = Math.min(1, w / 360, (wordmarkTop - below) / 190)
    return { tall, scale, top: below + 94 * scale }
  }
  // 207 and 233: how far the ring reaches above and below its middle, labels included
  const scale = Math.min(1.4, w / (STAGE_W * 0.82), (wordmarkTop - car) / 233, (car - 12) / 207)
  return { tall, scale, top: car }
}

/** Top-left corner of tool `i`, relative to the middle of the stage. */
function toolPosition(i: number, tall: boolean) {
  if (tall) return { x: ((i % 4) - 1.5) * 86 - 32, y: Math.floor(i / 4) * 98 - 94 }
  const a = (i / TOOLS.length) * Math.PI * 2 - Math.PI / 2
  return { x: Math.cos(a) * RX - 32, y: Math.sin(a) * RY - 32 }
}

function useStageLayout(shape: IntroShape) {
  const [layout, setLayout] = useState(() => stageLayout(shape))
  useEffect(() => {
    const update = () => setLayout(stageLayout(shape))
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [shape])
  return layout
}

/**
 * Brand intro. The 3D car drift is pre-rendered (see tools/intro) and played as
 * a video, so nothing is rendered live. The file is downloaded completely before
 * it starts, weak devices get a lighter one, and the overlays are CSS animations
 * that keep running while the main thread is busy. If video cannot play smoothly
 * (blocked, slow, stalling, reduced motion, data saver) a still is shown instead.
 */
export function SplashScreen({ ready, error, onDone }: { ready: boolean; error?: string; onDone: () => void }) {
  const reduce = useReducedMotion()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [shape] = useState<IntroShape>(() => (window.innerWidth / window.innerHeight < 0.9 ? 'portrait' : 'landscape'))
  const light = true // the app is light; the dark studio film stays available in public/intro/
  const skin = light ? SKIN.light : SKIN.dark
  const film = introName(shape, light)
  const paint = useCarPaint()
  const { tall, scale, top } = useStageLayout(shape)
  const [mode, setMode] = useState<'loading' | 'video' | 'still'>(() => (reduce || prefersStill() ? 'still' : 'loading'))
  const [src, setSrc] = useState<string>()
  const [carStopsIn, setCarStopsIn] = useState<number>(CAR_STOPS_AT) // seconds left when playback is first seen
  const [finished, setFinished] = useState(false)
  const [skip, setSkip] = useState(false)

  const showStill = useCallback(() => setMode('still'), [])
  const wantsVideo = mode !== 'still'
  // Tools and wordmark arrive when the car stops. CSS keeps this time, so a busy main thread cannot make them late.
  const reveal = mode === 'still' ? 0.25 : carStopsIn

  // Have the still ready, so falling back to it is instant.
  useEffect(() => {
    new Image().src = `/intro/${film}.webp`
  }, [film])

  useEffect(() => {
    if (!wantsVideo) return
    const abort = new AbortController()
    let url: string | undefined
    loadIntroVideo(shape, light, abort.signal)
      .then((u) => {
        url = u
        if (abort.signal.aborted) URL.revokeObjectURL(u)
        else setSrc(u)
      })
      .catch(() => !abort.signal.aborted && showStill())
    return () => {
      abort.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [wantsVideo, shape, light, showStill])

  useEffect(() => {
    if (mode !== 'loading') return
    const patience = setTimeout(showStill, VIDEO_PATIENCE)
    return () => clearTimeout(patience)
  }, [mode, showStill])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return
    video.muted = true // set on the element: some browsers ignore the JSX attribute for autoplay
    video.play().catch((e: Error) => e.name !== 'AbortError' && showStill())
  }, [src, showStill])

  // A frozen or badly stuttering video is worse than a picture: swap to the still.
  useEffect(() => {
    if (mode !== 'video') return
    let last = -1
    const watch = setInterval(() => {
      const video = videoRef.current
      if (!video || video.ended) return
      const quality = video.getVideoPlaybackQuality?.()
      const frozen = video.currentTime === last
      // start-up drops are normal, so only judge once playback is under way
      const stuttering = !!quality && video.currentTime > 1.2 && quality.droppedVideoFrames / quality.totalVideoFrames > 0.3
      last = video.currentTime
      if (frozen || stuttering) showStill()
    }, WATCH_EVERY)
    return () => clearInterval(watch)
  }, [mode, showStill])

  // Timers back up the video events, so a stalled video can never trap the user.
  useEffect(() => {
    if (mode === 'loading') return
    const still = mode === 'still'
    const finish = setTimeout(() => setFinished(true), still ? (reduce ? 1200 : 2400) : 7000)
    return () => {
      clearTimeout(finish)
    }
  }, [mode, reduce])

  useEffect(() => {
    if (ready && !error && (finished || skip)) onDone()
  }, [ready, error, finished, skip, onDone])

  return (
    <motion.div
      className={`fixed inset-0 z-[200] overflow-hidden ${skin.screen}`}
      exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
      onClick={() => setSkip(true)}
      role="presentation"
    >
      {mode !== 'still' && src && (
        <video
          ref={videoRef}
          src={src}
          className="absolute inset-0 size-full object-cover"
          style={{ opacity: mode === 'video' ? 1 : 0, filter: paint }}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden
          onPlaying={(e) => {
            if (mode !== 'loading') return
            setCarStopsIn(Math.max(0, CAR_STOPS_AT - e.currentTarget.currentTime))
            setMode('video')
          }}
          onEnded={() => setFinished(true)}
          onError={showStill}
        />
      )}
      {mode === 'still' && <img src={`/intro/${film}.webp`} alt="" className="splash-still absolute inset-0 size-full object-cover" style={{ filter: paint }} />}

      <div aria-hidden className={`pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t to-transparent ${skin.fade}`} />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setSkip(true)
        }}
        className={`absolute top-5 right-5 z-10 rounded-full border px-4 py-2 text-xs font-bold ${skin.skip}`}
      >
        {(skip || finished) && !ready ? 'Loading…' : 'Skip intro'}
      </button>

      {mode !== 'loading' && (
        <>
          {/* no backdrop blur or filters here: they are costly on weak devices */}
          <div className="pointer-events-none absolute left-1/2" style={{ top, width: STAGE_W, height: STAGE_H, marginLeft: -STAGE_W / 2, marginTop: -STAGE_H / 2, transform: `scale(${scale})` }}>
            {TOOLS.map((t, i) => {
              const { x, y } = toolPosition(i, tall)
              const place = { '--x': `${x}px`, '--y': `${y}px`, animationDelay: `${reveal + i * 0.045}s` } as CSSProperties
              return (
                <div key={t.label} className="splash-tool absolute top-1/2 left-1/2" style={place}>
                  <div className="flex w-16 flex-col items-center gap-2">
                    <span className={`grid size-16 shrink-0 place-items-center rounded-[22px] ${t.pop ? skin.pop : skin.tile}`}>
                      <t.icon className="size-7" strokeWidth={2.1} />
                    </span>
                    <span className={`text-[12px] font-bold tracking-wide whitespace-nowrap ${skin.label}`}>{t.label}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div style={{ animationDelay: `${reveal + 0.25}s` }} className="splash-wordmark pointer-events-none absolute inset-x-0 bottom-[6%] flex flex-col items-center px-6 text-center">
            <LogoMark size={52} />
            <div className="mt-3 text-[34px] leading-none font-extrabold tracking-[0.22em] sm:text-[40px]">MOTOSPECT</div>
            <p className={`mt-2 text-[13px] font-semibold tracking-[0.3em] uppercase ${skin.tagline}`}>Intelligent vehicle inspection</p>
          </div>
        </>
      )}

      {error && (
        <div className="absolute inset-x-0 bottom-[2%] flex justify-center px-6">
          <p className="max-w-sm rounded-[16px] bg-[#3a1420] px-4 py-3 text-sm font-semibold text-[#ff9aa8]">{error}</p>
        </div>
      )}
    </motion.div>
  )
}
