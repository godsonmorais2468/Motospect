import * as THREE from 'three'

/**
 * Procedural grand-tourer coupé, original design. Body and glasshouse are lofted
 * from smooth cross-sections; lamps, glass and wheel wells are material regions
 * of those surfaces, so they sit flush the way real panels do. Forward is +X.
 * Rendered offline only, so detail is not a runtime cost.
 */

export const WHEEL_R = 0.4
export const AXLE = 1.4
export const TRACK = 0.83
const HALF_L = 2.32
const ARCH_R = 0.472
const RIM_R = 0.298

type Pt = [number, number]

/** Smooth 1D curve through (x, y) control points. */
function curve1D(pts: Pt[]) {
  const slope = (k: number) => {
    const a = pts[Math.max(0, k - 1)]
    const b = pts[Math.min(pts.length - 1, k + 1)]
    return (b[1] - a[1]) / (b[0] - a[0])
  }
  return (x: number) => {
    if (x <= pts[0][0]) return pts[0][1]
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1]
    let i = 0
    while (x > pts[i + 1][0]) i++
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const h = x1 - x0
    const s = (x - x0) / h
    const s2 = s * s
    const s3 = s2 * s
    return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * slope(i) + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * h * slope(i + 1)
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))

/* ---------------- proportions ---------------- */

/** Fender crest / shoulder height along the car: high over the wheels, low in the doors. */
const crestLine = curve1D([
  [-HALF_L, 0.84],
  [-2.1, 0.945],
  [-1.75, 0.985],
  [-1.4, 0.99],
  [-0.9, 0.935],
  [-0.2, 0.885],
  [0.6, 0.885],
  [1.0, 0.905],
  [1.4, 0.93],
  [1.85, 0.82],
  [HALF_L, 0.62],
])

const roofLine = curve1D([
  [-1.66, 0.925],
  [-1.25, 1.075],
  [-0.8, 1.215],
  [-0.35, 1.285],
  [0.05, 1.272],
  [0.42, 1.15],
  [0.78, 0.965],
  [1.0, 0.8],
])
const CAB_REAR = -1.66
const CAB_FRONT = 1.0

/** 0 → 1 over the last stretch of nose and tail, used to round them off. */
const endRound = (x: number) => Math.max(0, (Math.abs(x) - (HALF_L - 0.44)) / 0.44)

function halfWidth(x: number) {
  let w = 0.945
  w *= 1 - 0.09 * Math.pow(smooth(1.45, HALF_L, x), 1.5)
  w *= 1 - 0.06 * Math.pow(smooth(-1.6, -HALF_L, x), 1.4)
  w += 0.034 * Math.exp(-Math.pow((x - AXLE) / 0.4, 2)) + 0.052 * Math.exp(-Math.pow((x + AXLE) / 0.46, 2))
  return w * (1 - 0.22 * Math.pow(endRound(x), 2.4))
}

const floorLine = (x: number) => 0.255 + 0.07 * smooth(1.9, HALF_L, x) + 0.15 * smooth(-1.85, -HALF_L, x) + 0.05 * Math.pow(endRound(x), 3)

/** Lower edge of the body side: rises into the wheel arches. */
function sillLine(x: number) {
  let b = floorLine(x) + 0.012
  for (const ax of [AXLE, -AXLE]) {
    const d = x - ax
    if (Math.abs(d) < ARCH_R) b = Math.max(b, WHEEL_R + Math.sqrt(ARCH_R * ARCH_R - d * d))
  }
  return b
}

/** Half cross-section from the underside centre to the top centre. v = k/10 hits point k. */
function bodySection(x: number) {
  const w = halfWidth(x)
  const b0 = floorLine(x)
  const bs = sillLine(x)
  const round = Math.pow(endRound(x), 3)
  const t = crestLine(x) - 0.07 * round
  const H = Math.max(0.05, t - bs)
  const sculpt = Math.min(1, H / 0.34)
  const hoodDip = 0.075 * smooth(0.75, 1.2, x) * (1 - smooth(1.85, 2.2, x)) + 0.018 * smooth(-1.3, -1.8, x)
  const top = t - hoodDip
  const p = (z: number, y: number) => new THREE.Vector2(z, y)
  return new THREE.SplineCurve([
    p(0, b0),
    p(w * 0.57, b0),
    p(w * 0.62, bs + 0.004),
    p(w - 0.035, bs + 0.014),
    p(w - 0.004, bs + H * 0.2),
    p(w - 0.004 - 0.058 * sculpt, bs + H * 0.44),
    p(w + 0.004, bs + H * 0.7),
    p(w - 0.03 - 0.012 * sculpt, bs + H * 0.87),
    p(w * 0.77, t + 0.004),
    p(w * 0.44, top + 0.004),
    p(0, top + 0.012),
  ])
}

