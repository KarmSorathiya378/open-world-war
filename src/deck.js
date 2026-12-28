import { clamp, mix, wrap } from './land.js'

// Plan coordinates follow the lodge's X/Z scale. Heights are metres from the keel deck.
export const roofY = 4.45
export const hatch = { x: 0, z: 1.41, halfX: 0.56, halfZ: 0.58, landing: 0.49 }
export const crownZ = -1.7
export const climbing = (u) => Number.isFinite(u.climb)
export const aloft = (u) => u.deck === 'roof'
export const ring = (p) => p.weapons[0] === 1
export const gunStand = { x: 0, z: -0.85 }
export const ladderReach = (u) =>
  aloft(u)
    ? Math.abs(u.x) < 0.7 && u.z >= 0.04 && u.z <= 0.65
    : Math.abs(u.x) < 0.78 && u.z >= 0.72 && u.z <= 1.54
export function settle(u, roof) {
  Object.assign(u, {
    deck: roof ? 'roof' : 'cabin',
    x: 0,
    z: roof ? hatch.landing : 1.07,
    dx: 0,
    dz: 0,
    walking: false,
    jumpY: 0,
    vy: 0,
    duck: 0,
    land: 0,
    look: 0,
  })
  delete u.climb
  delete u.wait
}

export function attach(w, u) {
  if (u.seat !== 'walk' || u.jumpY > 0 || !ladderReach(u) || w.crew.some(climbing)) return false
  Object.assign(u, {
    climb: aloft(u) ? 1 : 0,
    wait: 0,
    x: 0,
    z: aloft(u) ? hatch.landing : hatch.z,
    dx: 0,
    dz: 0,
    walking: false,
    duck: 0,
    look: Math.PI,
  })
  return true
}
export function climbHeight(u) {
  return (roofY - 0.23) * clamp(u.climb / 0.88)
}
export function climbTick(p, u, input, dt) {
  const dir = clamp(input.go || 0, -1, 1)
  u.wait = dir ? 0 : u.wait + dt
  // The lid has to clear the opening before the head reaches the coaming.
  if (p.hatch < 0.98) return
  u.climb = clamp(u.climb + (dir * dt) / 2.1)
  u.z = mix(hatch.z, hatch.landing, clamp((u.climb - 0.88) / 0.12))
  if ((dir > 0 && u.climb === 1) || (dir < 0 && u.climb === 0) || u.wait > 10) settle(u, u.climb >= 0.5)
}

// Collide the expanded footprint of the pilot separately on each axis. Substeps
// prevent crossing a rail or thin partition during stalls.
function horizon(u, sz, roof) {
  if (roof) {
    u.x = clamp(u.x, -1.36, 1.36)
    u.z = clamp(u.z, -2.23, 2.23)

    return
  }
  u.x = clamp(u.x, -1.5, 1.5)
  u.z = clamp(u.z, -1.48, 1.54)
  if (Math.abs(u.x) < 1.55 / sz) u.z = Math.max(u.z, -1.55 + 0.54 / sz)
  if (Math.abs(u.z - 0.62) < 0.28 / sz) u.x = clamp(u.x, -2.18 + 1.23 / sz, 2.18 - 1.23 / sz)
}
function obstacle(x, z, sz, roof) {
  if (roof)
    return (
      (Math.abs(x) < 0.7 && z > 0.65) ||
      Math.hypot(x + 1.39, z - 0.57) < 0.64 ||
      Math.hypot(x, z - crownZ) < 0.78
    )
  return (
    (Math.abs(x) > 2.18 - 1.23 / sz && Math.abs(z - 0.62) < 0.28 / sz) ||
    (Math.abs(x) > 2.18 - 1.12 / sz && Math.abs(z - 1.39) < 0.57 / sz)
  )
}
export function walkTick(u, input, sz, dt) {
  const { go = 0, turn = 0 } = input
  if (Number.isFinite(input.look)) u.look = wrap(input.look)
  const roof = aloft(u)
  const grounded = !(u.jumpY > 0)
  if (input.jump && !u.jumpHeld && grounded && !input.duck) u.vy = 3.25
  u.jumpHeld = !!input.jump
  u.duck = mix(u.duck || 0, input.duck && grounded ? 1 : 0, 1 - Math.exp(-16 * dt))
  u.land = (u.land || 0) * Math.exp(-14 * dt)
  const sprint = input.fast && !input.duck && !input.strafe && !input.crab
  const speed =
    (input.duck ? 1.42 : input.crab ? 1.35 : input.strafe ? 1.92 : sprint ? 3.85 : 2.85) /
    sz /
    Math.max(1, Math.hypot(go, turn))
  const c = Math.cos(u.look),
    s = Math.sin(u.look)
  const targetX = speed * (turn * c + go * s),
    targetZ = speed * (turn * s - go * c)
  const reverse = (u.dx || 0) * targetX + (u.dz || 0) * targetZ < 0
  const response = 1 - Math.exp(-dt * (grounded ? (go || turn ? (reverse ? 14 : 18) : 22) : 4.2))
  u.dx = mix(u.dx || 0, targetX, response)
  u.dz = mix(u.dz || 0, targetZ, response)
  const n = Math.max(1, Math.ceil(dt * 120))
  for (let i = 0; i < n; i++) {
    const h = dt / n
    const nx = u.x + u.dx * h,
      nz = u.z + u.dz * h
    if (!obstacle(nx, u.z, sz, roof)) u.x = nx
    if (!obstacle(u.x, nz, sz, roof)) u.z = nz
    horizon(u, sz, roof)
    if (u.x !== nx) u.dx = 0
    if (u.z !== nz) u.dz = 0
    const vy = u.vy || 0
    u.jumpY = Math.max(0, (u.jumpY || 0) + vy * h - 4.905 * h * h)
    if (!u.jumpY && vy < -1) u.land = 1
    u.vy = u.jumpY > 0 ? vy - 9.81 * h : 0
  }
  u.walking = Math.hypot(u.dx, u.dz) * sz > 0.05
  u.travel = !!input.third && !input.strafe
}

// Physical ring stops and obstacles, shared by the local sight and authority.
export function obstructionAt(p, yaw, pitch, sz) {
  if (pitch < (-12 * Math.PI) / 180 || pitch > (65 * Math.PI) / 180) return 'Elevation limit'
  const a = wrap(yaw - p.yaw),
    dx = Math.sin(a),
    dz = -Math.cos(a)
  function hits(x, z, r, y) {
    const t = x * dx + (z - crownZ) * dz
    return (
      t > 0 &&
      Math.abs(x * dz - (z - crownZ) * dx) < r &&
      5.75 + Math.tan(pitch) * Math.max(0, t - r) * sz <= y
    )
  }
  if (p.decor?.[2] && hits(1.43, 1.68, 0.12, 7.78)) return 'Flagstaff blocks barrel'
  if (hits(-1.39, 0.57, 0.55, 7.4)) return 'Chimney blocks barrel'
  if (p.hatch > 0.2 && hits(hatch.halfX, hatch.z, 0.62, roofY + 1.18 * sz * p.hatch + 0.12))
    return 'Hatch open'
  if (p.roofCrew?.some(([x, z]) => hits(x, z, 0.33, roofY + 1.9))) return 'Crew in path'
  const edge = Math.min(1.6 / Math.abs(dx), (dz > 0 ? 2.55 - crownZ : 2.55 + crownZ) / Math.abs(dz))
  if (5.75 + Math.tan(pitch) * edge * sz < roofY + 0.85) return 'Deck rail'
  return ''
}
