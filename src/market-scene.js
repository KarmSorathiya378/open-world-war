import * as T from 'three'
import { kit } from './rig.js'
import { markets, distance } from './land.js'
import { merchants } from './trade.js'

const oak = 0x543221,
  dark = 0x351f18,
  copper = 0xd09345,
  iron = 0x303941,
  linen = 0xffe1ac
const colors = [0x257b77, 0xb84429, 0x658441]
const sides = [-1, 1]

function sign(parent, x, y, i) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 144
  const c = canvas.getContext('2d')
  c.fillStyle = ['#103c3e', '#512521', '#273c2b'][i]
  c.fillRect(0, 0, 768, 144)
  c.strokeStyle = '#dfa649'
  c.lineWidth = 5
  c.strokeRect(7, 7, 754, 130)
  c.lineWidth = 2
  c.strokeRect(15, 15, 738, 114)
  c.fillStyle = '#ffda85'
  for (const x of [46, 722]) {
    c.save()
    c.translate(x, 72)
    c.rotate(Math.PI / 4)
    c.fillRect(-10, -10, 20, 20)
    c.restore()
  }
  c.fillStyle = '#ffe9bf'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 72px Georgia, serif'
  c.fillText(merchants[i].job.toUpperCase(), 384, 76, 615)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const panel = new T.Mesh(
    new T.PlaneGeometry(4.3, 0.81),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  )
  panel.position.set(x, y, 1.93)
  parent.add(panel)
}