/** Outermost body side point at height y (for panel lines and trim). */
function sideZ(x: number, y: number) {
  const s = bodySection(x)
  let best = new THREE.Vector2(0, 0)
  let diff = Infinity
  for (let i = 0; i <= 240; i++) {
    const q = s.getPoint(0.3 + (0.5 * i) / 240)
    const d = Math.abs(q.y - y)
    if (d < diff) {
      diff = d
      best = q
    }
  }
  return best.x
}

/** Glasshouse surface: v = 0 at the beltline, 1 at the roof centre. */
function cabinPoint(x: number, v: number): Pt {
  const a = (v * Math.PI) / 2
  const base = crestLine(x) - 0.085
  const top = Math.max(base + 0.008, roofLine(x))
  const w = halfWidth(x) * 0.8
  const z = w * Math.pow(Math.max(0, Math.cos(a)), 0.52) * (1 - 0.21 * Math.sin(a))
  const y = base + (top - base) * Math.pow(Math.max(0, Math.sin(a)), 0.78)
  return [z, y]
}

/* ---------------- surface builder ---------------- */

/**
 * Lofts half cross-sections along x, mirrors them, and assigns each face a
 * material index from its position (x, v).
 */
function loft(xs: number[], half: (x: number) => Pt[], pick: (x: number, v: number) => number) {
  const pos: number[] = []
  const uv: number[] = []
  const faces: number[][] = []
  let H = 0
  let M = 0
  for (const x of xs) {
    const h = half(x)
    H = h.length
    const ring: Pt[] = [...h, ...h.slice(1, -1).reverse().map(([z, y]) => [-z, y] as Pt)]
    M = ring.length
    ring.forEach(([z, y], j) => {
      pos.push(x, y, z)
      uv.push(x * 6, (j / M) * 40)
    })
  }
  const add = (m: number, ...i: number[]) => (faces[m] ??= []).push(...i)
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < M; j++) {
      const k = j < H - 1 ? j : M - 1 - j
      const m = pick((xs[i] + xs[i + 1]) / 2, (k + 0.5) / (H - 1))
      const a = i * M + j
      const b = i * M + ((j + 1) % M)
      const c = (i + 1) * M + j
      const d = (i + 1) * M + ((j + 1) % M)
      add(m, a, b, c, b, d, c)
    }
  for (const [i, flip] of [
    [0, true],
    [xs.length - 1, false],
  ] as [number, boolean][]) {
    let cy = 0
    for (let j = 0; j < M; j++) cy += pos[(i * M + j) * 3 + 1]
    const centre = pos.length / 3
    pos.push(xs[i], cy / M, 0)
    uv.push(0, 0)
    for (let j = 0; j < M; j++) {
      const a = i * M + j
      const b = i * M + ((j + 1) % M)
      if (flip) add(0, centre, b, a)
      else add(0, centre, a, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  const index: number[] = []
  faces.forEach((list, m) => {
    if (!list) return
    g.addGroup(index.length, list.length, m)
    for (const v of list) index.push(v)
  })
  g.setIndex(index)
  g.computeVertexNormals()
  // collapsed faces leave zero-length normals, which shade as NaN and bloom into glare blocks
  const n = g.attributes.normal
  for (let i = 0; i < n.count; i++) if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.5) n.setXYZ(i, 0, 1, 0)
  return g
}

/* ---------------- textures ---------------- */

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Fine metallic-flake normal map. */
function flakeNormals() {
  const n = 256
  const data = new Uint8Array(n * n * 4)
  let seed = 11
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = 128 + (r() - 0.5) * 120
    data[i * 4 + 1] = 128 + (r() - 0.5) * 120
    data[i * 4 + 2] = 255
    data[i * 4 + 3] = 255
  }
  const t = new THREE.DataTexture(data, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

const meshPattern = () => {
  const t = canvasTexture(256, 64, (g) => {
    g.fillStyle = '#030305'
    g.fillRect(0, 0, 256, 64)
    g.strokeStyle = '#3a3d4a'
    g.lineWidth = 2
    for (let x = -64; x < 320; x += 12) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x + 64, 64)
      g.moveTo(x + 64, 0)
      g.lineTo(x, 64)
      g.stroke()
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const plate = () =>
  canvasTexture(520, 112, (g) => {
    g.fillStyle = '#eef0f6'
    g.fillRect(0, 0, 520, 112)
    g.fillStyle = '#1f2a8a'
    g.fillRect(0, 0, 52, 112)
    g.fillStyle = '#0d0f1c'
    g.font = '800 68px "Plus Jakarta Sans Variable", system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('MOTOSPECT', 288, 60, 440)
  })

const drilledDisc = () =>
  canvasTexture(256, 256, (g) => {
    g.fillStyle = '#8b8d96'
    g.fillRect(0, 0, 256, 256)
    for (let ring = 40; ring < 128; ring += 6) {
      g.strokeStyle = ring % 12 ? '#7c7e88' : '#999ba3'
      g.beginPath()
      g.arc(128, 128, ring, 0, Math.PI * 2)
      g.stroke()
    }
    g.fillStyle = '#25262c'
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2
      for (const [r, o] of [
        [78, 0],
        [96, 0.09],
        [113, 0.18],
      ]) {
        g.beginPath()
        g.arc(128 + Math.cos(a + o) * r, 128 + Math.sin(a + o) * r, 4, 0, Math.PI * 2)
        g.fill()
      }
    }
  })

/* ---------------- helpers ---------------- */

const tube = (points: THREE.Vector3[], radius: number, material: THREE.Material, closed = false) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'centripetal'), Math.max(32, points.length * 6), radius, 8, closed), material)

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Flat plate following the nose or tail outline (splitter, diffuser). */
function lipPlate(from: number, to: number, y: number, thickness: number, inset: number, material: THREE.Material) {
  const shape = new THREE.Shape()
  const xs = range(from, to, 24)
  xs.forEach((x, i) => {
    const w = halfWidth(x) + inset
    if (i === 0) shape.moveTo(x, w)
    else shape.lineTo(x, w)
  })
  for (const x of [...xs].reverse()) shape.lineTo(x, -(halfWidth(x) + inset))
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 })
  g.rotateX(Math.PI / 2)
  const m = new THREE.Mesh(g, material)
  m.position.y = y + thickness
  return m
}

