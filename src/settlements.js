import * as T from 'three'
import { villages, plots } from './routes.js'
import { kit } from './rig.js'
import { pennant } from './pennant.js'
import { height } from './land.js'

const oak = 0x773c27,
  iron = 0x384674,
  gold = 0xf39c36,
  beam = 0x452337,
  glow = 0xffda86
const styles = {
  alpine: { roof: 0x215584, wall: 0x985932, trim: 0xc43e27, spire: 0x416774 },
  grove: { roof: 0xcb3719, wall: 0xf2ca89, trim: 0x537345, spire: 0x52675c },
  marsh: { roof: 0x00968d, wall: 0x98c2b2, trim: 0xd1563b, spire: 0x913732 },
  mesa: { roof: 0xbe4318, wall: 0xeeb173, trim: 0x237272, spire: 0xa74a26 },
}
const sides = [-1, 1]

// Local +Z faces the road. Narrow strips along the edges and across each pane
// catch the low sun and keep lit windows legible from the other side of the street.
function windowFrame({ box }, x, y, z, w, h, trim) {
  box(beam, x, y, z, w + 0.28, h + 0.26, 0.14)
  box(glow, x, y, z + 0.08, w, h, 0.08, 0, 0, 0, 'glow')
  box(oak, x, y, z + 0.14, w + 0.1, 0.074, 0.08)
  box(oak, x, y, z + 0.14, 0.067, h + 0.1, 0.08)
  box(oak, x, y - h * 0.5 - 0.15, z + 0.11, w + 0.53, 0.14, 0.43)
  for (const s of sides)
    box(trim, x + s * (w * 0.5 + 0.31), y, z + 0.12, 0.34, h + 0.21, 0.089, 0, 0, 0, 'wood')
}

