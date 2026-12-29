import { artObject, pathfinder } from './valley-assets.js'
import { mechanic, armLength, legLength } from './mechanic.js'
import { advance, stepTarget, runnerHeight } from './stride.js'
import { aloft, climbing, climbHeight, hatch, roofY, crownZ } from './deck.js'
import { boomFraction, dampBoom } from './boom.js'
import * as T from 'three'
import { group, kit } from './rig.js'
import { V, maps } from './environment.js'
import { scale, deck, hull, guns } from './game.js'
import { clamp, mix } from './land.js'

const brass = 0xae7840,
  gold = 0xd1b57a,
  iron = 0x282d33,
  oak = 0x64432c,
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
  const crafted = import.meta.env?.MODE === 'valley'
  if (crafted) g.add(artObject('Wheelhouse'))
  else {
    const plank = maps.wood.clone()
    plank.repeat.set(1.25, 2.2)
    const grain = maps.oakNormal.clone()
    grain.repeat.copy(plank.repeat)
    const floor = new T.Mesh(
      new T.BoxGeometry(2 * a, 0.13, 2 * b),
      new T.MeshStandardMaterial({ map: plank, normalMap: grain, roughness: 0.77, color: 0xb99478 }),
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
        ball(0x772d1f, x, 1.33, z + side * 0.135, 0.14)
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
    // A raised oak walkway. Set the grip strips and brass screws into the planks.
    box(iron, 0, 0.034, 0, 2.08, 0.068, b * 1.46)
    for (let i = -4; i <= 4; i++) {
      const tone = [0x734a30, 0x614333, 0x6f503b][(i + 4) % 3]
      box(tone, i * 0.217, 0.068, 0, 0.212, 0.026, b * 1.45, 0, 0, 0, 'wood')
      for (const side of [-1, 1]) {
        const z = side * b * 0.634
        box(iron, i * 0.217, 0.081, z, 0.205, 0.004, 0.045, 0, 0, 0, 'alloy')
        cyl(brass, i * 0.217, 0.084, z, 0.022, 0.007)
      }
    }
    for (const side of [-1, 1]) {
      box(brass, 1.008 * side, 0.068, 0, 0.059, 0.024, b * 1.46)
      for (let j = -6; j <= 6; j++) cyl(iron, side * 1.007, 0.081, j * b * 0.108, 0.025, 0.006)
      for (const sign of [-1, 1]) {
        for (let i = -2; i <= 2; i++)
          box(
            iron,
            side * 0.608,
            0.083,
            sign * (b * 0.393 + i * 0.052),
            0.53,
            0.005,
            0.029,
            0,
            0,
            0,
            'rubber',
          )
      }
    }
  }
  // The aft ladder, skylight and roof lid share the same clear opening.
  const ladderFrame = group(g)
  ladderFrame.name = 'Aft ladder'
  {
    const rungs = kit()
    const { box, cyl } = rungs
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
    rungs.finish(ladderFrame)
  }
  const wz = -1.55 * size
  if (!crafted) {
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
    // The aft stores are separated by an open oak bulkhead with a cargo hatch.
    box(oak, 0, 2.82, 0.62 * size, 2 * a, 0.39, 0.19)
    for (const s of [-1, 1]) {
      box(walnut, s * (a - 0.49), 1.22, 0.62 * size, 0.97, 2.46, 0.17)
      box(brass, s * (a - 0.98), 1.22, 0.62 * size, 0.052, 2.46, 0.2)
      box(oak, s * (a - 1.2), 2.48, 0.62 * size, 0.2, 0.87, 0.18, 0, 0, -s * 0.79)
      for (const y of [0.29, 0.41, 2.02, 2.28])
        box(brass, s * (a - 0.49), y, 0.62 * size, 1, 0.048, 0.19)
    }
    box(brass, 0, 2.62, 0.62 * size, a * 2, 0.052, 0.21)
    box(walnut, 0, 0.43, wz - 0.38, 2.66, 0.78, 0.68)
    box(0x34443f, 0, 0.68, wz - 0.29, 2.59, 0.62, 0.58, 0, 0, 0, 'alloy')
    box(walnut, 0, 0.362, wz + 0.012, 2.64, 0.039, 0.055)
    for (const s of [-1, 1]) {
      const x = s * 0.865
      box(iron, x, 0.684, wz + 0.008, 0.739, 0.479, 0.036)
      box(0x74432c, x, 0.684, wz + 0.031, 0.71, 0.445, 0.033, 0, 0, 0, 'wood')
      for (const d of [-1, 1]) {
        box(walnut, x + d * 0.32, 0.685, wz + 0.053, 0.041, 0.45, 0.023)
        box(walnut, x, 0.687 + d * 0.199, wz + 0.053, 0.68, 0.042, 0.022)
        for (const y of [0.518, 0.854]) cyl(brass, x + d * 0.317, y, wz + 0.07, 0.021, 0.021, 'z')
      }
      for (let j = -2; j <= 2; j++)
        box(iron, x, 0.686 + j * 0.052, wz + 0.052, 0.449, 0.021, 0.019, 0.23, 0, 0)
      for (const y of [0.18, 0.398, 0.62, 0.85]) {
        box(0x553d29, s * (a - 0.635), y, -0.73 * size, 0.029, 0.186, 1.14, 0, 0, 0, 'wood')
        box(iron, s * (a - 0.655), y, -0.73 * size, 0.01, 0.025, 0.245)
        cyl(brass, s * (a - 0.675), y, -0.73 * size, 0.051, 0.043, 'x')
      }
    }
    box(iron, 0, 0.666, wz + 0.015, 0.76, 0.486, 0.042)
    for (const s of [-1, 1])
      for (const y of [0.492, 0.88]) cyl(brass, 0.317 * s, y, wz + 0.043, 0.028, 0.015, 'z')
    for (let j = -4; j <= 4; j++) box(0x121a1b, 0, 0.668 + 0.034 * j, wz + 0.039, 0.496, 0.017, 0.012)
    box(oak, 0, 1.02, wz - 0.28, 2.79, 0.125, 0.78)
  }
  const needles = []
  for (const s of [-1, 1]) {
    for (const x of [0.69, 1.035]) {
      if (!crafted) {
        cyl(iron, s * x, 1.226, wz - 0.14, 0.332, 0.22, 'z')
        cyl(brass, s * x, 1.226, wz - 0.012, 0.3, 0.08, 'z')
        cyl(iron, s * x, 1.226, wz + 0.039, 0.268, 0.033, 'z')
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
      }
      gauge(g, s * x, wz, needles.length)
      const needle = group(g, x * s, 1.226, wz + 0.075),
        dial = kit()
      dial.box(0x7b251c, 0, 0.035, 0, 0.012, 0.109, 0.014)
      dial.cyl(iron, 0, 0, 0.011, 0.027, 0.023, 'z')
      dial.finish(needle)
      needles.push(needle)
    }
  }
  if (!crafted) cyl(iron, 0, 1.13, wz, 0.31, 0.46, 'z')
  if (!crafted) k.finish(g)
  const wheel = group(g, 0, 1.13, wz + 0.18)
  if (crafted) wheel.add(artObject('Helm'))
  else {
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
  }
  // Leather gloves sit on the wheel grips in first-person view.
  const hands = group(wheel)
  if (crafted) hands.add(artObject('Gauntlets'))
  else {
    const h = kit()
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
      h.ball(0x354f47, x, -0.104, 0.273, 0.205, 0.201, 0.237)
      h.ball(0x243633, x + 0.029 * s, -0.184, 0.39, 0.219, 0.265, 0.287)
      h.cyl(0x37241b, x, -0.091, 0.233, 0.211, 0.055, 'z')
      h.cyl(brass, x, -0.094, 0.253, 0.217, 0.014, 'z')
      h.cyl(brass, x, -0.083, 0.203, 0.21, 0.012, 'z')
      for (const side of [-1, 1]) h.ball(gold, x + 0.073 * side, -0.021, 0.234, 0.018)
      for (let j = 0; j < 3; j++)
        h.ball(0x3e574e, x + 0.013 * s, -0.117 - 0.022 * j, 0.306 + 0.034 * j, 0.227, 0.217, 0.096)
    }
    h.finish(hands)
  }
  wheel.userData.hands = hands
  wheel.userData.ladder = ladderFrame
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
const inverse = new T.Quaternion(),
  inverseChest = new T.Quaternion()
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
  const m = import.meta.env?.MODE === 'valley' ? pathfinder() : mechanic(id)
  parent.add(m.body)
  m.shadow = new T.Mesh(new T.PlaneGeometry(0.81, 0.64), footShadow)
  m.shadow.rotation.x = -Math.PI / 2
  parent.add(m.shadow)
  return m
}
// Keep the free hand pose in view space so looking down never exposes
// the inside of the pilot's head. Ladder and wheel grips use world-space IK.
function gloves(parent) {
  const arms = group(parent)
  for (const sign of [-1, 1]) {
    const hand = group(arms),
      k = kit()
    k.cyl(0x324c44, 0, -0.145, 0.016, 0.137, 0.245, 'y', 'base')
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
    this.light = new T.PointLight(0xffd6aa, 6, 8, 1.65)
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
    this.side = null
    this.chaseHeight = null
    this.chaseFov = null
    this.pace = 0
    this.roll = 0
    this.walkBob = 0
    for (const model of this.people.values()) {
      model.stride = model.phase = model.lean = model.load = 0
      model.faceAngle = null
      model.seat = null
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
    this.light.intensity = 6 + 3 * (p.hatch || 0)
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
      model.mesh.skeleton.dispose()
      model.body.removeFromParent()
      if (!model.mixer) model.body.traverse((part) => part.geometry?.dispose())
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
      const here = u.id === me.id
      const atGun = u.seat.startsWith('gun')
      const gunSlot = atGun ? Number(u.seat[3]) : -1
      const recoil = atGun ? (p.delays[gunSlot] / guns[p.weapons[gunSlot]].cycle) ** 4 : 0
      const gaze = climbingNow
        ? Math.PI * (1 - clamp((u.climb - 0.81) / 0.19))
        : gunner
          ? (p.bearings[0]?.[0] ?? p.yaw) - p.yaw
          : here && walk
            ? angle
            : u.look
      const reset = model.seat !== u.seat || model.ladder !== climbingNow || model.deck !== u.deck
      if (reset) for (const limb of model.limbs) limb.plant = null
      advance(model, u, sz, gaze, dt, reset)
      model.seat = u.seat
      model.deck = u.deck
      model.ladder = climbingNow
      if (climbingNow || gunner) model.faceAngle = gaze
      const { faceAngle: face, stride, cycle, run } = model
      // A skinned helmet follows the head bone. Collapse it for the local
      // ladder view only so the camera can see through the open hatch.
      model.head.scale.setScalar(here && climbingNow ? 0.0001 : 1)
      const breathe = 0.005 * Math.sin(time * 2.25 + u.id)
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
          : runnerHeight(pilotX, pilotZ, sz)
      const duck = u.duck || 0,
        air = u.jumpY || 0,
        landing = u.land || 0
      const support = Math.sin(cycle) * stride
      const shift = 0.021 * support + 0.032 * model.lean
      const pelvis =
        floor +
        air -
        0.343 * duck -
        0.103 * landing -
        0.025 -
        0.049 * stride +
        breathe -
        0.024 * stride * Math.cos(2 * cycle)
      const bodyX = pilotX + Math.cos(face) * shift,
        bodyZ = pilotZ + Math.sin(face) * shift
      model.body.position.set(bodyX, pelvis, bodyZ)
      model.body.rotation.set(0, -face, 0)
      model.shadow.position.set(pilotX, floor + 0.012, pilotZ)
      model.shadow.visible = model.body.visible && !climbingNow && air < 0.28
      // The Blender Lookout action fades as the player takes control of a pose.
      const idle =
        model.mixer && u.seat === 'walk' && !climbingNow
          ? (1 - stride) * (1 - duck) * clamp(1 - air * 3)
          : 0
      if (model.mixer) model.mixer.setTime(time)
      const glance = idle * model.head.rotation.y
      const nod = idle * model.head.rotation.x
      const settle = idle * model.chest.rotation.z
      const fabric = idle * model.scarf.rotation.y
      const shoulderTurn = -model.twist + 0.115 * support - 0.015 * model.rate
      model.chest.rotation.set(
        -model.load - lurch * 0.55 + recoil * 0.045 - duck * 0.29 - landing * 0.108 + breathe * 0.61,
        shoulderTurn,
        settle - 0.032 * support - model.lean * 0.58,
        'YXZ',
      )
      model.head.rotation.set(
        nod + model.load * 0.62 + duck * 0.19 + recoil * 0.074 - breathe,
        clamp(-Math.sin(gaze - face) * 0.58 - shoulderTurn * 0.44, -0.67, 0.67) +
          glance +
          0.019 * Math.sin(time * 1.74 + u.id),
        model.lean * 0.35,
      )
      model.scarf.rotation.set(
        -0.08 - model.flutter - 0.046 * Math.sin(time * 5) - 0.05 * support,
        fabric - 0.033 * Math.sin(cycle),
        -0.04 + 0.075 * Math.sin(time * 3.3),
      )
      const toChest = inverseChest.copy(model.chest.quaternion).invert()
      for (const limb of model.limbs) {
        const { arm, leg, knee, elbow, sole, s, wrist, fingers } = limb
        for (const [i, finger] of fingers.entries())
          finger.rotation.z =
            -s * (climbingNow || u.seat !== 'walk' ? 0.76 : 0.24 + run * 0.4 + i * 0.045)
        wrist.rotation.set(0.022 * support, -s * 0.17, -s * 0.046)
        if (climbingNow && u.climb < 0.88) {
          const y = climbHeight(u)
          const rung = (offset, sign) => {
            const f = (y + offset - 0.24) / 0.594 + (sign > 0 ? 0.5 : 0)
            const t = clamp(((f % 1) - 0.5) * 2)
            return 0.24 + (Math.floor(f) + t * t * (3 - 2 * t) - (sign > 0 ? 0.5 : 0)) * 0.594
          }
          const hand = V(s * 0.297, rung(1.89, s) - pelvis, -0.37)
            .sub(model.chest.position)
            .applyQuaternion(toChest)
          reach(arm, elbow, hand, V(s * 0.48, -1, 0.12), armLength)
          reach(
            leg,
            knee,
            V(s * 0.165, rung(0.432, -s) - pelvis, -0.305),
            V(s * 0.25, 0, -1),
            legLength,
          )
          sole.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
          continue
        }
        const foot = stepTarget(model, limb, bodyX, bodyZ, face, air, duck)
        const ground =
          onTop || climbingNow
            ? floor
            : runnerHeight(
                bodyX + Math.cos(face) * foot.x - Math.sin(face) * foot.z,
                bodyZ + Math.sin(face) * foot.x + Math.cos(face) * foot.z,
                sz,
                0.063,
              )
        reach(
          leg,
          knee,
          V(foot.x, ground + air + 0.084 - pelvis + foot.lift, foot.z + air * (s === 1 ? -0.25 : 0.34)),
          V(0.12 * s, 0, -1),
          legLength,
        )
        sole.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
        sole.rotateX(-foot.pitch)
        sole.rotateY(-s * 0.084)
        if (u.seat === 'walk') {
          // The elbow folds as the opposite knee rises. Swing is blended in
          // local travel space so sidesteps don't pump both arms straight ahead.
          const swing = Math.cos(cycle) * s * stride
          arm.rotation.set(
            -0.18 - 0.29 * run + (0.45 + 0.24 * run) * swing * model.fwd - 0.16 * duck + 0.23 * air,
            0.09 * s,
            s * (0.11 + 0.04 * stride + 0.18 * air) + swing * model.lat * 0.22,
          )
          elbow.rotation.set(
            0.29 +
              0.39 * stride +
              0.54 * run +
              0.47 * duck +
              0.34 * air +
              0.023 * Math.sin(time * 2.4 + s),
            -0.12 * s,
            0,
          )
        } else {
          const a = wheel.rotation.z
          const grip =
            u.seat === 'helm'
              ? V(s * 0.395 * Math.cos(a), 1.13 + s * 0.395 * Math.sin(a) - pelvis, -0.52)
              : gunner
                ? V(s * 0.29, 1.33 - pelvis + recoil * 0.055, -0.35)
                : V(s * 0.135, 1.33 - pelvis + recoil * 0.035, -0.54 + recoil * 0.08)
          reach(
            arm,
            elbow,
            grip.sub(model.chest.position).applyQuaternion(toChest),
            V(s * 0.42, -1, 0.25),
            armLength,
          )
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
          self.stride * (0.014 + 0.006 * self.run) * Math.cos(self.phase * 4 * Math.PI),
          1 - Math.exp(-dt * 24),
        )
    this.side = mix(this.side ?? shoulder, shoulder, 1 - Math.exp(-dt * 12))
    const floor = ladder ? climbHeight(me) : roof ? roofY - 0.23 : 0
    const level = (me.jumpY || 0) - (me.duck || 0) * 0.4 - (steady ? 0 : (me.land || 0) * 0.08)
    const tilt = clamp(pitch - (third ? 0.19 : walk ? 0 : 0.13), -1.39, 1.39)
    const ray = facing.clone().multiplyScalar(Math.cos(tilt))
    ray.y = Math.sin(tilt)
    let eye = V(x, walk ? 1.68 + level + this.walkBob : 1.695, walk ? z : -1.55 * sz + 1.15)
    if (third) {
      const high = 1.245 + level + this.walkBob * 0.29
      this.chaseHeight = steady ? high : mix(this.chaseHeight ?? high, high, 1 - Math.exp(-dt * 19))
      const pivot = V(x, this.chaseHeight, z)
      const end = pivot.clone().addScaledVector(ray, roof ? -3.31 : -2.56)
      end.addScaledVector(V(Math.cos(angle), 0, Math.sin(angle)), this.side * (roof ? 0.71 : 0.52))
      end.y += 0.053
      const allowed = boomFraction(pivot, end, sz, roof)
      this.boom = dampBoom(this.boom ?? 1, allowed, dt)
      // The feather and pack fill a compressed shoulder view at the aft bulkhead.
      // Keep a return margin to prevent toggling at the edge of the ladder zone.
      const nearWall = import.meta.env?.MODE === 'valley' && !roof
      const minReach = nearWall ? 0.64 : 0.36
      this.close = this.boom < minReach + (this.close ? 0.1 : 0)
      if (!this.close) eye = pivot.lerp(end, this.boom)
      else self.body.visible = self.shadow.visible = false
    }
    if (ladder) {
      eye.z += 0.024
      eye.y -= 0.082
    }
    // Cut away foreground rungs only while they sit between the shoulder
    // lens and the pilot. The approach and actual climb retain the ladder.
    const rungZ = hatch.z * sz + 0.45
    const t = (rungZ - z) / (eye.z - z || 1e-6)
    wheel.userData.ladder.visible = !(
      third &&
      !roof &&
      t > 0 &&
      t < 1.09 &&
      Math.abs(mix(x, eye.x, t)) < 0.66
    )
    eye.y += floor
    const aim = eye.clone().add(ray)
    if ((view === 'eyes' || (third && this.close)) && !ladder) {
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
    const targetFov =
      fov + (third && !this.close ? -9 : 0) + (walk && !ladder && !steady ? self.run * 3.75 : 0)
    this.chaseFov = steady
      ? targetFov
      : mix(this.chaseFov ?? targetFov, targetFov, 1 - Math.exp(-dt * 13))
    camera.fov = this.chaseFov
    camera.position.copy(g.localToWorld(eye))
    camera.lookAt(g.localToWorld(aim))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
