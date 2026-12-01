import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { AXLE, TRACK, WHEEL_R, buildCar } from './carModel'

/**
 * Offline drift scene for the intro video. It is never shipped to users: the app
 * plays the pre-rendered result, so quality here costs nothing at runtime.
 * Advance with `step(dt)` and draw with `draw()`.
 */

export const DRIVE_SECONDS = 2.4
/** Yaw the car comes to rest at (front three-quarter towards the camera). */
const REST_YAW = 1.13
/** When the camera finishes its sweep. */
const HERO_AT = 4.6

/** Brisk entry, long slide, soft stop. */
const driveEase = (x: number) => 1 - Math.pow(1 - x, 2.4)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const smoothstep = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a), 0, 1)
  return k * k * (3 - 2 * k)
}
const smootherstep = (x: number) => {
  const k = clamp(x, 0, 1)
  return k * k * k * (k * (k * 6 - 15) + 10)
}

/*
 * The whole drive is computed up front and Gaussian-smoothed. Because the filter
 * can look ahead, there is no lag and nothing can switch abruptly: position,
 * heading and drift angle all change continuously.
 */
const RATE = 600 // samples per second
const LEAD = 1 // seconds computed before the first frame, so the filter has no edge
const TAIL = 8

function gaussian(data: Float64Array, sigmaSeconds: number) {
  const sigma = sigmaSeconds * RATE
  const radius = Math.ceil(sigma * 3)
  const kernel = Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * sigma * sigma)))
  const total = kernel.reduce((a, b) => a + b, 0)
  const out = new Float64Array(data.length)
  for (let i = 0; i < data.length; i++) {
    let sum = 0
    for (let k = -radius; k <= radius; k++) sum += data[clamp(i + k, 0, data.length - 1)] * kernel[k + radius]
    out[i] = sum / total
  }
  return out
}

function planDrive(curve: THREE.CatmullRomCurve3) {
  const n = Math.round((LEAD + TAIL) * RATE)
  const length = curve.getLength()
  const rawX = new Float64Array(n)
  const rawZ = new Float64Array(n)
  const rawHeading = new Float64Array(n)
  const rawSlip = new Float64Array(n)
  const startTan = curve.getTangentAt(0)
  const startSpeed = (2.4 * length) / DRIVE_SECONDS
  const endTan = curve.getTangentAt(1)
  const endSlip = wrap(REST_YAW - Math.atan2(-endTan.z, endTan.x))
  let heading = Math.atan2(-startTan.z, startTan.x)
  for (let i = 0; i < n; i++) {
    const t = i / RATE - LEAD
    const u = driveEase(clamp(t / DRIVE_SECONDS, 0, 1))
    const point = curve.getPointAt(u)
    if (t < 0) point.addScaledVector(startTan, startSpeed * t) // already moving when it enters
    rawX[i] = point.x
    rawZ[i] = point.z
    const tan = curve.getTangentAt(u)
    heading += wrap(Math.atan2(-tan.z, tan.x) - heading)
    rawHeading[i] = heading
    const ahead = curve.getTangentAt(Math.min(1, u + 0.01))
    const kappa = wrap(Math.atan2(-ahead.z, ahead.x) - Math.atan2(-tan.z, tan.x)) / (0.01 * length)
    const speed = t < 0 ? startSpeed : (2.4 * length * Math.pow(1 - clamp(t / DRIVE_SECONDS, 0, 1), 1.4)) / DRIVE_SECONDS
    // oversteer grows with curvature and speed, then eases into the resting angle
    const sliding = clamp(kappa * speed * 0.34, -1.1, 1.1)
    const settle = smoothstep(0.55, 0.97, u)
    rawSlip[i] = sliding * (1 - settle) + endSlip * settle
  }
  const x = gaussian(rawX, 0.09)
  const z = gaussian(rawZ, 0.09)
  const h = gaussian(rawHeading, 0.2)
  const slip = gaussian(rawSlip, 0.22)
  const followX = gaussian(rawX, 0.32)
  const followZ = gaussian(rawZ, 0.32)
  const speed = new Float64Array(n)
  for (let i = 1; i < n - 1; i++) speed[i] = (Math.hypot(x[i + 1] - x[i - 1], z[i + 1] - z[i - 1]) * RATE) / 2
  const accel = new Float64Array(n)
  for (let i = 1; i < n - 1; i++) accel[i] = ((speed[i + 1] - speed[i - 1]) * RATE) / 2

  const read = (data: Float64Array, t: number) => {
    const f = clamp((t + LEAD) * RATE, 0, n - 1.001)
    const i = Math.floor(f)
    return data[i] + (data[i + 1] - data[i]) * (f - i)
  }
  return (t: number) => ({
    x: read(x, t),
    z: read(z, t),
    heading: read(h, t),
    slip: read(slip, t),
    speed: read(speed, t),
    accel: read(accel, t),
    followX: read(followX, t),
    followZ: read(followZ, t),
  })
}