function lodge(biome, variant) {
  const group = new T.Group()
  const parts = kit(),
    { box, cyl, ball, finish } = parts
  const { wall, roof, trim } = styles[biome]
  const salt = biome === 'marsh',
    snow = biome === 'alpine',
    clay = biome === 'mesa'
  const base = salt ? 1.27 : 0.23
  const eave = base + (variant ? 4.16 : 3.5)
  const width = variant ? 7.2 : 6.5
  const front = 3.36
  if (salt) {
    for (const s of sides)
      for (const z of [-3, 0, 3, 4.4]) cyl(oak, s * 3, base * 0.4, z, 0.38, base * 1.6, 'y', 'wood')
  } else box(0x69584e, 0, -0.4, 0, width + 0.15, 1.24, 6.94)
  box(oak, 0, base, 0, width + 0.42, 0.26, 7.06)
  box(
    variant ? wall : new T.Color(wall).multiplyScalar(0.78).getHex(),
    0,
    (base + eave) / 2,
    0,
    width,
    eave - base,
    front * 2,
    0,
    0,
    0,
    salt || snow ? 'wood' : 'base',
  )
  if (clay) {
    box(roof, 0, eave, 0, width + 0.38, 0.31, 7.16)
    box(wall, 0, eave + 0.19, 0, width + 0.1, 0.36, 6.86)
    box(0xcd7949, -0.83, eave + 1.04, -0.91, 4.4, 1.86, 4.03)
    box(roof, -0.83, eave + 2, -0.91, 4.68, 0.26, 4.34)
    for (const x of [-2.04, 0.37]) windowFrame(parts, x, eave + 1.11, 1.14, 0.72, 0.79, trim)
    for (let x = -3; x <= 3; x++) cyl(beam, x, eave - 0.28, 0, 0.21, 7.87, 'z', 'wood')
    for (let i = 0; i < 6; i++)
      box(0xbd7643, 2.7, eave + 0.4 + i * 0.3, 1.85 - i * 0.61, 1.19, 0.33, 0.63)
  } else {
    const slope = snow ? 0.68 : salt ? 0.31 : 0.5
    const half = width * 0.5 + 0.64,
      rise = Math.tan(slope) * half
    for (const s of sides) {
      box(
        roof,
        s * half * 0.5,
        eave + rise * 0.5,
        0,
        half / Math.cos(slope) + 0.14,
        0.28,
        8.12,
        0,
        0,
        -s * slope,
        'roof',
      )
      // Slipped, overlapping courses with a gold lip on the eaves.
      if (!snow) {
        for (let j = 0; j < 6; j++) {
          const t = (j + 0.5) / 6
          const tile = new T.Color(roof).multiplyScalar(1.21 - 0.36 * t)
          box(
            tile,
            s * (half * t + Math.sin(slope) * 0.19),
            eave + (1 - t) * rise + 0.16,
            0,
            half / (6 * Math.cos(slope)) + 0.081,
            0.125,
            8.09,
            0,
            0,
            -s * (slope - 0.068),
            'roof',
          )
        }
      }
      box(gold, s * (half + 0.08), eave, 0, 0.12, 0.13, 8.23)
      if (snow)
        box(
          0xe2ecff,
          s * half * 0.5,
          eave + rise * 0.5 + 0.21,
          0,
          half / Math.cos(slope) + 0.14,
          0.21,
          8.07,
          0,
          0,
          -s * slope,
        )
      for (let j = 0; j < 11; j++) {
        box(
          oak,
          0,
          eave + ((j + 0.5) * rise) / 11,
          s * front,
          ((11 - j) * width) / 11,
          rise / 11 + 0.01,
          0.16,
        )
      }
      for (const a of sides)
        box(
          beam,
          s * half * 0.5,
          eave + rise * 0.5,
          a * 4.05,
          half / Math.cos(slope) + 0.23,
          0.27,
          0.17,
          0,
          0,
          -s * slope,
        )
      if (!salt) windowFrame(parts, 0, eave + rise * 0.32, s * front + 0.09, 0.9, 0.78, trim)
      if (snow)
        for (let j = 0; j < 12; j++)
          cyl(
            0xcde4ff,
            s * half,
            eave - 0.07,
            Math.sin(j * 32.4) * 3.98,
            0.055,
            0.27 + 0.22 * Math.cos(j * 91),
          )
    }
    box(beam, 0, eave + rise, 0, 0.44, 0.36, 8.32)
    box(0x754337, 1.9, eave + 1.45, -1.63, 0.72, 3.88, 0.75)
    box(beam, 1.9, eave + 3.41, -1.63, 0.92, 0.29, 0.94)
  }
  box(beam, 0, base + 1.41, front + 0.02, 1.56, 2.82, 0.19)
  box(trim, 0, base + 1.33, front + 0.14, 1.27, 2.58, 0.16, 0, 0, 0, 'wood')
  ball(gold, 0.42, base + 1.36, front + 0.29, 0.17)
  for (const s of sides) {
    box(beam, 0.39 * s, base + 2.22, front + 0.247, 0.51, 0.078, 0.072, 0, 0, s * 0.25)
    box(gold, 0.39 * s, base + 0.51, front + 0.247, 0.45, 0.072, 0.072, 0, 0, -s * 0.25)
  }
  box(beam, 0, base + 1.97, front + 0.282, 0.61, 0.61, 0.096, 0, 0, 0.785)
  box(glow, 0, base + 1.97, front + 0.36, 0.42, 0.42, 0.07, 0, 0, 0.785, 'glow')
  box(oak, 0, base, front + 0.67, width + 0.13, 0.26, 1.62)
  const steps = salt ? 6 : 2
  for (let i = 0; i < steps; i++)
    box(oak, 0, base - 0.14 - i * 0.21, front + 1.65 + i * 0.33, 2.12, 0.24, 0.37)
  for (const s of sides) {
    windowFrame(parts, s * 2.1, base + 1.91, front + 0.03, 1.03, 1.37, trim)
    for (const a of sides)
      box(beam, s * (width / 2 - 0.06), (eave + base) / 2, a * front, 0.21, eave - base + 0.1, 0.24)
    for (const z of [-1.62, 1.62]) {
      box(beam, s * (width / 2), base + 1.8, z, 0.17, 1.58, 1.32)
      box(glow, s * (width / 2 + 0.095), base + 1.8, z, 0.08, 1.34, 1.09, 0, 0, 0, 'glow')
      box(beam, s * (width / 2 + 0.14), base + 1.8, z, 0.09, 1.38, 0.085)
      const x = s * (width / 2 + 0.16)
      box(beam, x, base + 1.99, z, 0.12, 0.092, 1.26)
      box(oak, x, base + 1.02, z, 0.5, 0.14, 1.7)
      for (const a of sides) box(trim, x, base + 1.8, z + a * 0.81, 0.11, 1.5, 0.32, 0, 0, 0, 'wood')
      if (biome === 'grove') {
        box(oak, x, base + 0.79, z, 0.46, 0.34, 1.61)
        for (let i = -3; i <= 3; i++) ball(i % 2 ? 0xff8121 : 0xb8b326, x, base + 1, z + i * 0.21, 0.31)
      }
    }
    const x = s * (width / 2 + 0.06)
    box(oak, x, eave - 0.24, 0, 0.16, 0.2, 7)
    if (!clay) {
      box(oak, x, (base + eave) * 0.5, 0, 0.18, eave - base, 0.18)
      for (const a of sides) box(beam, x, eave - 0.77, a * 2.87, 0.2, 1.36, 0.15, a * 0.61)
    } else {
      for (let i = -3; i <= 3; i++) cyl(beam, x, eave - 0.29, i, 0.22, 0.75, 'x', 'wood')
      box(trim, x, base + 0.36, 0, 0.15, 0.18, 6.72)
    }
    if (snow)
      for (let j = 0; j < 2; j++)
        for (let k = -2; k <= 2 - j; k++) {
          cyl(oak, x + s * (k + 0.31 * j) * 0.32, base + 0.28 + j * 0.32, 0, 0.32, 2.4, 'z', 'wood')
        }
    box(oak, s * 2.86, base + 1.48, front + 1.2, 0.2, 3.14, 0.19)
    if (!clay) {
      for (const h of [0.42, 1.05]) box(oak, s * 2.13, base + h, front + 1.2, 1.92, 0.105, 0.13)
      for (let k = 0; k < 7; k++)
        box(oak, s * (1.24 + k * 0.26), base + 0.56, front + 1.2, 0.072, 0.96, 0.08)
    }
  }
  for (let j = 0; j < 10; j++)
    box(
      j % 2 ? trim : 0xffda99,
      (j - 4.5) * 0.72,
      base + 3.12,
      front + 0.93,
      0.71,
      0.12,
      2.12,
      0.22,
      0,
      0,
      'wood',
    )
  cyl(gold, 1.07, base + 2.64, front + 0.45, 0.31, 0.44, 'y', 'glow')
  return finish(group)
}