// A single shared set of meshes for all the outposts. Local +Z faces the trading floor.
function arcade() {
  const group = new T.Group()
  const { box, cyl, ball, finish } = kit()
  function barrel(x, z) {
    cyl(0x966339, x, 1.32, z, 0.76, 1, 'y', 'wood')
    for (const h of [0.94, 1.35, 1.76]) cyl(iron, x, h, z, 0.8, 0.065)
    cyl(oak, x, 1.842, z, 0.66, 0.03, 'y', 'wood')
  }
  function lamp(x, z) {
    cyl(iron, x, 3.24, z, 0.04, 0.44)
    for (const y of [2.67, 3.03]) cyl(copper, x, y, z, 0.32, 0.07)
    cyl(0xffc663, x, 2.85, z, 0.23, 0.32, 'y', 'glow')
    for (const s of sides) box(dark, x + 0.105 * s, 2.84, z + 0.05, 0.04, 0.38, 0.04)
  }
  function keeper(x, i) {
    const skin = [0xce8a5f, 0xb1734c, 0xb6744b][i],
      hair = [0x4a2115, 0xbbada0, 0x26140e][i]
    const z = 1.04
    ball(colors[i], x, 1.87, z, 0.72, 0.94, 0.47)
    box(0x844b26, x, 1.85, z + 0.16, 0.49, 0.64, 0.15)
    for (const s of sides) {
      ball(linen, x + s * 0.362, 1.98, z + 0.07, 0.225, 0.51, 0.305)
      ball(skin, x + s * 0.35, 1.83, z + 0.3, 0.15, 0.16, 0.43)
      ball(skin, x + s * 0.35, 1.86, z + 0.52, 0.185, 0.134, 0.17)
      box(copper, x + 0.18 * s, 2.15, z + 0.237, 0.047, 0.37, 0.04)
    }
    cyl(skin, x, 2.32, z, 0.19, 0.27, 'y', 'base')
    ball(hair, x, 2.62, z - 0.05, 0.49, 0.58, 0.53)
    ball(skin, x, 2.53, z + 0.106, 0.423, 0.47, 0.415)
    for (const s of sides) {
      ball(hair, x + s * 0.095, 2.58, z + 0.289, 0.109, 0.036, 0.045)
      ball(iron, x + s * 0.095, 2.53, z + 0.295, 0.041, 0.038, 0.043)
      ball(copper, x + s * 0.209, 2.47, z + 0.094, 0.043, 0.085, 0.054)
    }
    ball(skin, x, 2.49, z + 0.31, 0.074, 0.117, 0.086)
    if (i === 1) {
      ball(hair, x, 2.35, z + 0.19, 0.41, 0.35, 0.32)
      cyl(iron, x, 2.79, z, 0.55, 0.18)
      cyl(copper, x, 2.735, z, 0.56, 0.046)
    } else {
      ball(hair, x - 0.04, 2.9, z - 0.13, 0.29, 0.31, 0.31)
      cyl(colors[i], x, 2.727, z, 0.511, 0.098, 'y', 'base')
    }
  }
  // Trestles, planks, stepped approach.
  box(dark, 0, 0.34, 0, 17.94, 0.84, 5.8)
  for (let n = -30; n <= 30; n++) box(n % 3 ? 0x966339 : 0xa77747, n * 0.297, 0.74, 0, 0.29, 0.12, 5.95)
  for (let n = 0; n < 9; n++) {
    box(n % 2 ? oak : 0x74432c, 0, 0.706 - n * 0.192, 3.06 + n * 0.235, 15.96, 0.204, 0.33)
  }
  for (let i = 0; i < 3; i++) {
    const x = 6 * (i - 1),
      high = i === 1 ? 0.92 : 0,
      tint = colors[i]
    for (const side of sides) {
      const edge = x + 2.83 * side
      for (const z of [-2.5, 1.48, 2.66]) {
        box(oak, edge, 1.31, z, 0.25, 5.85, 0.27)
        for (const y of [0.96, 3.32, 3.8]) box(iron, edge, y, z, 0.31, 0.119, 0.32)
      }
      box(oak, edge, 2.41, -0.43, 0.18, 3.51, 4.21)
      box(dark, edge, 3.71, 0.12, 0.28, 0.23, 5.88)
      box(oak, x + side * 2.13, 3.08, 2.68, 0.149, 1.66, 0.167, 0, 0, -side * 0.85)
      lamp(x + side * 2.22, 2.64)
      box(oak, x + side * 2.12, 2.51, -1.95, 0.98, 2.8, 0.19)
      for (const pane of sides)
        for (let k = 0; k < 3; k++)
          box(
            0xffc265,
            x + side * 2.12 + pane * 0.207,
            1.71 + k * 0.57,
            -1.824,
            0.34,
            0.495,
            0.081,
            0,
            0,
            0,
            'glow',
          )
      // Slate gable and fascia boards
      box(
        [0x456369, 0x93453a, 0x626e4e][i],
        x + 1.5 * side,
        5.44 + high,
        -0.48,
        3.76,
        0.18,
        5.02,
        0,
        0,
        -side * 0.608,
        'roof',
      )
      box(dark, x + 1.5 * side, 5.36 + high, 2.01, 3.81, 0.205, 0.24, 0, 0, -side * 0.608)
      box(copper, x + 1.5 * side, 5.43 + high, 2.15, 3.88, 0.052, 0.055, 0, 0, -side * 0.608)
      box(dark, x + side * 1.4, 4.82 + high, 1.671, 0.162, 1.53, 0.15, 0, 0, -side * 0.77)
      box(0x844b26, x + side * 2.82, 4.02 + high * 0.5, 1.49, 0.27, 1.24 + high, 0.26)
    }
    for (let n = 0; n < 13; n++)
      box(n % 2 ? 0xa77747 : 0x966339, x, 4.38 + high + 0.15 * n, 1.49, 5.87 - 0.44 * n, 0.149, 0.18)
    box(0x773b21, x, 2.42, -2.24, 5.73, 3.44, 0.26)
    box(0x966339, x, 4.23 + high * 0.5, -0.36, 5.56, 0.82 + high, 3.61)
    box(oak, x, 4.22 + high, 1.68, 5.98, 0.25, 0.26)
    box(dark, x, 5.36 + high, 1.715, 0.166, 2.04, 0.25)
    cyl(copper, x, 6.519 + high, -0.37, 0.185, 5.18, 'z')
    // Clock and two rosette windows
    const center = 5.59 + high
    cyl(iron, x, center, 1.865, 1.215, 0.268, 'z')
    cyl(copper, x, center, 2.03, 1.09, 0.137, 'z')
    cyl(0xffdf8e, x, center, 2.111, 0.895, 0.053, 'z', 'glow')
    if (i === 1) {
      for (let a = 0; a < 12; a++)
        box(
          iron,
          x + Math.sin((a * Math.PI) / 6) * 0.364,
          center + Math.cos((a * Math.PI) / 6) * 0.364,
          2.15,
          0.035,
          0.095,
          0.04,
          0,
          0,
          (-a * Math.PI) / 6,
        )
      box(iron, x + 0.103, center + 0.079, 2.17, 0.064, 0.341, 0.04, 0, 0, -0.94)
      box(iron, x - 0.049, center + 0.12, 2.17, 0.065, 0.263, 0.04, 0, 0, 0.39)
    } else
      for (let n = 0; n < 4; n++) box(dark, x, center, 2.172, 0.9, 0.04, 0.05, 0, 0, (n * Math.PI) / 4)
    // Canopy, scallops and a gilded shop sign
    for (let j = -6; j <= 6; j++) {
      const color = j % 2 ? tint : linen
      for (let a = -1; a <= 1; a++) {
        const fold = x + j * 0.436 + a * 0.145
        box(color, fold, 3.86 - 0.017 * Math.abs(a), 2.2, 0.152, 0.057, 1.89, 0.386, 0, -a * 0.2)
        box(color, fold, 3.38, 3.056 - 0.018 * Math.abs(a), 0.152, 0.3, 0.061, 0, a * 0.22)
      }
      ball(color, x + j * 0.436, 3.235, 3.04, 0.436, 0.207, 0.072)
      box(copper, x + j * 0.436, 3.197, 3.092, 0.39, 0.018, 0.023)
    }
    const y = 4.672 + high * 0.55
    box(oak, x, y, 1.813, 4.46, 0.949, 0.205)
    sign(group, x, y, i)
    // Shelves of bottles and jars behind the shopkeepers
    for (let j = 0; j < 3; j++) {
      const level = 1.57 + 0.65 * j
      box(oak, x, level, -1.56, 2.98, 0.099, 0.51)
      for (let n = -5; n <= 5; n++) {
        const jar = [0x269782, 0x984025, 0xd4a457, 0x254754][(n + j + 5) % 4],
          h = 0.24 + 0.09 * ((n + j + 5) % 3)
        cyl(jar, x + n * 0.246, level + 0.06 + h * 0.5, -1.48, 0.161, h, 'y', 'base')
        cyl(copper, x + n * 0.246, level + 0.09 + h, -1.48, 0.105, 0.079)
      }
    }
    keeper(x, i)
    box(dark, x, 1.24, 1.81, 4.58, 0.83, 0.73)
    for (let n = -10; n <= 10; n++)
      box(n % 3 ? 0x966339 : 0xa77747, x + n * 0.21, 1.24, 2.183, 0.2, 0.82, 0.064)
    box(oak, x, 1.689, 1.81, 4.63, 0.15, 1.04)
    box(copper, x, 1.67, 2.348, 4.57, 0.056, 0.056)
    for (const s of sides) {
      for (let col = 0; col < 3; col++)
        cyl(iron, x + s * (0.72 + 0.625 * col), 1.551, 2.218, 0.048, 0.055, 'z')
      box(dark, x + s * 1.44, 1.219, 2.233, 1.69, 0.072, 0.068, 0, 0, s * 0.346)
      for (let y = 0; y < 3; y++)
        box(copper, x + 2.808 * s, 1.205 + y * 0.893, 2.814, 0.256, 0.052, 0.075)
      box(copper, x + 0.55 * s, 1.299, 2.308, 0.034, 0.757, 0.038)
    }
    box(tint, x, 1.311, 2.255, 1.13, 0.76, 0.079)
    box(copper, x, 1.319, 2.31, 0.359, 0.359, 0.081, 0, 0, 0.785)
    barrel(x + 2.36, 2.38)
    for (const s of sides) {
      const dx = x + s * 1.32
      if (i === 0) {
        for (let j = 0; j < 4; j++)
          box(j % 2 ? 0xb6612e : 0xa77747, dx, 1.846 + j * 0.132, 1.89, 1.05, 0.122, 0.51, 0, 0.06 * j)
        for (const a of sides) box(iron, dx + 0.3 * a, 2.032, 1.89, 0.067, 0.54, 0.59)
      } else if (i === 1) {
        for (let n = -2; n <= 2; n++) {
          cyl(copper, dx + 0.194 * n, 1.922, 1.99, 0.155, 0.32)
          ball(iron, dx + 0.194 * n, 2.118, 1.99, 0.158, 0.243, 0.158)
        }
      } else {
        box(oak, dx, 1.839, 1.913, 1.096, 0.154, 0.64)
        for (let n = -2; n <= 2; n++)
          for (let q = -1; q <= 1; q++)
            ball(
              s < 0 ? 0xcf3622 : 0xe9ab29,
              dx + n * 0.206,
              1.98 + (q === 0 ? 0.124 : 0),
              1.91 + q * 0.193,
              0.221,
            )
      }
    }
  }
  for (const s of sides) {
    const x = s * 1.92
    cyl(iron, x, 6.829, -1.81, 0.48, 2.48)
    for (let j = 0; j < 3; j++) cyl(copper, x, 8 - j * 0.23, -1.81, 0.56, 0.095)
  }
  return finish(group)
}
export function createMarkets(scene) {
  const template = arcade()
  const groups = markets.map((m) => {
    const g = template.clone()
    g.position.set(m.x, m.y, m.z)
    g.rotation.y = m.angle
    scene.add(g)
    return g
  })
  return (p) =>
    groups.forEach((g, i) => {
      g.visible = distance(markets[i], p) < 315
    })
}
