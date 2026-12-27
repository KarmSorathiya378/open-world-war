import * as T from 'three'
import { group, kit } from './rig.js'
import { V, maps } from './environment.js'
import { scale, deck, hull, guns } from './game.js'
import { clamp, mix } from './land.js'

const brass = 0xf39c36,
  gold = 0xffdb5e,
  iron = 0x232346,
  oak = 0x773b21,
  walnut = 0x412317,
  ivory = 0xffe3a8
function hoop(parent, x, y, z, r, width, color) {
  const mesh = new T.Mesh(
    new T.TorusGeometry(r, width, 8, 48),
    new T.MeshStandardMaterial({ color, metalness: 0.36, roughness: 0.35 }),
  )
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
const dials = new Map()
function gauge(panel, x, z, index) {
  if (!dials.has(index)) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 384
    const c = canvas.getContext('2d')
    c.translate(192, 192)
    const lacquer = c.createRadialGradient(-37, -58, 6, 0, 0, 193)
    lacquer.addColorStop(0, '#fffae7')
    lacquer.addColorStop(0.67, '#ffdda0')
    lacquer.addColorStop(1, '#c78c47')
    c.fillStyle = lacquer
    c.fillRect(-192, -192, 384, 384)
    c.strokeStyle = '#372b20'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 178, 0, 2 * Math.PI)
    c.stroke()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let n = 0; n <= 40; n++) {
      const a = -2.25 + n * 0.1125
      const warning = index === 1 ? n >= 34 : n <= 6
      c.fillStyle = warning ? '#b22c0c' : '#231b13'
      c.save()
      c.rotate(a)
      c.fillRect(n % 5 === 0 ? -4 : -2, -164, n % 5 === 0 ? 8 : 4, n % 5 === 0 ? 31 : 13)
      c.restore()
      if (n % 10 === 0) {
        c.font = 'bold 28px Georgia'
        c.fillText(String(n * (index === 1 ? 0.5 : 2.5)), Math.sin(a) * 110, -Math.cos(a) * 110)
      }
    }
    c.fillStyle = '#362514'
    c.font = 'bold 38px Georgia'
    c.fillText(['LIFT', 'M/S', 'HULL', 'AMMO'][index], 0, 91)
    c.fillStyle = '#99552c'
    c.font = 'bold 20px Georgia'
    c.fillText('◆', 0, 134)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    dials.set(
      index,
      new T.Mesh(new T.CircleGeometry(0.122, 48), new T.MeshBasicMaterial({ map, toneMapped: false })),
    )
  }
  const dial = dials.get(index).clone()
  dial.position.set(x, 1.226, z + 0.062)
  panel.add(dial)
  hoop(panel, x, 1.226, z + 0.056, 0.127, 0.008, brass)
}

