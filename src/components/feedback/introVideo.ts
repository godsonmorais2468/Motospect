/** Picks and downloads the intro video that suits this device. */

export type IntroShape = 'landscape' | 'portrait'

type Hinted = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }

/** Data-saver users and very slow links get the still picture instead of a video. */
export function prefersStill() {
  const { connection } = navigator as Hinted
  return Boolean(connection?.saveData || connection?.effectiveType?.includes('2g'))
}

/** The 60 fps HD file needs a capable device; everything else gets the lighter 30 fps one. */
async function needsLite(shape: IntroShape) {
  const nav = navigator as Hinted
  if ((nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4) return true
  if (Math.max(window.innerWidth, window.innerHeight) * window.devicePixelRatio <= 1000) return true
  const [width, height] = shape === 'landscape' ? [1280, 720] : [720, 1280]
  try {
    const info = await navigator.mediaCapabilities.decodingInfo({
      type: 'file',
      video: { contentType: 'video/mp4; codecs="avc1.42002a"', width, height, bitrate: 3_200_000, framerate: 60 },
    })
    return !info.smooth || !info.powerEfficient
  } catch {
    return true // cannot tell: be safe
  }
}

/** Name of the film (and its still) for a screen shape and theme, in public/intro/. */
export const introName = (shape: IntroShape, light: boolean) => (light ? `${shape}-light` : shape)

/**
 * Downloads the whole video before it is played, so playback can never pause to
 * buffer. Resolves to a blob URL, which the caller must revoke.
 */
export async function loadIntroVideo(shape: IntroShape, light: boolean, signal: AbortSignal) {
  const name = introName(shape, light)
  const mp4 = document.createElement('video').canPlayType('video/mp4; codecs="avc1.42001f"') !== ''
  const file = !mp4 ? `${name}.webm` : (await needsLite(shape)) ? `${name}-lite.mp4` : `${name}.mp4`
  const response = await fetch(`/intro/${file}`, { signal })
  if (!response.ok || !response.headers.get('content-type')?.startsWith('video/')) throw new Error(`No intro video: ${file}`)
  return URL.createObjectURL(await response.blob())
}