function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Lumpy puff made of many soft blobs, so the smoke has texture instead of being a flat disc. */
function smokeTexture(rand: () => number) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2
    const d = Math.pow(rand(), 0.7) * 76
    const x = 128 + Math.cos(a) * d
    const y = 128 + Math.sin(a) * d
    const r = 18 + rand() * 34
    const grd = g.createRadialGradient(x, y, 0, x, y, r)
    grd.addColorStop(0, `rgba(255,255,255,${0.1 + rand() * 0.16})`)
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * The two studios the film is shot in. Car, drive and camera are the same in both; only the
 * surroundings change, so the app can match its dark or light theme.
 */
const LOOKS = {
  dark: {
    envBack: '#06070e', envFloor: '#1b1d36', backdrop: '#0c0d18', backdropPower: 1, exposure: 1.35,
    sky: '#c3c6ff', earth: '#090a14', hemi: 0.35, mirror: 0x77778f, ground: '#0b0c18', groundOpacity: 0.8,
    gridCentre: '#5148d8', gridLine: '#24275a', gridOpacity: 0.2, poolOpacity: 0.16, poolAdds: true,
    smoke: '#8d8eae', smokeGain: 1, skid: '#02030a', skidOpacity: 0.72,
  },
  light: {
    envBack: '#2b2d45', envFloor: '#8d90b4', backdrop: '#e6e6ff', backdropPower: 1.6, exposure: 1.35,
    sky: '#f1f1ff', earth: '#c9cbe8', hemi: 1.55, mirror: 0x9a9ab0, ground: '#e9e9ff', groundOpacity: 0.9,
    gridCentre: '#5148d8', gridLine: '#6d70b4', gridOpacity: 0.42, poolOpacity: 0.12, poolAdds: false,
    smoke: '#7f81a8', smokeGain: 1.8, skid: '#3a3c55', skidOpacity: 0.5,
  },
}
type Look = (typeof LOOKS)['dark']
export type IntroTheme = keyof typeof LOOKS

/**
 * Photo-studio surroundings for reflections: a big overhead softbox and long side
 * strips draw the clean highlight lines that make paint and glass read as real.
 */
function studio(look: Look) {
  const env = new THREE.Scene()
  env.background = new THREE.Color(look.envBack)
  const panel = (w: number, h: number, color: string, power: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0.5, 0)
    env.add(m)
  }
  panel(11, 4.5, '#ffffff', 3.6, 0, 7, 0)
  panel(14, 0.9, '#eef0ff', 3, 0, 2.6, 7)
  panel(14, 0.9, '#b9b2ff', 2.4, 0, 2.2, -7)
  panel(14, 0.35, '#ffffff', 1.2, 0, 0.7, 7.5)
  panel(3, 3.5, '#ffffff', 1.4, 9, 2.5, 2)
  panel(3, 3.5, '#8f86ff', 1.8, -9, 2.5, -2)
  panel(30, 30, look.envFloor, 1, 0, -6, 0)
  return env
}

/**
 * Height in the frame (0 top, 1 bottom) where the resting car is centred. The tool
 * ring in SplashScreen.tsx is placed at the same height: change both together.
 */
const CAR_AT = { landscape: 0.42, portrait: 0.4 }