// Landmark silhouettes break the roofline. Each template is shared by a pair of villages.
function landmark(biome) {
  const group = new T.Group()
  const parts = kit(),
    { box, cyl, ball, finish } = parts
  const { spire, trim, wall } = styles[biome]
  const beacon = biome === 'marsh'
  const clay = biome === 'mesa'
  if (beacon) {
    for (let i = 0; i < 6; i++) {
      const d = 7.86 - 0.58 * i
      cyl(i % 2 ? 0xffedd1 : 0xaf3926, 0, 0.7 + i * 2, 0, d, 2.04, 'y', 'base')
      cyl(beam, 0, 1.68 + i * 2, 0, d + 0.06, 0.13, 'y', 'wood')
    }
    cyl(iron, 0, 11.78, 0, 6.04, 0.44)
    cyl(0xffdd91, 0, 13.32, 0, 3.69, 2.72, 'y', 'glow')
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        x = Math.sin(a),
        z = Math.cos(a)
      cyl(iron, x * 1.94, 13.31, z * 1.94, 0.12, 2.76)
      cyl(iron, x * 2.9, 12.58, z * 2.9, 0.1, 1.22)
      box(iron, x * 2.9, 13.1, z * 2.9, 1.22, 0.12, 0.13, 0, a)
    }
    for (let i = 0; i < 8; i++) cyl(spire, 0, 14.8 + 0.25 * i, 0, 5.5 - 0.59 * i, 0.26, 'y', 'roof')
  } else {
    box(wall, 0, 3.37, 0, 7.2, 7.36, 7.2)
    box(spire, 0, 7.06, 0, 7.72, 0.47, 7.72)
    box(clay ? 0xc67242 : 0xefd4a1, 0, 9.16, 0, 5.1, 4.12, 5.1)
    box(beam, 0, 11.2, 0, 5.69, 0.31, 5.69)
    for (const s of sides) {
      windowFrame(parts, s * 2.16, 4.8, 3.64, 1.21, 2.16, trim)
      for (const a of sides) {
        box(oak, s * 3.43, 3.52, a * 3.43, 0.38, 7.22, 0.38)
        box(oak, s * 2.38, 11.21, a * 2.38, 0.38, 7.27, 0.38)
        box(glow, s * 3.62, 4.86, a * 1.56, 0.1, 2.21, 1.07, 0, 0, 0, 'glow')
      }
      box(oak, s * 3.61, 3.31, 0, 0.22, 0.31, 7.26)
      box(oak, s * 3.63, 5.06, 0, 0.21, 3.43, 0.21)
      for (const a of sides) {
        box(beam, s * 3.69, 4.84, a * 1.56, 0.09, 2.31, 0.1)
        box(beam, s * 3.69, 5.15, a * 1.56, 0.1, 0.12, 1.26)
        box(spire, s * 2.61, 9.16, a * 0.7, 0.13, 2.58, 0.79)
        box(gold, s * 2.69, 9.16, a * 0.7, 0.13, 0.68, 0.68, 0.785)
      }
      // Glazed clock faces on both sides of the street tower.
      cyl(beam, 0, 9.16, s * 2.62, 3.53, 0.28, 'z', 'wood')
      cyl(glow, 0, 9.16, s * 2.81, 3.1, 0.14, 'z', 'glow')
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        box(iron, 1.33 * Math.sin(a), 9.16 + 1.33 * Math.cos(a), s * 2.92, 0.105, 0.24, 0.07, 0, 0, -a)
      }
    }
    cyl(gold, 0, 13.02, 0, 0.21, 2.8)
    ball(gold, 0, 12.93, 0, 2.12, 1.99, 2.12)
    cyl(gold, 0, 12.19, 0, 2.52, 0.29)
    cyl(beam, 0, 14.73, 0, 7.98, 0.48, 'y', 'wood')
    for (let j = 0; j < 9; j++) {
      const d = 6.33 - 0.65 * j
      box(spire, 0, 15 + j * 0.36, 0, d, 0.39, d, 0, 0, 0, 'roof')
    }
    for (const name of ['minute', 'hour']) {
      const hand = kit()
      const h = name === 'minute' ? 1.18 : 0.81
      for (const s of sides) hand.box(iron, 0, 9.16 + h * 0.5, s * 2.99, 0.13, h, 0.09)
      const pivot = hand.finish(new T.Group())
      for (const part of pivot.children) part.geometry.translate(0, -9.16, 0)
      pivot.position.y = 9.16
      pivot.name = name
      group.add(pivot)
    }
  }
  box(beam, 0, 1.61, 3.69, 2.43, 3.32, 0.29)
  for (const s of sides) box(trim, s * 0.53, 1.52, 3.88, 0.98, 2.97, 0.14, 0, 0, 0, 'wood')
  const tip = beacon ? 16.7 : 18.23
  cyl(gold, 0, tip + 0.9, 0, 0.12, 2.18)
  pennant(group, trim, 0, tip + 1.43, 0, 2.66)
  return finish(group)
}

