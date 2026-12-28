import { clamp, mix, wrap, ease } from './land.js'

const tau = 2 * Math.PI
// The cabin runner spans 2.08 m and scales lengthwise with the house.
// The body anticipates the lip. Each boot samples a narrower footprint.
export function runnerHeight(x, z, size, radius = 0.19) {
  const edge = Math.min(1.04 - Math.abs(x), 2.31 * 0.73 * size - Math.abs(z))
  return 0.081 * ease(-radius, radius, edge)
}

// Meters in deck space. Keep the locomotion cycle independent of frame rate,
// network sample frequency and the world-space movement of the walker.
export function advance(m, u, size, gaze, dt, reset = false) {
  const dx = (u.dx || 0) * size,
    dz = (u.dz || 0) * size
  const speed = Math.hypot(dx, dz)
  const air = (u.jumpY || 0) > 0
  const walking = u.walking && speed > 0.075
  const free = u.travel
  const desired = free ? (walking ? Math.atan2(dx, -dz) : (m.faceAngle ?? gaze)) : gaze
  if (reset || m.faceAngle == null) {
    m.faceAngle = gaze
    m.stride = m.phase = m.lean = m.load = m.run = m.twist = 0
    m.lastX = m.lastZ = null
    m.rate = 0
    m.scarfSpeed = m.flutter = 0
    m.fwd = 1
    m.lat = 0
  }
  const turn = wrap(desired - m.faceAngle)
  const amount = clamp(turn * (1 - Math.exp(-15 * dt)), -dt * 12, dt * 12)
  m.faceAngle = wrap(m.faceAngle + amount)
  if (dt > 0) m.rate = mix(m.rate, amount / dt, 1 - Math.exp(-11 * dt))
  const c = Math.cos(m.faceAngle),
    s = Math.sin(m.faceAngle)
  if (walking) {
    m.fwd = (dx * s - dz * c) / speed
    m.lat = (dx * c + dz * s) / speed
  }
  const distance = m.lastX === null ? 0 : Math.hypot(u.x - m.lastX, u.z - m.lastZ) * size
  m.lastX = u.x
  m.lastZ = u.z
  const pivot = clamp(Math.abs(m.rate) * 0.097)
  const run = ease(2.1, 3.82, speed)
  m.run = mix(m.run, run, 1 - Math.exp(-10 * dt))
  m.stride = mix(m.stride, walking ? clamp(speed / 1.67) : 0, 1 - Math.exp(-dt * (walking ? 13 : 16)))
  m.lean = mix(
    m.lean,
    clamp(m.lat * speed * 0.056 + m.rate * 0.018, -0.19, 0.19),
    1 - Math.exp(-12 * dt),
  )
  m.load = mix(m.load, walking ? m.fwd * speed * 0.055 : 0, 1 - Math.exp(-dt * 11))
  m.twist = mix(
    m.twist,
    free ? 0.3 * clamp(wrap(gaze - m.faceAngle), -0.98, 0.98) : 0,
    1 - Math.exp(-dt * 12),
  )
  const length = 1.19 + 0.69 * m.run - 0.34 * (u.duck || 0)
  if (!air && distance < 0.85)
    m.phase = (m.phase + (walking ? distance / length : Math.abs(amount) * 0.24)) % 1
  m.cycle = m.phase * tau
  m.pivot = pivot
  m.stepLength = length
  m.speed = speed
  // The loose end of the scarf lags braking and changes of direction.
  const acceleration =
    -32 * (m.flutter - 0.25 * m.run - 0.15 * m.stride - 0.035 * m.rate) - 8 * m.scarfSpeed
  m.scarfSpeed += acceleration * dt
  m.flutter += m.scarfSpeed * dt
}

// Pin the supporting foot in the moving deck's own coordinate frame.
// The other boot clears the ground and steps past the supporting boot.
export function stepTarget(m, limb, x, z, face, air, duck) {
  const { s } = limb
  const phase = (m.phase + (s > 0 ? 0.5 : 0)) % 1
  const support = 0.59 - 0.19 * m.run
  const swing = phase >= support
  const t = swing ? (phase - support) / (1 - support) : phase / support
  const range = m.stepLength * support * 0.5 * m.stride
  const travel = range * (swing ? ease(0, 1, t) * 2 - 1 : 1 - 2 * t)
  const lift = swing ? Math.sin(Math.PI * t) ** 2 : 0
  const rest = s * (0.105 + 0.028 * duck + 0.024 * (1 - m.stride))
  let tx = rest + travel * m.lat,
    tz = -travel * m.fwd
  const c = Math.cos(face),
    sn = Math.sin(face)
  if (!swing && m.speed > 0.18 && !air && Math.abs(m.rate) < 3.3) {
    if (!limb.plant) limb.plant = { x: x + c * tx - sn * tz, z: z + sn * tx + c * tz }
    const px = limb.plant.x - x,
      pz = limb.plant.z - z
    // A reversal releases a foot instead of overextending the knee.
    const rx = px * c + pz * sn,
      rz = -px * sn + pz * c
    if (Math.hypot(rx - tx, rz - tz) < 0.14) {
      tx = rx
      tz = rz
    } else limb.plant = null
  } else limb.plant = null
  const up = lift * ((0.095 + 0.111 * m.run) * m.stride + 0.072 * m.pivot) + air * (s > 0 ? 0.42 : 0.2)
  const pitch = lift * (0.23 + 0.48 * m.run) * m.stride + air * 0.44
  return { x: tx, z: tz, lift: up, pitch }
}
