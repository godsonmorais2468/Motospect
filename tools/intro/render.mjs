// Re-renders the splash intro video: start `npm run dev`, then `npm run intro`.
//   npm run intro                 full video + poster into public/intro/
//   npm run intro -- --light      the light-theme film (*-light.*); combines with --stills
//   npm run intro -- --stills DIR 0.4 1.0 1.6   PNG frames only, for checking the look
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL_ = process.env.INTRO_URL ?? 'http://localhost:5173/tools/intro/render.html'
const PORT = 9333
const CHROME =
  process.env.CHROME_PATH ??
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].find(existsSync)

const theme = process.argv.includes('--light') ? 'light' : 'dark'
const suffixFor = theme === 'light' ? '-light' : ''
const args = process.argv.slice(2).filter((a) => a !== '--light')
const stillsDir = args[0] === '--stills' ? args[1] : null
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const profile = mkdtempSync(join(tmpdir(), 'intro-render-'))
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' })

try {
  let target
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(250)
    target = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`, { method: 'PUT' })
      .then((r) => r.json())
      .catch(() => null)
  }
  if (!target) throw new Error('Chrome did not start')

  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const pending = new Map()
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data)
    pending.get(msg.id)?.(msg)
    pending.delete(msg.id)
  }
  const evaluate = async (expression) => {
    const msg = await new Promise((resolve) => {
      pending.set(++id, resolve)
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
    })
    const { result, exceptionDetails } = msg.result
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }

  for (let i = 0; i < 120 && !(await evaluate('typeof window.renderVideo === "function"')); i++) await sleep(250)

  const sizes = [
    { name: 'landscape', w: 1280, h: 720, bitrate: 3_200_000, liteBitrate: 1_400_000 },
    { name: 'portrait', w: 720, h: 1280, bitrate: 2_600_000, liteBitrate: 1_200_000 },
  ]
  const started = Date.now()
  if (args[0] === '--trace') {
    for (const s of sizes) console.log(s.name, JSON.stringify(await evaluate(`renderTrace(${s.w / 4}, ${s.h / 4})`)))
  } else if (args[0] === '--brand') {
    // npm run intro -- --brand   pictures for the dashboard into public/brand/ (in the films'
    // indigo: the app paints the car in the chosen colour as it shows them)
    mkdirSync('public/brand', { recursive: true })
    const shots = [
      { name: 'hero', width: 1600, height: 900, theme: 'light', view: [6.4, 1.35, 4.9], fov: 30 },
      { name: 'promo', width: 900, height: 900, theme: 'dark', view: [5.4, 0.9, 2.6], fov: 34 },
      { name: 'side', width: 800, height: 520, theme: 'light', view: [0.4, 1.4, 8.6], fov: 32 },
    ]
    const out = await evaluate(`renderBrand(${JSON.stringify(shots)})`)
    for (const { name, data } of out) {
      const buf = Buffer.from(data, 'base64')
      writeFileSync(`public/brand/${name}.webp`, buf)
      console.log(`public/brand/${name}.webp  ${(buf.length / 1024).toFixed(0)} KB`)
    }
  } else if (args[0] === '--car') {
    mkdirSync(args[1], { recursive: true })
    const shots = await evaluate('renderCar()')
    shots.forEach((b64, i) => writeFileSync(join(args[1], `car-${i}.png`), Buffer.from(b64, 'base64')))
  } else if (stillsDir) {
    mkdirSync(stillsDir, { recursive: true })
    const times = args.slice(2).map(Number)
    for (const s of sizes) {
      const shots = await evaluate(`renderStills(${s.w}, ${s.h}, ${JSON.stringify(times)}, '${theme}')`)
      shots.forEach((b64, i) => writeFileSync(join(stillsDir, `${s.name}${suffixFor}-${times[i]}.png`), Buffer.from(b64, 'base64')))
    }
  } else {
    mkdirSync('public/intro', { recursive: true })
    for (const s of sizes) {
      const out = await evaluate(`renderVideo(${s.w}, ${s.h}, ${s.bitrate}, ${s.liteBitrate}, '${theme}')`)
      for (const [key, suffix] of [['mp4', '.mp4'], ['webm', '.webm'], ['lite', '-lite.mp4'], ['poster', '.webp']]) {
        const buf = Buffer.from(out[key], 'base64')
        const file = `public/intro/${s.name}${suffixFor}${suffix}`
        writeFileSync(file, buf)
        console.log(`${file}  ${(buf.length / 1024).toFixed(0)} KB`)
      }
    }
  }
  console.log(`done in ${((Date.now() - started) / 1000).toFixed(0)}s`)
  ws.close()
} finally {
  chrome.kill()
  await sleep(500)
  try {
    rmSync(profile, { recursive: true, force: true })
  } catch {
    /* Chrome may still hold a file; the temp folder is harmless */
  }
}
