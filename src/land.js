import { surfaceHeight, valleyVolumes } from './bend.js'
import { plots, villages, trailAt } from './routes.js'
const artStudy = import.meta.env?.MODE === 'valley'
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const mix = (a, b, t) => a + t * (b - a)
export function ease(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function hash(x, z) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    a = ease(0, 1, x - i),
    b = ease(0, 1, z - j)
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b)
}
export const radius = 1320
export const road = (z) =>
  (13 * Math.sin(z / 26) + 17 * Math.sin(z / 84) - 4 * Math.sin(z / 10)) *
    (1 - ease(795, 860, Math.abs(z))) -
  14 * (1 - ease(13, 52, Math.abs(z - 666)))
export const roadDistance = (x, z) => Math.min(Math.abs(x - road(z)), trailAt(x, z).distance)
export const regions = {
  valley: { name: 'Stonepine Valley', map: [102, 161, 68] },
  alpine: { name: 'Frostfall Range', map: [180, 221, 247] },
  mesa: { name: 'Copper Badlands', map: [222, 106, 50] },
  marsh: { name: 'Alder Wetlands', map: [29, 159, 127] },
  grove: { name: 'Westmere Woods', map: [189, 113, 29] },
}

// Feather both the valley edge and the diagonal watersheds. Sampling in
// world coordinates keeps distant terrain, planted tiles and the atlas aligned.
export function biomeAt(x, z) {
  const u = x + 155 * (noise(x / 148, z / 179) - 0.5)
  const v = z + 146 * (noise(z / 124 + 7, x / 190) - 0.5)
  const eastWest = ease(-124, 124, Math.abs(u) - Math.abs(v))
  const outer = ease(285, 605, Math.hypot(u, v))
  const across = outer * eastWest,
    along = outer - across
  return {
    id:
      outer < 0.5 ? 'valley' : eastWest > 0.5 ? (u > 0 ? 'mesa' : 'grove') : v > 0 ? 'marsh' : 'alpine',
    alpine: v < 0 ? along : 0,
    marsh: v > 0 ? along : 0,
    mesa: u > 0 ? across : 0,
    grove: u > 0 ? 0 : across,
  }
}
export const lake = (x, z) =>
  Math.hypot((x + 112 + 16 * Math.cos(z / 37)) / 1.05, (z + 58) * 0.67) - 86 + noise(x / 22, z / 25) * 9
