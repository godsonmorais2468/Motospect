import { ArrayBufferTarget as Mp4Target, Muxer as Mp4Muxer } from 'mp4-muxer'
import { ArrayBufferTarget as WebmTarget, Muxer as WebmMuxer } from 'webm-muxer'
import { createDriftScene, type IntroTheme } from './driftScene'

/** Page side of `tools/intro/render.mjs`: renders frames deterministically and encodes them. */

const FPS = 60
const SECONDS = 4.8
const SUBFRAMES = 8 // averaged per frame: real motion blur, so the fast drift reads smooth

const SUPERSAMPLE = 1.5 // render larger, scale down: crisp edges on trim and panel lines

function stage(width: number, height: number, theme: IntroTheme = 'dark') {
  const gl = document.createElement('canvas')
  const W = Math.round(width * SUPERSAMPLE)
  const H = Math.round(height * SUPERSAMPLE)
  gl.width = W
  gl.height = H
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  document.body.replaceChildren(out)
  const ctx = out.getContext('2d', { alpha: false })!
  const scene = createDriftScene(gl, W, H, theme)
  ctx.imageSmoothingQuality = 'high'
  let frame = 0
  // draw = false only advances the simulation (used to skip ahead to a still)
  const next = (draw = true) => {
    for (let s = 0; s < SUBFRAMES; s++) {
      scene.step(1 / FPS / SUBFRAMES)
      if (!draw) continue
      scene.draw()
      ctx.globalAlpha = 1 / (s + 1) // running average
      ctx.drawImage(gl, 0, 0, width, height)
    }
    ctx.globalAlpha = 1
    return frame++
  }
  const still = () => {
    scene.draw()
    ctx.drawImage(gl, 0, 0, width, height)
    return out.toDataURL('image/png').split(',')[1]
  }
  return { out, next, scene, still }
}

const toBase64 = (buffer: ArrayBuffer) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(new Blob([buffer]))
  })

/** PNG stills at the given times, for checking the look without encoding. */
async function renderStills(width: number, height: number, times: number[], theme: IntroTheme = 'dark') {
  const s = stage(width, height, theme)
  const shots: string[] = []
  const wanted = times.map((t) => Math.round(t * FPS))
  for (let f = 0; f <= Math.max(...wanted); f++) {
    s.next(wanted.includes(f))
    if (wanted.includes(f)) shots.push(s.out.toDataURL('image/png').split(',')[1])
  }
  return shots
}

/**
 * The full intro as MP4 (H.264 baseline, plays on old phones), WebM (VP9), a 30 fps
 * lite MP4 at three quarters of the size for weak devices, and a poster of the last frame.
 */
async function renderVideo(width: number, height: number, bitrate: number, liteBitrate: number, theme: IntroTheme = 'dark') {
  const s = stage(width, height, theme)
  const small = document.createElement('canvas')
  small.width = (width * 3) / 4
  small.height = (height * 3) / 4
  const smallCtx = small.getContext('2d', { alpha: false })!
  smallCtx.imageSmoothingQuality = 'high'
  const lite = new Mp4Muxer({ target: new Mp4Target(), video: { codec: 'avc', width: small.width, height: small.height, frameRate: FPS / 2 }, fastStart: 'in-memory' })
  const mp4 = new Mp4Muxer({ target: new Mp4Target(), video: { codec: 'avc', width, height, frameRate: FPS }, fastStart: 'in-memory' })
  const webm = new WebmMuxer({ target: new WebmTarget(), video: { codec: 'V_VP9', width, height, frameRate: FPS } })
  const errors: string[] = []
  const encoders = [
    { codec: 'avc1.42002a', extra: { avc: { format: 'avc' as const } }, add: mp4.addVideoChunk.bind(mp4) },
    { codec: 'vp09.00.41.08', extra: {}, add: webm.addVideoChunk.bind(webm) },
  ].map(({ codec, extra, add }) => {
    const encoder = new VideoEncoder({ output: (chunk, meta) => add(chunk, meta), error: (e) => errors.push(`${codec}: ${e.message}`) })
    encoder.configure({ codec, width, height, bitrate, framerate: FPS, latencyMode: 'quality', ...extra })
    return encoder
  })

  const liteEncoder = new VideoEncoder({ output: (chunk, meta) => lite.addVideoChunk(chunk, meta), error: (e) => errors.push(`lite: ${e.message}`) })
  liteEncoder.configure({ codec: 'avc1.42001f', width: small.width, height: small.height, bitrate: liteBitrate, framerate: FPS / 2, latencyMode: 'quality', avc: { format: 'avc' } })

  const total = Math.round(SECONDS * FPS)
  for (let f = 0; f < total; f++) {
    s.next()
    const frame = new VideoFrame(s.out, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) })
    for (const e of encoders) e.encode(frame, { keyFrame: f % FPS === 0 })
    frame.close()
    // lite: each frame is the average of a pair, which keeps the motion blur continuous
    smallCtx.globalAlpha = f % 2 ? 0.5 : 1
    smallCtx.drawImage(s.out, 0, 0, small.width, small.height)
    if (f % 2) {
      const half = new VideoFrame(small, { timestamp: Math.round(((f - 1) * 1e6) / FPS), duration: Math.round(2e6 / FPS) })
      liteEncoder.encode(half, { keyFrame: (f - 1) % FPS === 0 })
      half.close()
    }
    while (encoders.some((e) => e.encodeQueueSize > 8)) await new Promise((r) => setTimeout(r, 5))
  }
  for (const e of encoders) await e.flush()
  await liteEncoder.flush()
  if (errors.length) throw new Error(errors.join('; '))
  mp4.finalize()
  webm.finalize()
  lite.finalize()
  return {
    mp4: await toBase64(mp4.target.buffer),
    webm: await toBase64(webm.target.buffer),
    lite: await toBase64(lite.target.buffer),
    poster: s.out.toDataURL('image/webp', 0.86).split(',')[1],
  }
}