function wayside(name, trim) {
  const parts = kit(),
    { box, cyl, ball, finish } = parts
  // Name board, lanterns, barrels and a loaded handcart.
  for (const s of sides) {
    box(oak, s * 2.68, 1.6, 0, 0.24, 3.47, 0.24)
    cyl(gold, s * 2.68, 3.33, 0, 0.45, 0.24)
    cyl(glow, s * 2.68, 3.77, 0, 0.44, 0.66, 'y', 'glow')
    cyl(iron, s * 2.68, 4.14, 0, 0.63, 0.16)
  }
  box(beam, 0, 2.35, 0, 5.51, 1.43, 0.28)
  for (const y of [1.74, 2.95]) box(gold, 0, y, 0.18, 5.19, 0.086, 0.055)
  for (let i = 0; i < 3; i++) {
    const x = 1.2 + i * 0.96
    cyl(0x946442, x, 0.57, 0.35, 0.93, 1.21, 'y', 'wood')
    for (const y of [0.17, 0.94, 1.17]) cyl(iron, x, y, 0.35, 0.96, 0.08)
  }
  box(oak, -1.58, 0.77, 0.91, 2.61, 0.19, 1.36)
  for (const s of sides) {
    box(trim, -1.58, 1.19, 0.91 + s * 0.7, 2.68, 0.66, 0.14)
    cyl(beam, -1.58, 0.64, 0.91 + s * 0.88, 1.17, 0.21, 'z', 'wood')
    cyl(gold, -1.58, 0.64, 0.91 + s * 1.01, 0.26, 0.14, 'z')
  }
  for (let j = 0; j < 19; j++)
    ball(
      j % 3 ? 0xdf6522 : 0xb3bb43,
      -2.62 + (j % 7) * 0.33,
      1.46 + Math.sin(j) * 0.12,
      0.53 + Math.floor(j / 7) * 0.36,
      0.47,
    )
  const group = finish(new T.Group())
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffdf95'
  ctx.font = 'bold 86px Georgia,serif'
  ctx.textAlign = 'center'
  ctx.fillText(name.toUpperCase(), 384, 111, 715)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  for (const s of sides) {
    const sign = new T.Mesh(
      new T.PlaneGeometry(5.08, 1.1),
      new T.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }),
    )
    sign.rotation.y = s > 0 ? 0 : Math.PI
    sign.position.set(0, 2.35, s * 0.17)
    group.add(sign)
  }
  return group
}