export function height(x, z) {
  if (artStudy) return surfaceHeight(x, z, noise, ease)
  const d = Math.hypot(x, z),
    shore = Math.min(
      lake(x, z),
      Math.hypot((x - 476) * 0.74, z - 294) - 110 + 18 * noise(x / 27, z / 31),
      Math.hypot(x + 376, (z + 558) * 0.82) - 139 + 21 * noise(x / 63, z / 42),
    )
  const w = ease(20, 190, d),
    ridge = ease(radius - 65, radius + 190, d)
  let hills =
    (noise(x / 82 + 3, z / 82 + 2) - 0.46) * (14 + 32 * w) +
    (noise(x / 38 - 4, z / 38) - 0.45) * (4 + 9 * w)
  const crags = 1 - Math.abs(noise(x / 97, z / 102) * 2 - 1)
  const rough = noise(x / 16, z / 16) * 1.55 + noise(x / 6, z / 6) * 0.42 + noise(x / 2, z / 2) * 0.14
  const base =
    6 +
    ease(6, 60, d) * hills +
    ease(200, 460, d) *
      (noise(x / 230, z / 202) * 36 + crags * 11) *
      ease(5, 90, Math.abs(x - road(z))) +
    rough * (0.3 + ease(3, 9, Math.abs(x - road(z))) * 0.7)
  let y = mix(-3 + rough * 0.3, Math.max(1.1, base), ease(-12, 26, shore))
  if (d > 280) {
    const outer = ease(380, 870, d) * ease(0, 48, shore)
    const { alpine, mesa, marsh } = biomeAt(x, z)
    // Raised granite ridges, eroded sandstone shelves and flat river meadows.
    const relief = noise(x / 96 - 6, z / 103)
    y += outer * alpine * (21 + crags ** 3 * 34 + relief * 28)
    y +=
      outer *
      mesa *
      (ease(0.41, 0.53, relief) * 13 + ease(0.59, 0.66, relief) * 21 + ease(0.73, 0.8, relief) * 12)
    const fen = noise(x / 43, z / 67)
    y = mix(y, 1.3 + rough * 0.72 + relief * 4.8, outer * marsh)
    y -= ease(920, 990, d) * marsh * (1 - ease(0.18, 0.45, fen)) * 5.4
    if (d > 920) {
      const water =
        Math.min(
          Math.hypot((x - 151) * 0.84, (z - 1057) * 1.26) - 114,
          Math.hypot((x + 503) * 0.76, (z - 1098) * 1.14) - 113,
          Math.hypot((x + 1053) * 1.25, z + 94) - 124,
          Math.hypot((x - 323) * 0.94, z + 1158) - 88,
        ) +
        (noise(x / 21, z / 37) - 0.5) * 20
      y = mix(y, -3 + rough * 0.3, ease(920, 965, d) * (1 - ease(-11, 24, water)))
    }
  }
  const trail = trailAt(x, z)
  if (trail.distance < 52) {
    const strength = 1 - ease(7, 52, trail.distance)
    y = mix(y, trail.y + (rough - 0.85) * 0.31, strength)
  }
  if (d > 886)
    for (const v of villages) {
      const apron = v.biome === 'marsh' ? 49 : 125
      if (Math.abs(v.x - x) > apron || Math.abs(v.z - z) > apron) continue
      const range = Math.hypot(x - v.x, z - v.z)
      y = mix(v.y + rough * 0.15, y, ease(30, apron, range))
    }
  return y + ridge * (10 + crags * 33 + rough * 4)
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const heading = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function offset(p, dx, dz) {
  return {
    x: p.x + Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz,
    z: p.z + Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz,
  }
}

export const millSites = [
  [-36, -86],
  [22, -124],
  [115, 83],
  [-162, 135],
  [85, -240],
  [-310, 260],
  [285, -392],
  [-175, -592],
  [510, -232],
  [48, 425],
  [32, 670],
  [-628, 87],
  [704, 160],
  [-714, -240],
]
export const cottages = [
  [9, 6],
  [13, -9],
  [-11, -8],
]
// A market is three 6 m stalls on one timber platform. Rotation points the counters toward the road.
export const markets = [
  ['Copperwind', 19, -6, -Math.PI / 2],
  ['Northpass', -5, -412, 0],
  ['Foxglove', -310, 227, 0],
  ['Eastbank', 540, -177, Math.PI],
  ['Mosslight', 72, 451, Math.PI],
  ['Reedhaven', -170, 176, 0],
].map(([name, x, z, angle]) => ({ name, x, z, angle, y: height(x, z) }))
export function marketNear(p) {
  if (artStudy) return undefined
  return markets.find((m) => distance(m, p) <= 24)
}
// Shared by the renderer, server-side projectile checks and camera.
export const buildings = []
for (const m of markets)
  for (const dx of [-6, 0, 6]) {
    buildings.push({
      x: m.x + dx * Math.cos(m.angle),
      z: m.z - dx * Math.sin(m.angle),
      r: 3.6,
      top: m.y + 8.3,
    })
  }
for (const [x, z] of millSites) {
  if (height(x, z) < 0.5) continue
  buildings.push({ x, z, r: 3.2, top: height(x, z) + 11.7 })
  for (const [a, b] of cottages) {
    if (height(x + a, z + b) < 0.4) continue
    buildings.push({ x: x + a, z: z + b, r: 3.55, top: height(x + a, z + b) + 4.5 })
  }
}
for (const v of villages) buildings.push(...plots(v))

if (artStudy) buildings.splice(0, buildings.length, ...valleyVolumes(height))

// Insert each cylinder in every cell touched by its padded bounds. Preserve
// world order where two collision volumes overlap.
const grid = new Map(),
  empty = []
const cellKey = (x, z) => x * 4096 + z
for (const o of buildings) {
  const r = o.r + 8
  for (let x = Math.floor((o.x - r) / 32); x <= Math.floor((o.x + r) / 32); x++)
    for (let z = Math.floor((o.z - r) / 32); z <= Math.floor((o.z + r) / 32); z++) {
      const key = cellKey(x, z)
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(o)
    }
}
export function blocked(point, padding = 0) {
  const nearby =
    padding > 8
      ? buildings
      : (grid.get(cellKey(Math.floor(point.x / 32), Math.floor(point.z / 32))) ?? empty)
  for (const o of nearby) {
    if (Math.abs(o.x - point.x) > o.r + padding || point.y > o.top) continue
    if ((point.x - o.x) ** 2 + (point.z - o.z) ** 2 < (o.r + padding) ** 2) return o
  }
  return null
}
