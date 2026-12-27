// Each plaza is a point on the outer road. The last coordinate is elevation.
// The street runs north/south except at the two passes marked east/west.
export const villages = [
  ['Snowbell', 0, -1040, 68, 'alpine'],
  ['Icewatch', 490, -982, 76, 'alpine', true],
  ['Kilnrock', 1020, -250, 36, 'mesa'],
  ['Redspire', 1070, 320, 30, 'mesa'],
  ['Willow Quay', 0, 1050, 2.4, 'marsh'],
  ['Rushwater', -510, 958, 2, 'marsh', true],
  ['Amberwick', -1000, 190, 22, 'grove'],
  ['Cider Hollow', -955, -390, 16, 'grove'],
].map(([name, x, z, y, biome, across], id) => ({
  name,
  x,
  z,
  y,
  biome,
  id,
  angle: across ? Math.PI / 2 : 0,
}))

// Local X runs across the street. A single footprint list drives both meshes and cover.
export function plots(v) {
  const mirror = v.id % 2 ? -1 : 1
  return [
    [-13, 0, 'tower'],
    [13, -17, 'house'],
    [13, 1, 'house'],
    [13, 18, 'house'],
    [-14, -18, 'house'],
    [-14, 18, 'house'],
  ].map(([dx, dz, kind], index) => {
    const u = (dx + Math.sign(dx) * 2.6 * Math.sin(index * 4.1 + v.id) ** 2) * mirror
    const w = dz + (index ? Math.sin(v.id * 13 + index * 3.7) * 2 : 0)
    return {
      x: v.x + u * Math.cos(v.angle) + w * Math.sin(v.angle),
      z: v.z - u * Math.sin(v.angle) + w * Math.cos(v.angle),
      angle:
        v.angle -
        (Math.sign(u) * Math.PI) / 2 +
        (index ? 0.22 * Math.sin(6.8 * v.id + index * 1.7) : 0),
      kind,
      index,
      r: kind === 'tower' ? 4.6 : 4.15,
      top: v.y + (kind === 'tower' ? (v.biome === 'marsh' ? 16.7 : 18.2) : 6.5),
    }
  })
}

const [north, pass, kiln, spire, quay, reed, amber, cider] = villages.map((v) => [v.x, v.z, v.y])
const northFork = [0, -928, 52],
  southFork = [0, 940, 3]
const eastFork = [1044, 34, 27],
  westFork = [-985, 32, 24]
export const routes = [
  [
    north,
    [0, -1112, 70],
    [182, -1098, 84],
    [319, -1010, 80],
    [403, -982, 76],
    pass,
    [571, -982, 76],
    [692, -888, 73],
    [752, -714, 58],
    [940, -584, 48],
    [1020, -351, 36],
    kiln,
    [1020, -168, 36],
    eastFork,
    [1070, 239, 30],
    spire,
    [1070, 407, 30],
    [946, 622, 21],
    [783, 727, 16],
    [620, 895, 6],
    [402, 954, 3],
    [222, 1081, 2.5],
    [0, 1135, 2.4],
    quay,
    southFork,
    [-201, 902, 4],
    [-409, 958, 2],
    reed,
    [-603, 958, 2],
    [-742, 774, 7],
    [-912, 638, 23],
    [-1038, 405, 28],
    [-1000, 268, 22],
    amber,
    [-1000, 114, 22],
    westFork,
    [-1030, -189, 22],
    [-955, -307, 16],
    cider,
    [-955, -471, 16],
    [-831, -678, 31],
    [-715, -830, 46],
    [-562, -930, 62],
    [-304, -944, 72],
    [-183, -997, 63],
    northFork,
    north,
  ],
  [[0, -862, 29], northFork],
  [[0, 866, 8], southFork],
  [
    [16, -320, 25],
    [143, -302, 30],
    [304, -263, 35],
    [413, -194, 27],
    [515, -113, 24],
    [691, -103, 26],
    [859, 19, 32],
    eastFork,
  ],
  [
    [9, 106, 1.1],
    [-102, 106, 6],
    [-245, 76, 16],
    [-431, 61, 28],
    [-616, 17, 38],
    [-796, -37, 31],
    westFork,
  ],
]

// Index short segments once. Terrain baking, roadside planting and map drawing
// query the same distance field without scanning the whole road network.
const cells = new Map()
const cell = (t) => Math.floor(t / 96)
const key = (i, j) => i + 128 * j
for (const route of routes)
  for (let k = 1; k < route.length; k++) {
    const [x, z, y] = route[k - 1],
      [bx, bz, by] = route[k]
    const dx = bx - x,
      dz = bz - z
    const segment = { x, z, y, dx, dz, dy: by - y, sq: dx * dx + dz * dz }
    for (let i = cell(Math.min(x, bx) - 52); i <= cell(Math.max(x, bx) + 52); i++)
      for (let j = cell(Math.min(z, bz) - 52); j <= cell(Math.max(z, bz) + 52); j++) {
        const id = key(i, j)
        if (!cells.has(id)) cells.set(id, [])
        cells.get(id).push(segment)
      }
  }
const offRoad = { distance: 52, y: 0 }
export function trailAt(x, z) {
  const candidates = cells.get(key(cell(x), cell(z)))
  if (!candidates) return offRoad
  let best = 52 * 52,
    grade = 0,
    total = 0
  for (const s of candidates) {
    const u = x - s.x,
      v = z - s.z
    const f = Math.max(0, Math.min(1, (u * s.dx + v * s.dz) / s.sq))
    const d = (u - f * s.dx) ** 2 + (v - f * s.dz) ** 2
    if (d >= 52 * 52) continue
    best = Math.min(d, best)
    // Blend overlapping shoulders to avoid a height jump at switchbacks.
    const weight = (1 - d / (52 * 52)) ** 2 / (0.01 + d)
    total += weight
    grade += weight * (s.y + f * s.dy)
  }
  return total ? { distance: Math.sqrt(best), y: grade / total } : offRoad
}
