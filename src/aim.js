import { blocked, height } from './land.js'

// Intersection distance in metres for a unit ray. The hull turns with the
// lodge. Four separate lower boxes leave the space below the deck open.
function box(x, y, z, dx, dy, dz, a, b, c, limit) {
  let near = 0,
    far = limit
  if (Math.abs(dx) < 1e-9) {
    if (Math.abs(x) > a) return Infinity
  } else {
    const side = dx > 0 ? a : -a
    near = Math.max(near, (-side - x) / dx)
    far = Math.min(far, (side - x) / dx)
  }
  if (Math.abs(dy) < 1e-9) {
    if (Math.abs(y) > b) return Infinity
  } else {
    const side = dy > 0 ? b : -b
    near = Math.max(near, (-side - y) / dy)
    far = Math.min(far, (side - y) / dy)
  }
  if (Math.abs(dz) < 1e-9) {
    if (Math.abs(z) > c) return Infinity
  } else {
    const side = dz > 0 ? c : -c
    near = Math.max(near, (-side - z) / dz)
    far = Math.min(far, (side - z) / dz)
  }
  return near <= far ? near : Infinity
}
export function crossHull(origin, ray, p, deckY, size, limit) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const ox = origin.x - p.x,
    oz = origin.z - p.z
  const x = (ox * c + oz * s) / size,
    z = (oz * c - ox * s) / size,
    y = origin.y - deckY
  const dx = (ray.x * c + ray.z * s) / size,
    dz = (ray.z * c - ray.x * s) / size
  let t = box(x, y - 2.735, z, dx, ray.y, dz, 3.32, 3.215, 3.3, limit)
  const half = 0.01 + p.lift * 1.825
  if (Math.min(y, y + ray.y * limit) <= -0.48)
    for (let i = -1; i <= 1; i += 2)
      for (let j = -1; j <= 1; j += 2) {
        t = Math.min(
          t,
          box(x - 2.975 * i, y + 0.48 + half, z - 2.25 * j, dx, ray.y, dz, 1.225, half, 1.35, limit),
        )
      }
  return t
}

// Refine the terrain contact bracket without raycasting against the rendered mesh.
export function obstruction(origin, ray, limit) {
  const q = { x: 0, y: 0, z: 0 }
  function solid(t) {
    q.x = origin.x + t * ray.x
    q.y = origin.y + t * ray.y
    q.z = origin.z + t * ray.z
    return q.y <= Math.max(0, height(q.x, q.z)) || blocked(q)
  }
  for (let t = 0; t < limit;) {
    let lo = t
    t = Math.min(limit, t + 1.1)
    if (!solid(t)) continue
    for (let n = 0; n < 5; n++) {
      const mid = (lo + t) * 0.5
      if (solid(mid)) t = mid
      else lo = mid
    }
    return t
  }
  return Infinity
}
export function clearPath(a, b) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z
  const d = Math.hypot(x, y, z)
  return d < 0.1 || obstruction(a, { x: x / d, y: y / d, z: z / d }, d - 0.08) === Infinity
}

// Solve the low arc in time squared. The rationalized root keeps short
// shots precise. A rocket's motor sustains its line of flight.
export function flightTime(a, b, speed, gravity = 0) {
  const y = b.y - a.y
  const dd = (b.x - a.x) ** 2 + y * y + (b.z - a.z) ** 2
  const k = speed * speed - gravity * y
  const det = k * k - gravity * gravity * dd
  return k <= 0 || !(det >= 0) ? Infinity : Math.sqrt((2 * dd) / (k + Math.sqrt(det)))
}

// The sight and the simulation sample the same low arc to check muzzle cover.
export function openArc(a, b, time, gravity) {
  if (!Number.isFinite(time) || time > 3.6) return false
  if (!gravity) return clearPath(a, b)
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 1.1)
  const q = {}
  for (let i = 1; i < n; i++) {
    const f = i / n
    q.x = a.x + (b.x - a.x) * f
    q.z = a.z + (b.z - a.z) * f
    q.y = a.y + (b.y - a.y) * f + 0.5 * gravity * time * time * f * (1 - f)
    if (q.y <= Math.max(0, height(q.x, q.z)) || blocked(q)) return false
  }
  return true
}

// This only moves the guide. Player aim and projectile direction remain independent.
export function intercept(origin, point, actor, speed, gravity = 0, followGround = false) {
  const vx = actor.vel * Math.sin(actor.yaw),
    vz = -actor.vel * Math.cos(actor.yaw)
  const x = point.x - origin.x,
    y = point.y - origin.y,
    z = point.z - origin.z
  const a = speed * speed - vx * vx - vz * vz,
    b = x * vx + z * vz
  if (a <= 0) return null
  let time = (b + Math.sqrt(b * b + a * (x * x + y * y + z * z))) / a
  if (gravity || followGround) {
    // Iterate the moving endpoint. Aim above its future ground height on slopes.
    const above = point.y - height(actor.x, actor.z)
    const p = { ...point }
    for (let i = 0; i < 5; i++) {
      if (!Number.isFinite(time) || time > 4) return null
      p.x = point.x + vx * time
      p.z = point.z + vz * time
      if (followGround) p.y = height(p.x, p.z) + above
      time = flightTime(origin, p, speed, gravity)
    }
    return time <= 3.6 ? { ...p, time } : null
  }
  if (time > 3.6) return null
  return { x: point.x + vx * time, y: point.y, z: point.z + vz * time, time }
}

// Only remember the target ID. The server can replace all actors on each tick.
// Give the player time to swing the crosshair from the hull to its lead mark.
export function sightTrack() {
  let id,
    acquired = -Infinity
  return (world, victim, enabled = true) => {
    if (!enabled) {
      acquired = -Infinity
      return null
    }
    if (victim) {
      id = victim.id
      acquired = world.time
    }
    if (world.time < acquired || world.time - acquired > 0.7) return null
    const target = world.actors.find((a) => a.id === id && a.hp > 0)
    if (!target) acquired = -Infinity
    return target ?? null
  }
}
