import { aloft, climbing, climbHeight, hatch, roofY, crownZ } from './deck.js'
import { boomFraction, dampBoom } from './boom.js'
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
  const span = hatch.halfX * size,
    front = (hatch.z - hatch.halfZ) * size,
    back = (hatch.z + hatch.halfZ) * size
  for (let i = 0; i < 16; i++) {
    const x = ((i - 7.5) * a) / 8,
      tone = i % 2 ? 0x74432c : 0x653a28
    const board = (lo, hi) =>
      box(tone, x, 3.05, (lo + hi) / 2, a / 8 - 0.009, 0.15, hi - lo, 0, 0, 0, 'wood')
    if (Math.abs(x) < span) {
      board(-b, front)
      board(back, b)
    } else board(-b, b)
  }
  for (const side of [-1, 1]) {
    box(oak, side * (span + 0.055), 3.57, hatch.z * size, 0.11, 1.33, back - front)
    box(walnut, 0, 3.57, hatch.z * size + side * (hatch.halfZ * size + 0.04), span * 2, 1.33, 0.08)
    box(brass, side * span, 2.955, hatch.z * size, 0.074, 0.11, back - front + 0.14)
    box(brass, 0, 2.955, hatch.z * size + side * hatch.halfZ * size, span * 2, 0.11, 0.075)
  }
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
      if (dz <= 0) box(walnut, 0, 2.92, b * dz, a * 2, 0.19, 0.15)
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
    for (const side of [-1, 1]) {
      cyl(brass, x, 1.17, z + side * 0.135, 0.072, 0.28)
      ball(0xad3927, x, 1.33, z + side * 0.135, 0.14)
    }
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
  // The aft ladder, skylight and roof lid share the same clear opening.
  const rungZ = hatch.z * size + 0.45
  for (const side of [-1, 1]) {
    cyl(brass, side * 0.41, 2.13, rungZ, 0.088, 4.25)
    for (let n = 0; n < 5; n++) {
      cyl(iron, side * 0.41, 0.2 + 0.91 * n, rungZ, 0.127, 0.097)
      cyl(gold, side * 0.41, 0.27 + 0.91 * n, rungZ, 0.129, 0.035)
    }
    box(iron, side * 0.534, 1.76, rungZ + 0.07, 0.12, 0.65, 0.13)
    box(0xffce64, side * 0.534, 1.76, rungZ, 0.056, 0.53, 0.055, 0, 0, 0, 'glow')
  }
  for (let n = 0; n < 14; n++) {
    const y = 0.24 + 0.297 * n
    cyl(iron, 0, y, rungZ, 0.083, 0.87, 'x')
    cyl(n % 3 === 0 ? gold : brass, 0, y, rungZ, 0.086, 0.63, 'x')
  }
  for (const side of [-1, 1])
    box(gold, side * 0.115, 2.46, rungZ - 0.095, 0.31, 0.074, 0.046, 0, 0, -side * 0.68)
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

const footShadow = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `varying vec2 q;
  void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 q;
  void main(){gl_FragColor=vec4(.035,.055,.16,.49*(1.-smoothstep(.04,.5,length(q))));}`,
})
const down = V(0, -1, 0)
const axis = V(),
  joint = V(),
  lower = V()