// The local +Z axis follows the jetty out from the bank. Moor a sailboat
// at the far end and let it pitch and roll independently of the fixed pilings.
function landing(scene, v) {
  const shore = new T.Group()
  shore.position.set(v.x, 0, v.z)
  shore.rotation.y = v.angle ? 0 : Math.PI / 2
  scene.add(shore)
  const { box, cyl, finish } = kit()
  for (let i = 0; i < 45; i++)
    box(i % 4 ? 0x966339 : 0x71503c, 0, 0.91, 38 + i * 0.41, 3.24, 0.16, 0.394, 0, 0, 0, 'wood')
  for (const s of sides) {
    box(beam, s * 1.12, 0.69, 47, 0.25, 0.36, 18.51)
    for (let j = 0; j < 7; j++) {
      const z = 38 + j * 3
      cyl(oak, s * 1.56, -0.68, z, 0.34, 5.23, 'y', 'wood')
      for (const h of [1.42, 1.56]) cyl(0xd9b478, s * 1.56, h, z, 0.39, 0.091)
    }
    for (let j = 0; j < 3; j++) box(0x966339, s * 0.94, 1.35, 43 + j, 0.74, 0.77, 0.8, 0, 0, 0, 'wood')
  }
  finish(shore)
  const ship = kit()
  for (let i = 0; i < 17; i++) {
    const z = (i - 8) * 0.51
    const w = 1.49 - 0.064 * z * z
    ship.box(0x653725, 0, 0.08, z, w * 2, 0.72, 0.53, 0, 0, 0, 'wood')
    for (const s of sides) ship.box(0x247575, s * w, 0.62 + z * z * 0.016, z, 0.124, 0.61, 0.55)
  }
  for (const z of [-2.7, -1.6, 1.6, 2.7]) ship.box(oak, 0, 0.69, z, 2.11, 0.125, 0.4)
  ship.cyl(oak, 0, 4.45, 0, 0.19, 8.21, 'y', 'wood')
  ship.cyl(beam, 0, 1.51, -0.2, 0.13, 7.1, 'z', 'wood')
  const boat = ship.finish(new T.Group())
  const canvas = new T.PlaneGeometry(1, 1, 10, 12)
  const pos = canvas.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5,
      h = pos.getY(i) + 0.5
    pos.setXYZ(
      i,
      0.12 + 0.89 * Math.sin(Math.PI * u) * (1 - h),
      1.71 + h * 6.48,
      (u - 0.46) * 5.94 * (1 - h * 0.91),
    )
  }
  canvas.computeVertexNormals()
  const sail = new T.Mesh(
    canvas,
    new T.MeshStandardMaterial({ color: 0xf4deae, side: T.DoubleSide, roughness: 0.96 }),
  )
  sail.castShadow = true
  boat.add(sail)
  pennant(boat, 0xce4e2a, 0, 8.36, 0, 1.32)
  boat.position.set(3.63, 0, 52)
  shore.add(boat)
  return (p, t) => {
    shore.visible = Math.hypot(p.x - v.x, p.z - v.z) < 390
    if (!shore.visible) return
    boat.position.y = 0.086 * Math.sin(1.35 * t + v.id)
    boat.rotation.z = 0.049 * Math.sin(t * 0.87)
    boat.rotation.x = 0.026 * Math.cos(t * 1.27)
  }
}

