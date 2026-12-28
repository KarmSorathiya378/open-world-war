import { clamp } from './land.js'
import { crownZ } from './deck.js'

// Sweep a conservative lens volume along the entire shoulder vector. Endpoints
// are in unscaled metres relative to the current floor.
export function boomFraction(start, end, scale, roof) {
  const dx = end.x - start.x,
    dy = end.y - start.y,
    dz = end.z - start.z
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.065))
  const r = 0.17
  for (let i = 1; i <= steps; i++) {
    const t = i / steps,
      x = start.x + t * dx,
      y = start.y + t * dy,
      z = start.z + t * dz
    if (y < r) return (i - 1) / steps
    if (roof) {
      if (
        Math.hypot(x + 1.39 * scale, z - 0.57 * scale) < 0.58 * scale + r ||
        (y < 1.98 && Math.hypot(x, z - crownZ * scale) < 0.85 * scale + r) ||
        (y < 1.04 && (Math.abs(x) > 1.53 * scale - r || Math.abs(z) > 2.52 * scale - r))
      )
        return (i - 1) / steps
    } else if (
      y > 2.76 ||
      Math.abs(x) > 2.1 * scale - r ||
      Math.abs(z) > 2.21 * scale - r ||
      (Math.abs(z - 0.62 * scale) < 0.1 + r &&
        (Math.abs(x) > 2.18 * scale - 1.05 - r || y > 2.58 - r)) ||
      (Math.abs(x) > 2.18 * scale - 1.3 - r && z > 2.31 * scale - 0.82 - r) ||
      (y < 1.53 + r && z < -1.55 * scale + 0.31 + r) ||
      (Math.abs(x) > 2.18 * scale - 0.7 - r && y < 1.55 + r && Math.abs(z + 0.73 * scale) < 0.71 + r)
    )
      return (i - 1) / steps
  }
  return 1
}

export function dampBoom(previous, fraction, dt) {
  return Math.min(fraction, previous + (fraction - previous) * (1 - Math.exp(-clamp(dt, 0, 0.15) * 9)))
}