const inverse = new T.Quaternion()
// Solve equal-length limb segments toward a planted boot or a station grip.
// The pole chooses which way the knee or elbow bends.
export function reach(upper, hinge, target, pole, length) {
  axis.copy(target).sub(upper.position)
  const half = Math.min(axis.length() * 0.5, length)
  axis.normalize()
  joint.copy(pole).addScaledVector(axis, -axis.dot(pole)).normalize()
  joint
    .multiplyScalar(Math.sqrt(Math.max(0, length * length - half * half)))
    .addScaledVector(axis, half)
  lower
    .copy(axis)
    .multiplyScalar(2 * half)
    .sub(joint)
  upper.quaternion.setFromUnitVectors(down, joint.normalize())
  hinge.quaternion
    .setFromUnitVectors(down, lower.normalize())
    .premultiply(inverse.copy(upper.quaternion).invert())
}
function pilot(parent, id) {
  const body = group(parent),
    k = kit(),
    coat = [0x077e95, 0xd34d30, 0x45915b, 0x6654b5][(id - 1) % 4],
    skin = 0xbd7750
  k.ball(coat, 0, 1.13, 0, 0.57, 0.79, 0.379)
  k.cyl(coat, 0, 0.945, 0, 0.45, 0.246)
  k.cyl(walnut, 0, 1.01, 0, 0.46, 0.079)
  const head = group(body, 0, 1.455, 0),
    face = kit()
  k.cyl(skin, 0, 1.48, 0, 0.171, 0.25)
  face.ball(skin, 0, 1.626, 0, 0.333, 0.398, 0.35)
  face.ball(0x37251f, 0, 1.684, 0.05, 0.383, 0.39, 0.316)
  face.ball(0x37251f, 0, 1.535, 0.123, 0.212, 0.26, 0.183)
  face.cyl(iron, 0, 1.75, 0, 0.46, 0.05)
  face.cyl(coat, 0, 1.818, 0, 0.394, 0.125)
  face.cyl(brass, 0, 1.79, 0, 0.411, 0.043)
  k.cyl(0xe7462e, 0, 1.432, 0, 0.423, 0.102, 'y', 'base')
  const scarf = group(body, -0.113, 1.435, 0.221),
    cloth = kit()
  cloth.box(0xb3342a, 0, -0.208, 0, 0.122, 0.42, 0.043)
  for (const y of [-0.345, -0.376]) cloth.box(gold, 0, y, 0.025, 0.128, 0.015, 0.008)
  cloth.finish(scarf)
  // Stitched cuffs and hat, double shoulder straps and flask on the pack.
  for (let i = 0; i < 12; i++) {
    const r = (i * Math.PI) / 6
    face.box(0x17425c, 0.196 * Math.cos(r), 1.845, 0.196 * Math.sin(r), 0.014, 0.048, 0.014)
  }
  face.box(walnut, 0, 1.791, 0.205, 0.151, 0.048, 0.02)
  face.box(brass, 0, 1.791, 0.221, 0.055, 0.06, 0.018)
  k.cyl(0x164f61, 0, 0.948, 0, 0.47, 0.045)
  k.cyl(brass, 0, 0.994, 0, 0.465, 0.014)
  k.cyl(0x2c6355, 0.22, 1.122, 0.24, 0.085, 0.226, 'y', 'base')
  k.cyl(brass, 0.22, 1.25, 0.24, 0.055, 0.052)
  k.cyl(brass, 0, 1.174, 0.354, 0.091, 0.018, 'z')
  k.cyl(0x175270, 0, 1.174, 0.365, 0.072, 0.017, 'z', 'base')
  k.box(ivory, 0, 1.174, 0.378, 0.012, 0.065, 0.006, 0, 0, -0.51)
  face.box(gold, 0, 1.793, -0.217, 0.072, 0.072, 0.031, 0, 0, 0.785)
  face.box(iron, 0, 1.747, -0.161, 0.323, 0.033, 0.236, 0.14)
  face.ball(skin, 0, 1.596, -0.179, 0.059, 0.071, 0.067)
  face.box(walnut, 0, 1.549, -0.15, 0.069, 0.012, 0.018)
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
    face.ball(skin, s * 0.161, 1.611, 0, 0.068, 0.107, 0.062)
    face.ball(iron, s * 0.066, 1.644, -0.157, 0.041, 0.054, 0.029)
    face.ball(ivory, s * 0.066 + 0.006, 1.656, -0.172, 0.011)
    face.box(walnut, s * 0.069, 1.688, -0.149, 0.071, 0.018, 0.023, 0, 0, s * 0.07)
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
    for (let i = 0; i < 4; i++) k.box(gold, s * 0.125, 1.216 + i * 0.024, 0.342, 0.014, 0.009, 0.012)
    a.ball(coat, 0, -0.205, 0, 0.197, 0.555, 0.205)
    a.ball(brass, 0, -0.025, 0, 0.238, 0.118, 0.218)
    a.cyl(gold, 0, -0.104, 0, 0.197, 0.035)
    b.cyl(coat, 0, -0.119, 0, 0.159, 0.292, 'y', 'base')
    b.cyl(iron, 0, -0.277, 0, 0.17, 0.044)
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
    const sole = group(knee, 0, -0.418, 0),
      toe = kit()
    toe.box(0x402936, 0, 0.043, -0.05, 0.185, 0.16, 0.295)
    toe.box(iron, 0, -0.023, -0.05, 0.192, 0.047, 0.31)
    toe.box(walnut, 0, 0.015, 0.051, 0.196, 0.041, 0.087)
    toe.box(brass, 0, 0.058, 0.1, 0.172, 0.015, 0.014)
    toe.finish(sole)
    boot.finish(knee)
    limbs.push({ arm, leg, knee, elbow, sole, s })
  }
  face.finish(group(head, 0, -1.455, 0))
  k.finish(body)
  const shadow = new T.Mesh(new T.PlaneGeometry(0.98, 0.72), footShadow)
  shadow.rotation.x = -Math.PI / 2
  parent.add(shadow)
  return { body, head, scarf, shadow, limbs, phase: 0, stride: 0, lean: 0, faceAngle: null }
}
// Keep the free hand pose in view space so looking down never exposes
// the inside of the pilot's head. Ladder and wheel grips use world-space IK.
function gloves(parent) {
  const arms = group(parent)
  for (const sign of [-1, 1]) {
    const hand = group(arms),
      k = kit()
    k.cyl(0x136881, 0, -0.145, 0.016, 0.137, 0.245, 'y', 'base')
    k.cyl(iron, 0, -0.058, 0.012, 0.155, 0.056)
    k.cyl(brass, 0, -0.029, 0.012, 0.157, 0.014)
    k.ball(walnut, 0, 0.045, 0, 0.14, 0.164, 0.119)
    for (let i = 0; i < 4; i++) {
      const x = sign * (i - 1.5) * 0.027
      k.ball(i % 2 ? 0x80452c : 0x703b28, x, 0.096 - i * 0.004, -0.009, 0.04, 0.084, 0.083)
      k.box(brass, x, 0.086 - i * 0.004, 0.028, 0.019, 0.014, 0.012)
    }
    k.ball(0x91502c, -sign * 0.065, 0.043, -0.021, 0.058, 0.099, 0.072)
    k.finish(hand)
  }
  return arms
}
export class Cabin {
  constructor(scene) {
    this.root = group(scene)
    this.hands = gloves(this.root)
    this.rooms = new Map()
    this.people = new Map()
    this.light = new T.PointLight(0xffc48c, 12, 8, 1.65)
    this.light.position.set(0, 2.58, 0)
    this.root.add(this.light)
    const k = kit()
    this.cover = group(this.root)
    k.box(iron, 0, 0, 0, 1.13, 0.09, 1.18)
    for (const s of [-1, 1]) k.box(brass, 0, -0.07, 0.36 * s, 1.12, 0.04, 0.09)
    k.finish(this.cover)
    this.root.visible = false
  }
  reset() {
    this.boom = 1
    this.close = false
    this.side = 0
    this.pace = 0
    this.roll = 0
    this.walkBob = 0
    for (const model of this.people.values()) {
      model.stride = model.phase = model.lean = model.load = 0
      model.faceAngle = null
    }
  }
  show(
    camera,
    p,
    people,
    me,
    view,
    angle,
    pitch,
    time,
    dt,
    shoulder = 1,
    steady = false,
    fov = 70,
    sight = false,
  ) {
    const g = this.root,
      sz = scale(p),
      walk = me.seat === 'walk',
      ladder = climbing(me),
      roof = aloft(me),
      exterior = view === 'outside',
      third = view === 'person' && !ladder
    g.visible = true
    this.hands.visible = false
    this.light.visible = !exterior && !roof
    this.cover.visible = !exterior && !ladder && !roof
    this.cover.scale.set(sz, 1, sz)
    this.cover.rotation.z = -(p.hatch || 0) * Math.PI * 0.52
    this.cover.position.set(
      hatch.halfX * sz * (1 - Math.cos(this.cover.rotation.z)),
      roofY - 0.17 - hatch.halfX * sz * Math.sin(this.cover.rotation.z),
      hatch.z * sz,
    )
    this.light.intensity = 12 + 5 * (p.hatch || 0)
    if (!this.rooms.has(p.size)) {
      const room = group(g)
      this.rooms.set(p.size, { room, wheel: wheelhouse(room, sz) })
    }
    for (const [id, v] of this.rooms) v.room.visible = !exterior && id === p.size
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
    const damping = 1 - Math.exp(-dt * 9)
    this.pace = mix(this.pace ?? p.vel, p.vel, damping)
    this.roll = mix(this.roll ?? 0, -0.021 * p.turn, damping)
    const lurch = clamp((this.pace - p.vel) * 0.012, -0.045, 0.045)
    const fixed = steady || exterior || roof || ladder || p.hatch > 0 || people.some(aloft)
    g.position.set(p.x, deck(p) + 0.23 + (fixed ? 0 : 0.047 * sway * Math.sin(time * 5)), p.z)
    g.rotation.set(fixed ? 0 : lurch, -p.yaw, fixed ? 0 : this.roll, 'YXZ')
    for (const [id, model] of this.people) {
      if (people.some((u) => u.id === id)) continue
      model.shadow.removeFromParent()
      model.shadow.geometry.dispose()
      model.body.removeFromParent()
      model.body.traverse((part) => part.geometry?.dispose())
      this.people.delete(id)
    }
    for (const u of people) {
      if (!this.people.has(u.id)) this.people.set(u.id, pilot(g, u.id))
      const model = this.people.get(u.id)
      const climbingNow = climbing(u),
        onTop = aloft(u),
        gunner = onTop && u.seat === 'gun0'
      model.body.visible = exterior
        ? (u.id !== me.id || !sight) && (onTop || climbingNow)
        : u.id !== me.id || third || climbingNow
      model.head.visible = u.id !== me.id || !climbingNow
      model.scarf.visible = model.head.visible
      // Advance one cycle per measured stride, including crab-walking and reversing.
      const speed = u.walking ? Math.hypot(u.dx || 0, u.dz || 0) * sz : 0
      model.stride = mix(model.stride, clamp(speed / 2.85), 1 - Math.exp(-dt * 16))
      const atGun = u.seat.startsWith('gun')
      const gunSlot = atGun ? Number(u.seat[3]) : -1
      const recoil = atGun ? (p.delays[gunSlot] / guns[p.weapons[gunSlot]].cycle) ** 4 : 0
      const strideLength = 1.42 * Math.max(0.38, model.stride)
      model.phase = (model.phase + (dt * speed) / strideLength) % 1
      const gaze = u.id === me.id ? angle : u.look
      const looking = climbingNow
        ? Math.PI * (1 - clamp((u.climb - 0.81) / 0.19))
        : gunner
          ? (p.bearings[0]?.[0] ?? p.yaw) - p.yaw
          : u.travel && speed > 0.16
            ? Math.atan2(u.dx, -u.dz)
            : gaze
      if (model.faceAngle === null || model.seat !== u.seat) model.faceAngle = looking
      model.seat = u.seat
      const turn = Math.atan2(Math.sin(looking - model.faceAngle), Math.cos(looking - model.faceAngle))
      model.faceAngle = climbingNow ? looking : model.faceAngle + turn * (1 - Math.exp(-dt * 12))
      const face = model.faceAngle
      const vx = (u.dx || 0) * Math.cos(face) + (u.dz || 0) * Math.sin(face)
      const vz = (u.dx || 0) * Math.sin(face) - (u.dz || 0) * Math.cos(face)
      const length = Math.max(0.1, Math.hypot(vx, vz))
      const stride = model.stride,
        cycle = model.phase * 2 * Math.PI
      const breathe = 0.005 * Math.sin(time * 2.75 + u.id)
      // Legacy saves and initial crew spawns shared one helm position for all cabin sizes.
      const pilotX = gunner ? -Math.sin(face) * 1.13 : u.x * sz
      const pilotZ = gunner
        ? crownZ * sz + Math.cos(face) * 1.13
        : u.seat === 'helm'
          ? -1.55 * sz + 0.79
          : u.z * sz
      const floor = climbingNow
        ? climbHeight(u)
        : onTop
          ? roofY - 0.23
          : Math.abs(u.x * sz) < 1.04 && Math.abs(pilotZ) < 1.64 * sz
            ? 0.081
            : 0
      model.lean = mix(model.lean, clamp(vx * sz * 0.052, -0.15, 0.15), 1 - Math.exp(-14 * dt))
      // Brace against braking and lateral acceleration. The head counterbalances the coat.
      model.load = mix(
        model.load ?? 0,
        clamp((u.walking ? vz * sz * 0.045 : 0) + lurch, -0.19, 0.19),
        damping,
      )
      const support = Math.sin(cycle) * stride
      const shift = 0.024 * support + 0.038 * model.lean
      const duck = u.duck || 0,
        air = u.jumpY || 0,
        landing = u.land || 0
      const pelvis =
        floor +
        air -
        duck * 0.38 -
        landing * 0.108 -
        0.026 -
        0.078 * stride +
        breathe +
        0.045 * stride * Math.abs(Math.sin(cycle))
      model.body.position.set(pilotX + Math.cos(face) * shift, pelvis, pilotZ + Math.sin(face) * shift)
      model.shadow.position.set(pilotX, floor + 0.012, pilotZ)
      model.shadow.visible = model.body.visible && !climbingNow
      model.body.rotation.set(
        -model.load * 0.62 + recoil * 0.042 - duck * 0.16 - landing * 0.07,
        -face + 0.055 * stride * Math.sin(cycle),
        -0.028 * stride * Math.sin(cycle) - 0.26 * model.lean,
        'YXZ',
      )
      model.head.rotation.set(
        0.026 * Math.sin(time * 2) + recoil * 0.11 + model.load * 0.42,
        clamp(-turn - Math.sin(gaze - looking) * 0.42, -0.58, 0.58) +
          0.055 * Math.sin(time * 1.24 + u.id),
        model.lean * 0.34,
      )
      model.scarf.rotation.set(
        -0.48 - 0.72 * stride - 0.12 * Math.cos(time * 6) + 0.12 * support - 2 * lurch,
        0.09 * Math.sin(cycle),
        -0.61 - 0.2 * stride,
      )
      for (const { arm, leg, knee, elbow, sole, s } of model.limbs) {
        if (climbingNow && u.climb < 0.88) {
          const y = climbHeight(u)
          // Alternate planted hands and feet every other rung. Move the free
          // hand in a smooth arc while its partner stays fixed to the ladder.
          const rung = (offset, sign) => {
            const f = (y + offset - 0.24) / 0.594 + (sign > 0 ? 0.5 : 0)
            const t = clamp(((f % 1) - 0.5) * 2)
            return 0.24 + (Math.floor(f) + t * t * (3 - 2 * t) - (sign > 0 ? 0.5 : 0)) * 0.594
          }
          reach(arm, elbow, V(s * 0.31, rung(1.88, s) - pelvis, -0.45), V(s * 0.48, -1, 0), 0.345)
          reach(leg, knee, V(s * 0.18, rung(0.43, -s) - pelvis, -0.335), V(s * 0.25, 0, -1), 0.418)
          sole.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
          continue
        }
        const phase = (model.phase + (s === 1 ? 0.5 : 0)) % 1
        const swing = phase < 0.5
        const t = swing ? phase * 2 : (phase - 0.5) * 2
        // Half a cycle in stance translates one half-stride back along the deck.
        const extension = 0.355 * stride * (swing ? 2 * t * t * (3 - 2 * t) - 1 : 1 - 2 * t)
        const lift = swing ? 0.155 * stride * Math.sin(t * Math.PI) ** 2 : 0
        // Counter-rotate the foot through the stance to keep its sole flat.
        reach(
          leg,
          knee,
          V(
            0.121 * s - shift + (extension * vx) / length,
            floor + air + 0.048 - pelvis + lift + air * (s > 0 ? 0.42 : 0.23),
            (-extension * vz) / length,
          ),
          V(0, 0, -1),
          0.418,
        )
        sole.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
        sole.rotateX(0.8 * lift + model.load * 0.62)
        if (u.seat === 'walk') {
          arm.rotation.set(
            (-0.51 * s * stride * Math.sin(cycle) * vz) / length - 0.115,
            0,
            s * (0.105 + 0.09 * stride) + (0.18 * support * vx) / length,
          )
          elbow.rotation.set(0.29 + 0.61 * stride, 0, 0)
        } else {
          const angle = wheel.rotation.z
          const grip =
            u.seat === 'helm'
              ? V(s * 0.395 * Math.cos(angle), 1.13 + s * 0.395 * Math.sin(angle) - pelvis, -0.56)
              : gunner
                ? V(s * 0.29, 1.33 - pelvis + recoil * 0.055, -0.39)
                : V(s * 0.135, 1.33 - pelvis + recoil * 0.035, -0.597 + recoil * 0.08)
          reach(arm, elbow, grip, V(s * 0.42, -1, 0.25), 0.345)
        }
      }
    }
    if (exterior) return
    g.updateMatrixWorld()
    const x = me.x * sz,
      z = me.z * sz
    const facing = V(Math.sin(angle), 0, -Math.cos(angle))
    const self = this.people.get(me.id)
    this.walkBob = steady
      ? 0
      : mix(
          this.walkBob ?? 0,
          self.stride * 0.024 * Math.cos(self.phase * 4 * Math.PI),
          1 - Math.exp(-dt * 24),
        )
    this.side = mix(this.side || 0, shoulder, 1 - Math.exp(-dt * 11))
    const floor = ladder ? climbHeight(me) : roof ? roofY - 0.23 : 0
    const level = (me.jumpY || 0) - (me.duck || 0) * 0.4 - (steady ? 0 : (me.land || 0) * 0.08)
    const tilt = clamp(pitch - (walk ? 0 : 0.13), -1.39, 1.39)
    const ray = facing.clone().multiplyScalar(Math.cos(tilt))
    ray.y = Math.sin(tilt)
    let eye = V(x, walk ? 1.68 + level + this.walkBob : 1.695, walk ? z : -1.55 * sz + 1.15)
    if (third) {
      const pivot = V(x, 1.49 + level + this.walkBob * 0.5, z)
      const end = pivot.clone().addScaledVector(ray, roof ? -3.1 : -2.35)
      end.addScaledVector(V(Math.cos(angle), 0, Math.sin(angle)), this.side * 0.42)
      end.y += 0.26
      const allowed = boomFraction(pivot, end, sz, roof)
      this.boom = dampBoom(this.boom ?? 1, allowed, dt)
      if (this.boom < (this.close ? 0.46 : 0.36)) this.close = true
      else this.close = false
      if (!this.close) eye = pivot.lerp(end, this.boom)
      else self.body.visible = self.shadow.visible = false
    }
    if (ladder) {
      eye.z += 0.024
      eye.y -= 0.082
    }
    eye.y += floor
    const aim = eye.clone().add(ray)
    if (view === 'eyes' && !ladder) {
      const arms = this.hands
      arms.visible = true
      arms.position.copy(eye)
      arms.rotation.set(tilt, -angle, 0, 'YXZ')
      arms.children.forEach((hand, i) => {
        const side = i ? 1 : -1
        const swing = Math.cos(self.phase * 2 * Math.PI) * side * self.stride
        const reach = clamp(self.stride * 0.58 + (me.jumpY || 0))
        const depth = 0.39 + swing * 0.053
        const v = Math.tan((fov * Math.PI) / 360)
        hand.position.set(side * 0.235, -depth * v - 0.088 + reach * 0.08 + swing * 0.044, -depth)
        hand.rotation.set(-0.72 + swing * 0.28, side * 0.24, side * 0.47, 'YXZ')
      })
    }
    camera.fov = third && !this.close ? fov - 10 : fov
    camera.position.copy(g.localToWorld(eye))
    camera.lookAt(g.localToWorld(aim))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