export function createDriftScene(canvas: HTMLCanvasElement, width: number, height: number, theme: IntroTheme = 'dark') {
  const look_ = LOOKS[theme]
  const rand = mulberry32(7)
  const portrait = width < height

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = look_.exposure
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  // Background and fog share one colour, so the floor melts into an endless horizon.
  const backdrop = new THREE.Color(look_.backdrop).multiplyScalar(look_.backdropPower)
  scene.background = backdrop
  scene.fog = new THREE.Fog(backdrop, 31, 66)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(studio(look_), 0.015).texture

  const camera = new THREE.PerspectiveCamera(portrait ? 32 : 24, width / height, 0.1, 140)

  scene.add(new THREE.HemisphereLight(look_.sky, look_.earth, look_.hemi))
  const key = new THREE.DirectionalLight('#ffffff', 1.1)
  key.position.set(5, 10, 5)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.camera.left = -14
  key.shadow.camera.right = 14
  key.shadow.camera.top = 14
  key.shadow.camera.bottom = -14
  key.shadow.radius = 4
  key.shadow.bias = -0.0005
  scene.add(key)
  const rimLight = new THREE.DirectionalLight('#8b7cff', 0.5)
  rimLight.position.set(-7, 4, -6)
  scene.add(rimLight)

  // Showroom floor: a mirror under a dark matte layer gives soft reflections.
  const mirror = new Reflector(new THREE.CircleGeometry(27, 96), { clipBias: 0.003, textureWidth: width, textureHeight: height, color: look_.mirror })
  mirror.rotation.x = -Math.PI / 2
  scene.add(mirror)
  // matte (no specular): the rim light would otherwise glare off the floor as a lavender sheen
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ color: look_.ground, transparent: true, opacity: look_.groundOpacity }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.002
  ground.receiveShadow = true
  scene.add(ground)
  const grid = new THREE.GridHelper(90, 90, look_.gridCentre, look_.gridLine)
  const gridMat = grid.material as THREE.Material
  gridMat.transparent = true
  gridMat.opacity = look_.gridOpacity
  grid.position.y = 0.004
  scene.add(grid)

  // soft stage-light pool on the floor around where the car comes to rest
  const poolCanvas = document.createElement('canvas')
  poolCanvas.width = poolCanvas.height = 256
  const pctx = poolCanvas.getContext('2d')!
  const pg = pctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  pg.addColorStop(0, 'rgba(130,120,255,1)')
  pg.addColorStop(0.45, 'rgba(95,85,230,0.38)')
  pg.addColorStop(1, 'rgba(60,50,180,0)')
  pctx.fillStyle = pg
  pctx.fillRect(0, 0, 256, 256)
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(poolCanvas), opacity: look_.poolOpacity, transparent: true, depthWrite: false, blending: look_.poolAdds ? THREE.AdditiveBlending : THREE.NormalBlending }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.set(-0.8, 0.005, -0.8)
  scene.add(pool)
  // floor layers must draw before the smoke, or they paint over far puffs and cut a line at the horizon
  ground.renderOrder = -3
  grid.renderOrder = -2
  pool.renderOrder = -1

  const { car, body, spins, pivots } = buildCar()
  scene.add(car)

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 }))
  composer.addPass(new RenderPass(scene, camera))
  // cap highlights before the bloom: a few extremely bright glints otherwise bloom into square blobs
  composer.addPass(
    new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(min(c.rgb, vec3(2.7)), c.a); }',
    }),
  )
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.42, 0.35, 2.2))
  composer.addPass(new OutputPass())

  // Drift line: bursts in from the right, hooks round on the left, slides to rest centre stage.
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(14, 0, -7.5),
      new THREE.Vector3(7, 0, -7.6),
      new THREE.Vector3(0.5, 0, -6),
      new THREE.Vector3(-4.2, 0, -2.6),
      new THREE.Vector3(-4, 0, 1.2),
      new THREE.Vector3(-1.9, 0, 1.7),
      new THREE.Vector3(0, 0, 0.15),
    ],
    false,
    'centripetal',
  )
  const drive = planDrive(curve)

  // thick tyre smoke
  const textures = [smokeTexture(rand), smokeTexture(rand), smokeTexture(rand)]
  const smoke = Array.from({ length: 1600 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures[i % 3], color: look_.smoke, transparent: true, depthWrite: false, opacity: 0 }))
    sprite.visible = false
    scene.add(sprite)
    return { sprite, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, spin: 0, peak: 0.2 }
  })
  let smokeIdx = 0
  let emitDebt = 0

  // skid marks
  const skidGeo = new THREE.PlaneGeometry(1, 1)
  skidGeo.rotateX(-Math.PI / 2)
  const skidMat = new THREE.MeshBasicMaterial({ color: look_.skid, transparent: true, opacity: look_.skidOpacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const skids = Array.from({ length: 700 }, () => {
    const m = new THREE.Mesh(skidGeo, skidMat)
    m.visible = false
    scene.add(m)
    return m
  })
  let skidIdx = 0
  const lastRear: (THREE.Vector3 | null)[] = [null, null]
  const rearLocal = [new THREE.Vector3(-AXLE, 0, TRACK), new THREE.Vector3(-AXLE, 0, -TRACK)]
  const tmp = new THREE.Vector3()

  // outline points of the car, to find where it appears on screen
  const outline: { mesh: THREE.Mesh; points: THREE.Vector3[] }[] = []
  car.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || (mesh.material as THREE.Material).transparent) return // skips the contact shadows
    const position = mesh.geometry.getAttribute('position')
    const stride = Math.max(1, Math.floor(position.count / 80))
    const points: THREE.Vector3[] = []
    for (let i = 0; i < position.count; i += stride) points.push(new THREE.Vector3().fromBufferAttribute(position, i))
    outline.push({ mesh, points })
  })
  const corner = new THREE.Vector3()
  /** The car's box on screen, as fractions of the frame. */
  const framing = () => {
    car.updateMatrixWorld()
    camera.updateMatrixWorld()
    const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
    for (const { mesh, points } of outline) {
      for (const p of points) {
        corner.copy(p).applyMatrix4(mesh.matrixWorld).project(camera)
        const x = (corner.x + 1) / 2
        const y = (1 - corner.y) / 2
        box.left = Math.min(box.left, x)
        box.right = Math.max(box.right, x)
        box.top = Math.min(box.top, y)
        box.bottom = Math.max(box.bottom, y)
      }
    }
    return box
  }

  // Wide framing: the car rests inside the ring of tools, above the wordmark.
  const camFrom = new THREE.Vector3(12.5, 3.1, 15)
  const camTo = new THREE.Vector3(14.2, 3.8, 16.6)
  const lookFixed = new THREE.Vector3(0, -0.9, 0.3)
  const look = new THREE.Vector3()

  let t = 0
  let spin = 0

  const emit = (at: THREE.Vector3, strength: number) => {
    const s = smoke[smokeIdx++ % smoke.length]
    s.sprite.visible = true
    s.sprite.position.set(at.x + (rand() - 0.5) * 0.35, 0.2 + rand() * 0.2, at.z + (rand() - 0.5) * 0.35)
    s.life = 0
    s.max = 1.5 + rand() * 1.4
    s.vx = (rand() - 0.5) * 1.5
    s.vz = (rand() - 0.5) * 1.5
    s.vy = 0.25 + rand() * 0.6
    s.size = 0.7 + rand() * 0.6
    s.spin = (rand() - 0.5) * 1.2
    s.peak = (0.105 + rand() * 0.095) * strength
    ;(s.sprite.material as THREE.SpriteMaterial).rotation = rand() * Math.PI * 2
  }

  const step = (dt: number) => {
    t += dt
    const m = drive(t)
    const { slip, speed } = m
    car.position.set(m.x, 0, m.z)
    car.rotation.y = m.heading + slip
    body.rotation.x = slip * 0.09
    body.rotation.z = clamp(-m.accel * 0.0014, -0.04, 0.04)
    for (const pv of pivots) pv.rotation.y = -slip * 0.7
    // capped: faster spin would strobe into ghost rings at 60 fps
    spin -= Math.min((speed / WHEEL_R) * (1 + Math.abs(slip) * 0.8), 17) * dt
    for (const w of spins) w.rotation.z = spin

    // smoke + skid marks while sliding
    const smokiness = smoothstep(0.06, 0.4, Math.abs(slip)) * smoothstep(0.5, 3.5, speed)
    const sliding = smokiness > 0.01
    car.updateMatrixWorld()
    emitDebt += dt * 320 * smokiness
    const bursts = Math.floor(emitDebt)
    emitDebt -= bursts
    for (let i = 0; i < 2; i++) {
      tmp.copy(rearLocal[i])
      car.localToWorld(tmp)
      tmp.y = 0.006
      if (!sliding) {
        lastRear[i] = null
        continue
      }
      const prev = lastRear[i]
      if (prev) {
        const dx = tmp.x - prev.x
        const dz = tmp.z - prev.z
        const len = Math.hypot(dx, dz)
        if (len > 0.1) {
          const m = skids[skidIdx++ % skids.length]
          m.visible = true
          m.position.set((tmp.x + prev.x) / 2, 0.006, (tmp.z + prev.z) / 2)
          m.rotation.y = Math.atan2(-dz, dx)
          m.scale.set(len + 0.05, 1, 0.26)
          // spread puffs along the travelled segment so fast motion leaves a continuous plume
          for (let k = 0; k < bursts; k++) emit(prev.clone().lerp(tmp, rand()), clamp(speed / 7, 0.45, 1))
          prev.copy(tmp)
        } else for (let k = 0; k < bursts; k++) emit(tmp, 0.5)
      } else lastRear[i] = tmp.clone()
    }

    for (const s of smoke) {
      if (!s.sprite.visible) continue
      s.life += dt
      const k = s.life / s.max
      if (k >= 1) {
        s.sprite.visible = false
        continue
      }
      const size = s.size * (0.8 + 3.4 * (1 - Math.pow(1 - k, 2)))
      s.sprite.scale.set(size, size, 1)
      const drag = Math.exp(-dt * 1.4)
      s.vx *= drag
      s.vz *= drag
      s.sprite.position.x += s.vx * dt
      s.sprite.position.z += s.vz * dt
      s.sprite.position.y += s.vy * dt
      const mat = s.sprite.material as THREE.SpriteMaterial
      mat.rotation += s.spin * dt
      mat.opacity = s.peak * look_.smokeGain * Math.pow(1 - k, 1.4) * Math.min(1, s.life * 12)
    }

    // camera: one continuous pull-back, then a sweep round to the car's front three-quarter
    const c = smootherstep(t / (DRIVE_SECONDS + 0.8))
    camera.position.lerpVectors(camFrom, camTo, c)
    if (portrait) camera.position.multiplyScalar(1.18)
    const swept = smootherstep((t - 1.3) / (HERO_AT - 1.3))
    const a = -1.2 * swept - 0.02 * Math.max(0, t - HERO_AT) * smoothstep(HERO_AT, HERO_AT + 0.6, t)
    const { x, z } = camera.position
    camera.position.x = x * Math.cos(a) - z * Math.sin(a)
    camera.position.z = x * Math.sin(a) + z * Math.cos(a)
    const follow = 0.28 * (1 - c * 0.6)
    look.set(lookFixed.x + (m.followX - lookFixed.x) * follow, lookFixed.y, lookFixed.z + (m.followZ - lookFixed.z) * follow)
    camera.lookAt(look)

    // Centre the car as it comes to rest, and keep it there through the sweep. The
    // picture is slid, not the camera turned, so the perspective stays the same.
    camera.clearViewOffset()
    const lock = smootherstep((t - 0.9) / (DRIVE_SECONDS - 0.9))
    if (lock > 0) {
      const box = framing()
      const dx = (box.left + box.right) / 2 - 0.5
      const dy = (box.top + box.bottom) / 2 - (portrait ? CAR_AT.portrait : CAR_AT.landscape)
      camera.setViewOffset(width, height, dx * width * lock, dy * height * lock, width, height)
    }
  }

  /** Motion sample for measuring smoothness (see `npm run intro -- --trace`). */
  const state = () => {
    const dir = camera.getWorldDirection(new THREE.Vector3())
    return { x: car.position.x, z: car.position.z, yaw: car.rotation.y, cam: Math.atan2(dir.z, dir.x) }
  }

  /** Close-up for checking the model: camera placed in the car's own coordinates. */
  const view = (x: number, y: number, z: number, fov: number) => {
    car.updateMatrixWorld()
    camera.position.copy(car.localToWorld(new THREE.Vector3(x, y, z)))
    camera.clearViewOffset()
    camera.fov = fov
    camera.updateProjectionMatrix()
    camera.lookAt(car.localToWorld(new THREE.Vector3(0, 0.55, 0)))
  }

  return { step, state, view, framing, draw: () => composer.render() }
}