export function settlements(scene, shade) {
  const templates = new Map()
  const towns = villages.map((v) => {
    const root = new T.Group()
    root.name = v.name
    root.position.set(v.x, v.y, v.z)
    const clock = []
    for (const p of plots(v)) {
      const variant = (v.id + p.index) % 2
      const key = v.biome + p.kind + (p.kind === 'tower' ? 0 : variant)
      if (!templates.has(key))
        templates.set(key, p.kind === 'tower' ? landmark(v.biome) : lodge(v.biome, variant))
      const building = templates.get(key).clone()
      building.position.set(p.x - v.x, height(p.x, p.z) - v.y, p.z - v.z)
      building.rotation.y = p.angle
      root.add(building)
      shade(p.x, p.z, 8.8, 0.75)
      for (const hand of ['hour', 'minute']) {
        const node = building.getObjectByName(hand)
        if (node) clock.push(node)
      }
    }
    const board = wayside(v.name, styles[v.biome].trim)
    board.rotation.y = v.angle
    board.position.set(8.8, 0.09, 26).applyAxisAngle(new T.Vector3(0, 1, 0), v.angle)
    root.add(board)
    scene.add(root)
    return { root, clock, landingUpdate: v.biome === 'marsh' ? landing(scene, v) : null }
  })
  return (p, hour, time) => {
    for (const { root, clock, landingUpdate } of towns) {
      landingUpdate?.(p, time)
      root.visible = Math.hypot(p.x - root.position.x, p.z - root.position.z) < 545
      if (root.visible)
        for (const hand of clock)
          hand.rotation.z = -Math.PI * hour * (hand.name === 'minute' ? 2 : 1 / 6)
    }
  }
}