/* ---------------- wheels ---------------- */

function tyreGeometry() {
  const half: Pt[] = [
    [RIM_R, -0.138],
    [0.322, -0.153],
    [0.352, -0.158],
    [0.378, -0.148],
    [0.393, -0.128],
    [WHEEL_R, -0.105],
    [WHEEL_R, -0.072],
    [0.386, -0.066],
    [0.386, -0.054],
    [WHEEL_R, -0.048],
    [WHEEL_R, -0.008],
    [0.386, -0.004],
  ]
  const profile = [...half, ...[...half].reverse().map(([r, y]) => [r, -y] as Pt)].map(([r, y]) => new THREE.Vector2(r, y))
  const g = new THREE.LatheGeometry(profile, 96)
  g.rotateX(Math.PI / 2)
  return g
}

/** One tapered spoke, dished so it sinks towards the hub. */
function spokeGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0.055, -0.021)
  s.lineTo(RIM_R - 0.012, -0.012)
  s.lineTo(RIM_R - 0.012, 0.012)
  s.lineTo(0.055, 0.021)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.007, bevelSegments: 3 })
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.052 + 0.3 * Math.hypot(p.getX(i), p.getY(i)))
  g.computeVertexNormals()
  return g
}

function caliperGeometry() {
  const s = new THREE.Shape()
  const a0 = 0.15
  const a1 = 1.35
  s.absarc(0, 0, 0.252, a0, a1, false)
  s.absarc(0, 0, 0.165, a1, a0, true)
  return new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 24 })
}