function wheelhouse(g, size) {
  const k = kit(),
    { box, cyl, ball } = k,
    a = 2.18 * size,
    b = 2.31 * size
  const plank = maps.wood.clone()
  plank.repeat.set(2, 4)
  const grain = maps.oakNormal.clone()
  grain.repeat.copy(plank.repeat)
  const floor = new T.Mesh(
    new T.BoxGeometry(2 * a, 0.13, 2 * b),
    new T.MeshStandardMaterial({ map: plank, normalMap: grain, roughness: 0.65, color: 0xe8bc92 }),
  )
  floor.position.y = -0.065
  floor.receiveShadow = true
  g.add(floor)
  box(walnut, 0, 3.12, 0, a * 2, 0.1, b * 2)
  for (let n = 0; n < 13; n++)
    box(n % 2 ? 0x74432c : 0x653a28, 0, 3.04, ((n - 6) * b) / 6, 2 * a, 0.12, b / 6 - 0.018)
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      box(walnut, a * s, 1.54, b * f, 0.18, 3.1, 0.19)
      box(oak, (a - 0.37) * s, 2.64, b * f, 0.14, 1.12, 0.22, 0, 0, -0.79 * s)
      for (const y of [0.22, 2.72]) box(brass, a * s, y, b * f, 0.21, 0.08, 0.24)
    }
    // Side walls with working windows and exposed frames
    for (const h of [0.44, 2.81]) {
      box(oak, s * a, h, 0, 0.11, h < 1 ? 0.88 : 0.64, b * 2)
      box(oak, 0, h, s * b, a * 2, h < 1 ? 0.88 : 0.64, 0.11)
    }
    for (const h of [0.12, 0.83, 2.46, 2.94]) {
      box(walnut, s * a, h, 0, 0.19, 0.14, b * 2)
      box(walnut, 0, h, s * b, a * 2, 0.14, 0.19)
      box(brass, 0, h + 0.065, s * b, a * 2, 0.02, 0.22)
      box(brass, s * a, h + 0.065, 0, 0.22, 0.02, b * 2)
    }
    for (const dx of [-0.75, -0.38, 0.38, 0.75]) box(walnut, a * dx, 1.64, b * s, 0.085, 1.64, 0.14)
    for (const dz of [-0.7, 0, 0.7]) {
      box(walnut, a * s, 1.55, b * dz, 0.16, 3, 0.15)
      box(walnut, 0, 2.92, b * dz, a * 2, 0.19, 0.15)
    }
    // Hang lamps from the ceiling.
    for (const f of [-1, 1]) {
      const x = s * (a - 0.55),
        z = f * (b - 0.43)
      cyl(iron, x, 2.69, z, 0.04, 0.76)
      cyl(0xffca69, x, 2.29, z, 0.19, 0.33, 'y', 'glow')
      for (const h of [2.08, 2.48]) cyl(brass, x, h, z, 0.32, 0.08)
      for (const dx of [-0.103, 0.103]) cyl(iron, x + dx, 2.3, z, 0.017, 0.42)
    }
    // Port and starboard gunner consoles
    const x = (a - 0.31) * s,
      z = -0.73 * size
    box(iron, x, 0.48, z, 0.62, 0.96, 1.34)
    box(brass, x, 0.98, z, 0.68, 0.06, 1.38)
    box(iron, x, 1.03, z, 0.6, 0.09, 1.29)
    cyl(brass, x, 1.17, z, 0.072, 0.28)
    ball(0xad3927, x, 1.33, z, 0.14)
    for (let j = 0; j < 4; j++)
      cyl(j === 0 ? 0x86efb1 : gold, x, 1.1, z - 0.52 + 0.08 * j, 0.049, 0.05, 'y', 'glow')
    for (let j = 0; j < 5; j++) cyl(iron, x + s * 0.22, 1.34, z + 0.23 + 0.064 * j, 0.053, 0.6)
    // Bulkhead in front of the storage end of the cabin.
    box(walnut, 1.19 * s * size, 2.58, 0.6 * size, 0.16, 1.16, 0.15)
    box(brass, 1.19 * s * size, 2.01, 0.6 * size, 0.18, 0.065, 0.18)
    box(walnut, s * (a - 0.51), 1.49, b - 0.08, 1.12, 2.1, 0.17)
    for (const y of [0.45, 1.06, 1.67, 2.28]) box(oak, s * (a - 0.52), y, b - 0.42, 1.23, 0.078, 0.78)
  }
  box(iron, 0, 0.031, 0, 2.16, 0.04, b * 1.48)
  box(brass, 0, 0.056, 0, 2.08, 0.018, b * 1.46)
  box(0x98293c, 0, 0.069, 0, 1.98, 0.015, b * 1.41)
  for (let i = -2; i <= 2; i++) box(0xffbf54, 0, 0.085, i * 0.54, 0.32, 0.014, 0.32, 0, 0.785)
  // Aft gun station and storage
  box(iron, 0, 0.55, b - 0.32, 1.2, 1.06, 0.64)
  box(brass, 0, 1.08, b - 0.32, 1.25, 0.06, 0.71)
  cyl(brass, 0, 1.23, b - 0.31, 0.08, 0.34)
  ball(0xff5534, 0, 1.4, b - 0.3, 0.15)
  for (const s of [-1, 1]) {
    const x = s * (a - 0.45),
      z = 1.39 * size
    cyl(s > 0 ? oak : iron, x, 0.56, z, 0.84, 1.12)
    for (const h of [0.12, 0.36, 0.9, 1.09]) cyl(brass, x, h, z, 0.89, 0.05)
    cyl(walnut, x, 1.12, z, 0.81, 0.06)
  }
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 0.2,
      z = (Math.floor(i / 3) - 1) * 0.2
    ball(i % 3 ? 0xbb3821 : 0x97b141, a - 0.45 + x, 1.22, 1.39 * size + z, 0.195, 0.17, 0.18)
    cyl(brass, -a + 0.45 + x, 1.34, 1.39 * size + z, 0.139, 0.39)
    ball(iron, -a + 0.45 + x, 1.55, 1.39 * size + z, 0.133, 0.18, 0.133)
  }
  for (let i = 0; i < 15; i++) {
    const x = a - 0.13 - (i % 5) * 0.21,
      y = 0.67 + 0.61 * Math.floor(i / 5)
    cyl(i % 2 ? 0x2c6351 : 0x985232, x, y, b - 0.41, 0.16, 0.34)
    cyl(gold, x, y + 0.195, b - 0.41, 0.084, 0.09)
    cyl(ivory, x, y + 0.014, b - 0.41, 0.165, 0.09)
    ball(iron, -x, y - 0.03, b - 0.41, 0.19)
  }
  // Riveted dashboard and gauges
  const wz = -1.55 * size
  // The aft stores are separated by an open oak bulkhead with a cargo hatch.
  box(oak, 0, 2.82, 0.62 * size, 2 * a, 0.39, 0.19)
  for (const s of [-1, 1]) {
    box(walnut, s * (a - 0.49), 1.22, 0.62 * size, 0.97, 2.46, 0.17)
    box(brass, s * (a - 0.98), 1.22, 0.62 * size, 0.052, 2.46, 0.2)
    box(oak, s * (a - 1.2), 2.48, 0.62 * size, 0.2, 0.87, 0.18, 0, 0, -s * 0.79)
    for (const y of [0.29, 0.41, 2.02, 2.28]) box(brass, s * (a - 0.49), y, 0.62 * size, 1, 0.048, 0.19)
  }
  box(brass, 0, 2.62, 0.62 * size, a * 2, 0.052, 0.21)
  box(walnut, 0, 0.43, wz - 0.38, 2.66, 0.78, 0.68)
  box(0x086583, 0, 0.68, wz - 0.29, 2.59, 0.62, 0.58)
  box(oak, 0, 1.02, wz - 0.28, 2.79, 0.125, 0.78)
  const needles = []
  for (const s of [-1, 1]) {
    for (const x of [0.69, 1.035]) {
      cyl(iron, s * x, 1.226, wz - 0.14, 0.332, 0.22, 'z')
      cyl(brass, s * x, 1.226, wz - 0.012, 0.3, 0.08, 'z')
      cyl(iron, s * x, 1.226, wz + 0.039, 0.268, 0.033, 'z')
      gauge(g, s * x, wz, needles.length)
      for (let i = 0; i < 12; i++) {
        cyl(
          gold,
          s * x + 0.142 * Math.sin(i * 0.524),
          1.226 + 0.142 * Math.cos(i * 0.524),
          wz + 0.03,
          0.008,
          0.008,
          'z',
        )
      }
      const needle = group(g, x * s, 1.226, wz + 0.075),
        dial = kit()
      dial.box(0x7b251c, 0, 0.035, 0, 0.012, 0.109, 0.014)
      dial.cyl(iron, 0, 0, 0.011, 0.027, 0.023, 'z')
      dial.finish(needle)
      needles.push(needle)
    }
  }
  cyl(iron, 0, 1.13, wz, 0.31, 0.46, 'z')
  k.finish(g)
  const wheel = group(g, 0, 1.13, wz + 0.18)
  hoop(wheel, 0, 0, 0, 0.408, 0.043, oak)
  hoop(wheel, 0, 0, 0.031, 0.407, 0.013, brass)
  const parts = kit()
  for (let i = 0; i < 8; i++) {
    const r = (i * Math.PI) / 4
    parts.box(0x844b26, 0.29 * Math.sin(r), 0.29 * Math.cos(r), 0, 0.043, 0.54, 0.051, 0, 0, -r)
    for (const radius of [0.164, 0.318, 0.481, 0.514]) {
      parts.box(brass, radius * Math.sin(r), radius * Math.cos(r), 0, 0.051, 0.014, 0.059, 0, 0, -r)
    }
    parts.ball(gold, 0.388 * Math.sin(r), 0.388 * Math.cos(r), 0.022, 0.062)
    parts.ball(oak, 0.555 * Math.sin(r), 0.555 * Math.cos(r), 0, 0.073)
  }
  parts.cyl(brass, 0, 0, 0, 0.232, 0.14, 'z')
  parts.cyl(walnut, 0, 0, 0.083, 0.17, 0.06, 'z')
  parts.cyl(gold, 0, 0, 0.127, 0.093, 0.05, 'z')
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    parts.box(
      brass,
      0.053 * Math.sin(a),
      0.053 * Math.cos(a),
      0.12,
      0.014,
      i % 2 ? 0.032 : 0.057,
      0.011,
      0,
      0,
      -a,
    )
    parts.cyl(iron, 0.101 * Math.sin(a), 0.101 * Math.cos(a), 0.073, 0.014, 0.012, 'z')
  }
  parts.cyl(iron, 0, 0, 0.154, 0.048, 0.009, 'z')
  parts.box(brass, 0, 0, 0.161, 0.022, 0.022, 0.008, 0, 0, 0.785)
  parts.finish(wheel)
  // Leather gloves sit on the wheel grips in first-person view.
  const hands = group(wheel),
    h = kit()
  for (const s of [-1, 1]) {
    const x = s * 0.415
    h.ball(0x482c1c, x, 0.022, 0.046, 0.148, 0.189, 0.15)
    for (let i = 0; i < 4; i++)
      h.ball(0x72432b, x + 0.025 * s, 0.099 - 0.037 * i, -0.009, 0.111, 0.043, 0.105)
    h.ball(0x784932, x - 0.054 * s, 0.058, 0.089, 0.063, 0.129, 0.062)
    h.cyl(0x452817, x, -0.055, 0.121, 0.132, 0.16, 'z', 'base')
    h.cyl(brass, x, -0.055, 0.196, 0.155, 0.028, 'z')
    for (let j = 0; j < 4; j++) {
      h.ball(0x563121, x + 0.049 * s, 0.073 - j * 0.032, 0.041, 0.086, 0.043, 0.101)
      h.ball(0x92664b, x + 0.071 * s, 0.073 - j * 0.032, 0.068, 0.039, 0.013, 0.061)
    }
    // Build the sleeve with a bent elbow and raised leather seams.
    h.ball(0x117687, x, -0.104, 0.273, 0.205, 0.201, 0.237)
    h.ball(0x115478, x + 0.029 * s, -0.184, 0.39, 0.219, 0.265, 0.287)
    h.cyl(0x37241b, x, -0.091, 0.233, 0.211, 0.055, 'z')
    h.cyl(brass, x, -0.094, 0.253, 0.217, 0.014, 'z')
    h.cyl(brass, x, -0.083, 0.203, 0.21, 0.012, 'z')
    for (const side of [-1, 1]) h.ball(gold, x + 0.073 * side, -0.021, 0.234, 0.018)
    for (let j = 0; j < 3; j++)
      h.ball(0x178891, x + 0.013 * s, -0.117 - 0.022 * j, 0.306 + 0.034 * j, 0.227, 0.217, 0.096)
  }
  h.finish(hands)
  wheel.userData.hands = hands
  wheel.userData.needles = needles
  return wheel
}