/**
 * Per-frame motion without drawing: the largest change in speed, turn rate and camera turn
 * between consecutive frames. Lower means smoother.
 */
function renderTrace(width = 320, height = 180) {
  const scene = createDriftScene(document.createElement('canvas'), width, height)
  const samples: ReturnType<typeof scene.state>[] = []
  const centre: Record<string, string> = {} // car's middle and size in the frame after it stops
  for (let f = 0; f < Math.round(SECONDS * FPS); f++) {
    for (let s = 0; s < SUBFRAMES; s++) scene.step(1 / FPS / SUBFRAMES)
    samples.push(scene.state())
    if ([143, 192, 240, 287].includes(f)) {
      const b = scene.framing()
      centre[`${((f + 1) / FPS).toFixed(1)}s`] = [(b.left + b.right) / 2, (b.top + b.bottom) / 2, b.right - b.left, b.bottom - b.top].map((v) => v.toFixed(3)).join(' ')
    }
  }
  const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
  const rate = samples.slice(1).map((c, i) => ({ speed: Math.hypot(c.x - samples[i].x, c.z - samples[i].z) * FPS, yaw: turn(samples[i].yaw, c.yaw) * FPS, cam: turn(samples[i].cam, c.cam) * FPS }))
  const worst = (key: 'speed' | 'yaw' | 'cam') => {
    const accel = rate.slice(1).map((r, i) => (r[key] - rate[i][key]) * FPS)
    const jerk = accel.slice(1).map((a, i) => Math.abs(a - accel[i]) * FPS)
    return { accel: Math.round(Math.max(...accel.slice(3).map(Math.abs))), jerk: Math.round(Math.max(...jerk.slice(3))) }
  }
  const last = samples[samples.length - 1]
  return { centre, carSpeed: worst('speed'), carTurn: worst('yaw'), cameraTurn: worst('cam'), rest: { x: +last.x.toFixed(2), z: +last.z.toFixed(2), yaw: +turn(0, last.yaw).toFixed(2) } }
}

/** Four close-ups of the resting car, for checking the model. */
function renderCar() {
  const s = stage(800, 500)
  for (let i = 0; i < SECONDS * 60; i++) s.scene.step(1 / 60)
  return [
    [6.2, 1.5, 4.6],
    [0.1, 1.1, 8.2],
    [-6.2, 2.0, 4.2],
    [7.4, 1.4, 0.6],
  ].map(([x, y, z]) => {
    s.scene.view(x, y, z, 34)
    return s.still()
  })
}

/**
 * Brand pictures for the app (dashboard banner, promo cards): the parked car from chosen
 * angles. Returns WebP images as base64.
 */
function renderBrand(shots: { name: string; width: number; height: number; theme: IntroTheme; view: [number, number, number]; fov: number }[]) {
  return shots.map((shot) => {
    const s = stage(shot.width, shot.height, shot.theme)
    for (let i = 0; i < SECONDS * 60; i++) s.scene.step(1 / 60)
    s.scene.view(...shot.view, shot.fov)
    s.still() // draws the frame into s.out
    return { name: shot.name, data: s.out.toDataURL('image/webp', 0.9).split(',')[1] }
  })
}

Object.assign(window, { renderStills, renderVideo, renderTrace, renderCar, renderBrand })