/* ---------------- car ---------------- */

export interface CarRig {
  car: THREE.Group
  body: THREE.Group
  spins: THREE.Group[]
  pivots: THREE.Group[]
  lightTargets: THREE.Object3D[]
}

export function buildCar(): CarRig {
  const car = new THREE.Group()
  const body = new THREE.Group()
  car.add(body)

  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...p })
  const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...p })

  const paint = phys({ color: '#2a22b8', metalness: 0.72, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08, normalMap: flakeNormals(), normalScale: new THREE.Vector2(0.06, 0.06) })
  const glass = phys({ color: '#04050a', metalness: 0.4, roughness: 0.09, clearcoat: 0.6, clearcoatRoughness: 0.07, envMapIntensity: 0.55 })
  const gloss = phys({ color: '#07080b', metalness: 0.3, roughness: 0.18, clearcoat: 1 })
  const matte = std({ color: '#08090c', roughness: 0.9, metalness: 0 })
  const lens = phys({ color: '#12141c', metalness: 0.95, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.8 })
  const redLens = phys({ color: '#3a0410', metalness: 0.4, roughness: 0.08, clearcoat: 1, emissive: '#5a0012', emissiveIntensity: 0.7 })
  const chrome = std({ color: '#d7dae4', metalness: 1, roughness: 0.14 })
  const satin = std({ color: '#8d919e', metalness: 1, roughness: 0.32 })
  const drl = std({ color: '#ffffff', emissive: '#eef3ff', emissiveIntensity: 7 })
  const tail = std({ color: '#7a0010', emissive: '#ff0a22', emissiveIntensity: 2.6 })
  const rubber = std({ color: '#101013', roughness: 0.88, metalness: 0 })
  const rimDark = std({ color: '#1d1f26', metalness: 0.9, roughness: 0.38 })
  const rimFace = std({ color: '#b9bdc9', metalness: 1, roughness: 0.22 })
  const discMat = std({ map: drilledDisc(), metalness: 0.85, roughness: 0.4 })
  const caliper = std({ color: '#c8f03c', roughness: 0.3, metalness: 0.25 })

  /* body shell: 0 paint, 1 wheel well, 2 headlamp lens, 3 tail lens, 4 gloss black */
  const V = 160
  const shell = new THREE.Mesh(
    loft(
      range(-HALF_L, HALF_L, 520),
      (x) => {
        const s = bodySection(x)
        return range(0, 1, V + 1).map((v) => {
          const q = s.getPoint(v)
          return [q.x, q.y] as Pt
        })
      },
      (x, v) => {
        const archHere = Math.abs(Math.abs(x) - AXLE) < ARCH_R
        if (v < (archHere ? 0.3 : 0.2)) return 1
        if (x > 1.82 + (0.8 - v) * 1.5 && x < 2.2 && v > 0.672 && v < 0.792) return 2
        if (x < -2.1 && v > 0.655 && v < 0.79) return 3
        if (!archHere && v < 0.335 && Math.abs(x) < 1.0) return 4 // rocker panel
        if (Math.abs(x) > HALF_L - 0.2 && v < 0.43) return 4 // lower bumpers
        return 0
      },
    ),
    [paint, matte, lens, redLens, gloss],
  )
  shell.castShadow = true
  shell.receiveShadow = true
  body.add(shell)

  /* glasshouse: 0 paint, 1 glass, 2 gloss black pillar */
  const windowFront = (v: number) => 0.68 - 0.86 * (v - 0.1)
  const windowRear = (v: number) => -1.08 + 0.7 * (v - 0.1)
  const cabin = new THREE.Mesh(
    loft(
      range(CAB_REAR, CAB_FRONT, 420),
      (x) => range(0, 1, 121).map((v) => cabinPoint(x, v)),
      (x, v) => {
        if (v > 0.09 && v < 0.55 && x > windowRear(v) && x < windowFront(v)) return x > -0.36 && x < -0.285 ? 2 : 1
        if (x < 0.95 && v > 0.1 && x > windowFront(v) + 0.1) return 1 // windscreen
        if (x < 0.95 && x > 0.14 && v > 0.58) return 1
        if (x < -0.66 && x > -1.48 && v > 0.64) return 1 // rear window
        return 0
      },
    ),
    [paint, glass, gloss],
  )
  cabin.castShadow = true
  body.add(cabin)

  for (const side of [1, -1] as const) {
    const onCab = (x: number, v: number) => {
      const [z, y] = cabinPoint(x, v)
      return v3(x, y, side * (z + 0.003))
    }
    const onSide = (x: number, y: number, lift = 0.001) => v3(x, y, side * (sideZ(x, y) + lift))
    const bodyAt = (x: number, v: number, lift = 0.003) => {
      const q = bodySection(x).getPoint(v)
      return v3(x, q.y + lift, side * (q.x + lift))
    }

    // window surround
    const outline: THREE.Vector3[] = []
    for (const v of range(0.09, 0.55, 8)) outline.push(onCab(windowFront(v), v))
    for (const x of range(windowFront(0.55), windowRear(0.55), 10).slice(1)) outline.push(onCab(x, 0.55))
    for (const v of range(0.55, 0.09, 8).slice(1)) outline.push(onCab(windowRear(v), v))
    for (const x of range(windowRear(0.09), windowFront(0.09), 14).slice(1, -1)) outline.push(onCab(x, 0.09))
    body.add(tube(outline, 0.0085, satin, true))

    // door shut lines, bonnet and boot lines, fuel flap
    const low = (x: number) => sillLine(x) + 0.075
    const high = (x: number) => crestLine(x) - 0.05
    body.add(tube(range(0, 1, 12).map((k) => onSide(0.66 + 0.06 * Math.sin(k * Math.PI), lerp(low(0.66), high(0.66), k))), 0.0045, matte))
    body.add(tube(range(0, 1, 12).map((k) => onSide(-0.62 - 0.07 * k * k, lerp(low(-0.62), high(-0.66), k))), 0.0045, matte))
    body.add(tube(range(-0.62, 0.66, 14).map((x) => onSide(x, low(x))), 0.0045, matte))
    body.add(tube(range(0.98, 2.02, 18).map((x) => bodyAt(x, 0.835, 0.001)), 0.0042, matte))
    body.add(tube(range(-2.14, -1.66, 10).map((x) => bodyAt(x, 0.83, 0.001)), 0.0042, matte))
    if (side === 1) {
      const flap = range(0, Math.PI * 2, 20)
        .slice(0, -1)
        .map((a) => onSide(-1.72 + Math.cos(a) * 0.085, crestLine(-1.72) - 0.1 + Math.sin(a) * 0.045, 0.002))
      body.add(tube(flap, 0.0035, matte, true))
    }

    // flush door handle
    const hy = crestLine(-0.42) - 0.115
    body.add(tube([onSide(-0.52, hy, 0.01), onSide(-0.42, hy + 0.004, 0.016), onSide(-0.32, hy, 0.01)], 0.013, chrome))

    // arch lips
    for (const ax of [AXLE, -AXLE]) {
      const lip = range(-0.06, Math.PI + 0.06, 30).map((a) => {
        const x = ax - Math.cos(a) * (ARCH_R + 0.006)
        return v3(x, WHEEL_R + Math.sin(a) * (ARCH_R + 0.006), side * (halfWidth(x) - 0.022))
      })
      body.add(tube(lip, 0.016, gloss))
    }

    // headlamp: daytime strip along the top edge and two projectors
    body.add(tube(range(1.9, 2.18, 8).map((x) => bodyAt(x, lerp(0.784, 0.75, (x - 1.9) / 0.28), 0.006)), 0.011, drl))
    for (const [x, v] of [
      [2.04, 0.727],
      [2.14, 0.712],
    ]) {
      const p = bodyAt(x, v, 0.001)
      const ring = new THREE.Mesh(new THREE.SphereGeometry(0.034, 20, 14), chrome)
      ring.position.copy(p)
      ring.scale.set(1, 0.8, 0.8)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 12), drl)
      eye.position.copy(p).add(v3(0.022, 0.006, side * 0.01))
      body.add(ring, eye)
    }

    // side intake in the front bumper
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.26), new THREE.MeshStandardMaterial({ map: meshPattern(), roughness: 0.6 }))
    intake.position.set(HALF_L - 0.035, 0.4, side * 0.46)
    intake.rotation.y = side * 0.3
    body.add(intake)

    // mirror: shell, glass and stalk
    const shellM = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 20), paint)
    shellM.scale.set(0.95, 0.62, 1.2)
    shellM.position.set(0.78, 1.0, side * 0.96)
    shellM.castShadow = true
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.075, 28), glass)
    face.scale.set(1.15, 0.7, 1)
    face.rotation.y = -Math.PI / 2
    face.position.set(0.7, 1.0, side * 0.965)
    body.add(shellM, face, tube([v3(0.82, 0.915, side * 0.76), v3(0.8, 0.955, side * 0.84), v3(0.79, 0.975, side * 0.91)], 0.018, gloss))

    // side skirt blade
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.028, 0.1), gloss)
    skirt.position.set(0, 0.268, side * (halfWidth(0) - 0.05))
    body.add(skirt)
  }

  /* nose: grille, badge-free plate, splitter */
  const grilleShape = new THREE.Shape()
  grilleShape.moveTo(-0.31, 0.075)
  grilleShape.quadraticCurveTo(0, 0.1, 0.31, 0.075)
  grilleShape.lineTo(0.23, -0.075)
  grilleShape.quadraticCurveTo(0, -0.095, -0.23, -0.075)
  grilleShape.closePath()
  const pattern = meshPattern()
  pattern.repeat.set(3, 6)
  const grille = new THREE.Mesh(new THREE.ShapeGeometry(grilleShape, 24), std({ map: pattern, roughness: 0.55, metalness: 0.4 }))
  grille.rotation.y = Math.PI / 2
  grille.position.set(HALF_L + 0.004, 0.465, 0)
  body.add(grille)
  const grillePoints = grilleShape.getPoints(10).slice(0, -1)
  body.add(tube(grillePoints.map((p) => v3(HALF_L + 0.008, 0.465 + p.y, -p.x)), 0.007, satin, true))

  const plateMat = std({ map: plate(), roughness: 0.45, metalness: 0.1 })
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.1), plateMat)
  frontPlate.rotation.y = Math.PI / 2
  frontPlate.position.set(HALF_L + 0.016, 0.36, 0)
  body.add(frontPlate)
  body.add(lipPlate(1.95, HALF_L + 0.05, 0.262, 0.024, 0.02, gloss))

  /* tail: light bar, plate, diffuser, exhausts, lip spoiler */
  const tailX = -HALF_L - 0.004
  body.add(tube(range(-0.66, 0.66, 12).map((z) => v3(tailX + 0.012 * Math.abs(z), 0.755 + 0.008 * (1 - z * z), z)), 0.013, tail))
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.1), plateMat)
  rearPlate.rotation.y = -Math.PI / 2
  rearPlate.position.set(tailX - 0.008, 0.62, 0)
  body.add(rearPlate)
  body.add(lipPlate(-HALF_L - 0.03, -2.0, 0.36, 0.03, 0.005, gloss))
  for (const z of [-0.27, -0.09, 0.09, 0.27]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.012), gloss)
    fin.position.set(-HALF_L + 0.08, 0.34, z)
    body.add(fin)
  }
  for (const z of [0.5, -0.5]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.14, 32, 1, true), chrome)
    pipe.rotation.z = Math.PI / 2
    pipe.position.set(-HALF_L - 0.01, 0.405, z)
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.055, 28), matte)
    bore.rotation.y = -Math.PI / 2
    bore.position.set(-HALF_L - 0.03, 0.405, z)
    body.add(pipe, bore)
  }
  const spoiler = range(-0.7, 0.7, 12).map((z) => v3(-2.2, crestLine(-2.2) + 0.006 - 0.008 * z * z, z))
  body.add(tube(spoiler, 0.018, gloss))

  /* wipers */
  for (const z of [0.28, -0.22]) {
    const wiper = range(0, 1, 6).map((k) => {
      const x = 0.93 - 0.14 * k
      const at = z - 0.34 * k
      const v = Math.asin(Math.min(1, 1 - Math.abs(at) / (halfWidth(x) * 0.8))) / (Math.PI / 2)
      return v3(x, cabinPoint(x, Math.max(0.35, v))[1] + 0.014, at)
    })
    body.add(tube(wiper, 0.008, matte))
  }
  /* wheels */
  const tyre = tyreGeometry()
  const barrel = new THREE.CylinderGeometry(RIM_R - 0.006, RIM_R - 0.006, 0.27, 64, 1, true).rotateX(Math.PI / 2)
  const lipGeo = new THREE.TorusGeometry(RIM_R - 0.003, 0.011, 12, 96)
  const spoke = spokeGeometry()
  const hub = new THREE.CylinderGeometry(0.068, 0.078, 0.05, 40).rotateX(Math.PI / 2)
  const cap = new THREE.CylinderGeometry(0.03, 0.03, 0.02, 32).rotateX(Math.PI / 2)
  const nut = new THREE.CylinderGeometry(0.009, 0.009, 0.02, 12).rotateX(Math.PI / 2)
  const disc = new THREE.CircleGeometry(0.236, 64)
  const bell = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 40).rotateX(Math.PI / 2)
  const caliperGeo = caliperGeometry()

  const spins: THREE.Group[] = []
  const pivots: THREE.Group[] = []
  for (const [x, z] of [
    [AXLE, TRACK],
    [AXLE, -TRACK],
    [-AXLE, TRACK],
    [-AXLE, -TRACK],
  ]) {
    const pivot = new THREE.Group()
    pivot.position.set(x, WHEEL_R, z)
    if (z < 0) pivot.scale.z = -1
    const spin = new THREE.Group()
    const t = new THREE.Mesh(tyre, rubber)
    t.castShadow = true
    spin.add(t, new THREE.Mesh(barrel, rimDark))
    const rotor = new THREE.Mesh(disc, discMat)
    rotor.position.z = 0.002
    spin.add(rotor)
    const centre = new THREE.Mesh(bell, rimDark)
    centre.position.z = 0.025
    spin.add(centre)
    const lip = new THREE.Mesh(lipGeo, chrome)
    lip.position.z = 0.14
    spin.add(lip)
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      for (const split of [-0.17, 0.17]) {
        const s = new THREE.Mesh(spoke, rimFace)
        s.rotation.z = a + split
        s.castShadow = true
        spin.add(s)
      }
      const n = new THREE.Mesh(nut, chrome)
      n.position.set(Math.cos(a + 0.63) * 0.048, Math.sin(a + 0.63) * 0.048, 0.108)
      spin.add(n)
    }
    const h = new THREE.Mesh(hub, rimFace)
    h.position.z = 0.074
    const c = new THREE.Mesh(cap, gloss)
    c.position.z = 0.108
    spin.add(h, c)
    pivot.add(spin)
    const cal = new THREE.Mesh(caliperGeo, caliper)
    cal.position.z = 0.002
    cal.rotation.z = x > 0 ? 1.7 : -0.1
    pivot.add(cal)
    car.add(pivot)
    spins.push(spin)
    if (x > 0) pivots.push(pivot)
  }

  const lightTargets: THREE.Object3D[] = []
  for (const side of [1, -1]) {
    const spot = new THREE.SpotLight('#f1f4ff', 22, 16, 0.4, 0.7, 1.3)
    spot.position.set(2.3, 0.7, side * 0.6)
    spot.target.position.set(9, 0, side * 1.2)
    car.add(spot, spot.target)
    lightTargets.push(spot.target)
  }

  // soft contact shadow, plus a darker patch under each tyre
  const soft = canvasTexture(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 8, 64, 64, 64)
    grd.addColorStop(0, 'rgba(0,0,0,0.92)')
    grd.addColorStop(0.55, 'rgba(0,0,0,0.55)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
  })
  const shadowMat = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })
  const patch = (w: number, d: number, x: number, z: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat)
    m.rotation.x = -Math.PI / 2
    m.position.set(x, y, z)
    car.add(m)
  }
  patch(5.7, 2.7, 0, 0, 0.011)
  for (const x of [AXLE, -AXLE]) for (const z of [TRACK, -TRACK]) patch(0.62, 0.46, x, z, 0.013)

  return { car, body, spins, pivots, lightTargets }
}