function pilot(parent, id) {
  const body = group(parent),
    k = kit(),
    coat = [0x077e95, 0xd34d30, 0x45915b, 0x6654b5][(id - 1) % 4],
    skin = 0xbd7750
  k.ball(coat, 0, 1.13, 0, 0.57, 0.79, 0.379)
  k.cyl(coat, 0, 0.945, 0, 0.45, 0.246)
  k.cyl(walnut, 0, 1.01, 0, 0.46, 0.079)
  k.cyl(skin, 0, 1.48, 0, 0.171, 0.25)
  k.ball(skin, 0, 1.626, 0, 0.333, 0.398, 0.35)
  k.ball(0x37251f, 0, 1.684, 0.05, 0.383, 0.39, 0.316)
  k.ball(0x37251f, 0, 1.535, 0.123, 0.212, 0.26, 0.183)
  k.cyl(iron, 0, 1.75, 0, 0.46, 0.05)
  k.cyl(coat, 0, 1.818, 0, 0.394, 0.125)
  k.cyl(brass, 0, 1.79, 0, 0.411, 0.043)
  k.cyl(0xe7462e, 0, 1.432, 0, 0.423, 0.102, 'y', 'base')
  k.box(0xde4024, -0.173, 1.305, 0.211, 0.102, 0.356, 0.047, 0.13, 0, -0.51)
  k.box(gold, 0, 1.793, -0.217, 0.072, 0.072, 0.031, 0, 0, 0.785)
  k.box(iron, 0, 1.747, -0.161, 0.323, 0.033, 0.236, 0.14)
  k.ball(skin, 0, 1.596, -0.179, 0.059, 0.071, 0.067)
  k.box(walnut, 0, 1.549, -0.15, 0.069, 0.012, 0.018)
  for (let n = 0; n < 3; n++) k.ball(gold, 0, 1.133 + n * 0.087, -0.194, 0.031)
  k.box(oak, 0, 1.201, 0.188, 0.362, 0.41, 0.127)
  k.box(brass, 0, 1.232, 0.268, 0.281, 0.047, 0.035)
  // Leather field pack, folded bedroll and the lodge's compass clasp.
  k.box(0x553023, 0, 1.18, 0.252, 0.358, 0.35, 0.114)
  k.box(0xb86131, 0, 1.24, 0.312, 0.366, 0.147, 0.04)
  k.cyl(0x193c57, 0, 1.383, 0.245, 0.12, 0.45, 'x', 'base')
  k.box(gold, 0, 1.178, 0.337, 0.068, 0.068, 0.024, 0, 0, 0.785)
  const limbs = []
  for (const s of [-1, 1]) {
    k.ball(skin, s * 0.161, 1.611, 0, 0.068, 0.107, 0.062)
    k.ball(iron, s * 0.066, 1.644, -0.157, 0.041, 0.054, 0.029)
    k.ball(ivory, s * 0.066 + 0.006, 1.656, -0.172, 0.011)
    k.box(walnut, s * 0.069, 1.688, -0.149, 0.071, 0.018, 0.023, 0, 0, s * 0.07)
    k.box(gold, s * 0.133, 1.264, -0.155, 0.034, 0.308, 0.03, 0, 0, -s * 0.41)
    k.box(0x603720, 0.16 * s, 1.23, 0.13, 0.063, 0.45, 0.084, 0, 0, -0.21 * s)
    k.cyl(brass, 0.128 * s, 1.383, 0.246, 0.128, 0.039, 'x')
    k.box(walnut, 0.134 * s, 1.18, 0.33, 0.03, 0.29, 0.02)
    k.box(0x653e29, 0.239 * s, 0.97, 0.022, 0.091, 0.146, 0.172)
    k.box(brass, 0.288 * s, 0.985, 0.022, 0.016, 0.04, 0.05)
    const arm = group(body, 0.271 * s, 1.357, 0),
      leg = group(body, 0.121 * s, 0.893, 0),
      elbow = group(arm, 0, -0.345, 0),
      knee = group(leg, 0, -0.418, 0),
      a = kit(),
      b = kit(),
      boot = kit(),
      l = kit()
    a.ball(coat, 0, -0.205, 0, 0.197, 0.555, 0.205)
    a.ball(brass, 0, -0.025, 0, 0.238, 0.118, 0.218)
    a.cyl(gold, 0, -0.104, 0, 0.197, 0.035)
    b.cyl(coat, 0, -0.119, 0, 0.159, 0.292, 'y', 'base')
    b.cyl(brass, 0, -0.237, 0, 0.17, 0.041)
    b.ball(walnut, 0, -0.345, -0.02, 0.151, 0.2, 0.178)
    b.ball(0x70422f, -0.057 * s, -0.333, -0.07, 0.082, 0.095, 0.096)
    b.finish(elbow)
    a.finish(arm)
    l.cyl(0x38394c, 0, -0.206, 0, 0.211, 0.482, 'y', 'base')
    l.ball(0x33364c, 0, -0.407, 0, 0.207, 0.194, 0.21)
    l.finish(leg)
    boot.cyl(walnut, 0, -0.212, 0, 0.191, 0.365, 'y', 'base')
    boot.cyl(iron, 0, -0.105, 0, 0.206, 0.078)
    boot.box(brass, s * 0.09, -0.11, 0, 0.022, 0.04, 0.05)
    boot.box(0x402936, 0, -0.375, -0.05, 0.185, 0.16, 0.295)
    boot.box(iron, 0, -0.441, -0.05, 0.192, 0.047, 0.31)
    boot.finish(knee)
    limbs.push({ arm, leg, knee, elbow, s })
  }
  k.finish(body)
  return { body, limbs, phase: 0, stride: 0 }
}
export class Cabin {
  constructor(scene) {
    this.root = group(scene)
    this.rooms = new Map()
    this.people = new Map()
    this.light = new T.PointLight(0xffc48c, 12, 8, 1.65)
    this.light.position.set(0, 2.58, 0)
    this.root.add(this.light)
    this.root.visible = false
  }
  show(camera, p, people, me, view, angle, pitch, time, dt) {
    const g = this.root,
      sz = scale(p),
      walk = me.seat === 'walk',
      third = view === 'person'
    g.visible = true
    if (!this.rooms.has(p.size)) {
      const room = group(g)
      this.rooms.set(p.size, { room, wheel: wheelhouse(room, sz) })
    }
    for (const [id, v] of this.rooms) v.room.visible = id === p.size
    const wheel = this.rooms.get(p.size).wheel
    wheel.userData.hands.visible = !walk
    // From left to right the gauges read road speed, leg extension, hull and selected magazine.
    const readings = [
      p.lift,
      Math.abs(p.vel) / 20,
      p.hp / hull(p),
      p.ammo[p.slot] / guns[p.weapons[p.slot]].clip,
    ]
    wheel.userData.needles.forEach((needle, i) => (needle.rotation.z = 2.25 - 4.5 * clamp(readings[i])))
    wheel.rotation.z = mix(wheel.rotation.z, -p.turn * 0.64, 1 - Math.exp(-dt * 7))
    const sway = Math.min(1, Math.abs(p.vel) * 0.25)
    g.position.set(p.x, deck(p) + 0.23 + 0.047 * sway * Math.sin(time * 5), p.z)
    g.rotation.set(0, -p.yaw, -0.018 * p.turn, 'YXZ')
    for (const [id, model] of this.people) {
      if (people.some((u) => u.id === id)) continue
      model.body.removeFromParent()
      model.body.traverse((part) => part.geometry?.dispose())
      this.people.delete(id)
    }
    for (const u of people) {
      if (!this.people.has(u.id)) this.people.set(u.id, pilot(g, u.id))
      const model = this.people.get(u.id)
      model.body.visible = u.id !== me.id || third
      // Advance one cycle per measured stride, including crab-walking and reversing.
      const speed = u.walking ? Math.hypot(u.dx || 0, u.dz || 0) * sz : 0
      model.stride = mix(model.stride, clamp(speed / 2.85), 1 - Math.exp(-dt * 16))
      model.phase += dt * speed * 3.42
      const face = u.id === me.id ? angle : u.look
      const vx = (u.dx || 0) * Math.cos(face) + (u.dz || 0) * Math.sin(face)
      const vz = (u.dx || 0) * Math.sin(face) - (u.dz || 0) * Math.cos(face)
      const length = Math.max(0.1, Math.hypot(vx, vz))
      const breathe = 0.009 * Math.sin(time * 2.75 + u.id)
      model.body.position.set(
        u.x * sz,
        0.072 + breathe + 0.042 * model.stride * Math.abs(Math.sin(model.phase)),
        u.z * sz,
      )
      model.body.rotation.set(
        -0.048 * model.stride,
        -face,
        -0.032 * model.stride * Math.sin(model.phase),
        'YXZ',
      )
      for (const { arm, leg, s, knee, elbow } of model.limbs) {
        const stride = Math.sin(model.phase) * s * model.stride
        const lift = Math.max(0, Math.cos(model.phase) * s) * model.stride
        leg.rotation.x = (0.52 * stride * vz) / length + 0.26 * lift
        leg.rotation.z = (0.39 * stride * vx) / length
        knee.rotation.x = -0.075 - 0.72 * lift
        elbow.rotation.x = u.seat === 'walk' ? 0.26 + 0.47 * model.stride : 0.31
        arm.rotation.z = s * (0.09 + 0.05 * model.stride)
        arm.rotation.x =
          u.seat === 'walk'
            ? -0.45 * stride - 0.11 + 2 * breathe
            : u.seat === 'helm'
              ? 1.21 + s * wheel.rotation.z * 0.24
              : 0.98
      }
    }
    g.updateMatrixWorld()
    const x = me.x * sz,
      z = me.z * sz
    const facing = V(Math.sin(angle), 0, -Math.cos(angle))
    let eye, aim
    if (third) {
      const back = facing.clone().multiplyScalar(-1)
      const d = Math.min(
        2.29,
        (2.13 * sz - Math.sign(back.x) * x) / Math.max(0.001, Math.abs(back.x)),
        (2.21 * sz - Math.sign(back.z) * z) / Math.max(0.001, Math.abs(back.z)),
      )
      if (this.lastPilot !== me.id || !this.boom) this.boom = d
      this.boom = Math.min(d, mix(this.boom, d, 1 - Math.exp(-dt * 9)))
      this.lastPilot = me.id
      eye = V(x, 2.37, z).addScaledVector(back, this.boom)
      aim = V(x, 1.08 + pitch, z).addScaledVector(facing, 0.93)
      if (this.boom < 1.03) this.people.get(me.id).body.visible = false
    } else {
      eye = V(x, walk ? 1.72 : 1.695, walk ? z : -1.55 * sz + 1.15)
      aim = eye.clone().add(facing)
      aim.y += Math.tan(clamp(pitch - (walk ? 0 : 0.144), -0.95, 0.85))
    }
    camera.fov = third ? 71 : 79
    camera.position.copy(g.localToWorld(eye))
    camera.lookAt(g.localToWorld(aim))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
