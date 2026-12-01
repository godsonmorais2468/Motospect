import { AnimatePresence, MotionConfig } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { ConfirmHost, Toaster } from '@/components/feedback/Feedback'
import { ReturnEffect } from '@/components/feedback/ReturnEffect'
import { CarPaintFilters } from '@/components/ui/CarPaint'
import { SplashScreen } from '@/components/feedback/SplashScreen'
import { ensureSeeded } from '@/data/seedData'
import { useSettings } from '@/hooks/useData'
import { useRipple } from '@/hooks/useRipple'
import { router } from './router'

function BrandingSync() {
  const settings = useSettings()
  useEffect(() => {
    document.title = `${settings.company.name} · Intelligent Vehicle Inspection`
  }, [settings.company.name])
  return null
}

const SPLASH_KEY = 'autovera.splash'

/**
 * The brand intro plays once per browser session (tab). Public report links and
 * `?nosplash` skip it; `?splash` forces a replay.
 */
function showIntro() {
  const params = new URLSearchParams(window.location.search)
  if (params.has('splash')) return true
  if (window.location.pathname.startsWith('/reports/') || params.has('nosplash')) return false
  try {
    if (sessionStorage.getItem(SPLASH_KEY) === 'seen') return false
    sessionStorage.setItem(SPLASH_KEY, 'seen')
  } catch {
    /* storage blocked: show it */
  }
  return true
}

// Decided once at load (StrictMode would otherwise run a state initializer twice).
const PLAY_INTRO = showIntro()

/** Lifts the shutter painted by index.html and lets the page entrance play. */
function liftShutter(wait: number) {
  const boot = document.getElementById('boot')
  setTimeout(() => {
    document.documentElement.classList.remove('booting')
    boot?.classList.add('out')
    setTimeout(() => boot?.remove(), 700)
  }, wait)
}

export default function App() {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string>()
  const [splash, setSplash] = useState(PLAY_INTRO)
  const finishSplash = useCallback(() => setSplash(false), [])
  useRipple()

  useEffect(() => {
    // The intro covers the screen itself; otherwise hold the shutter just long enough to be seen.
    if (splash) liftShutter(0)
    else if (ready || error) liftShutter(Math.max(60, 520 - performance.now()))
  }, [splash, ready, error])

  useEffect(() => {
    ensureSeeded()
      .then(() => setReady(true))
      .catch((e: Error) => setError(`${e.message}. IndexedDB may be disabled (for example in some private browsing modes).`))
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      {/* The app mounts after the intro, so it does not compete with video playback on slow devices. */}
      {ready && !splash && (
        <>
          <BrandingSync />
          <RouterProvider router={router} />
        </>
      )}
      <AnimatePresence>{(splash || error) && <SplashScreen key="splash" ready={ready} error={error} onDone={finishSplash} />}</AnimatePresence>
      <CarPaintFilters />
      <Toaster />
      <ReturnEffect />
      <ConfirmHost />
    </MotionConfig>
  )
}
