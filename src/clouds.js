import * as T from 'three'
import { rng, clamp, ease } from './land.js'

// A seamless strip around the horizon. Bake the front surface of overlapping
// ellipsoids once so the sun can move across the billows without a raymarch.
export function cloudBank() {
  const width = 2048,
    height = 320,
    r = rng(73681)
  const field = new Float32Array(width * height)
  const bytes = new Uint8Array(width * height * 4)
  function puff(x, y, rx, ry, front) {
    for (let j = Math.max(0, Math.ceil(y - ry)); j <= Math.min(height - 1, y + ry); j++) {
      const v = (j - y) / ry
      for (let i = Math.ceil(x - rx); i < x + rx; i++) {
        const u = (i - x) / rx
        if (u * u + v * v >= 1) continue
        const id = ((i + width) % width) + j * width
        const depth = (front + Math.sqrt(1 - u * u - v * v)) * ry
        // Round the seams between the lobes.
        const diff = Math.max(0, 4 - Math.abs(field[id] - depth))
        field[id] = Math.max(field[id], depth) + (diff * diff) / 16
      }
    }
  }
  for (let i = 0; i < 14; i++) {
    const x = 36 + 147 * i + r() * 41,
      y = 40 + r() * 49
    const h = 27 + r() * 60
    puff(x, y, 1.7 * h, 0.32 * h, 0)
    for (let j = 0; j < 12; j++) {
      const u = r() * 2 - 1
      const size = (0.22 + 0.4 * r()) * (1 - 0.42 * Math.abs(u)) * h
      const a = x + 1.39 * h * u,
        b = y + h * (0.12 + 0.73 * r()) * (1 - u * u)
      puff(a, b, size * 1.23, size, r() * 0.33)
      for (let k = 0; k < 5; k++) {
        const angle = r() * 6.28
        puff(
          a + size * Math.cos(angle),
          b + 0.81 * size * Math.sin(angle),
          size * 0.42,
          size * 0.34,
          r() * 0.2,
        )
      }
    }
    for (let j = 0; j < 5; j++)
      puff(x + (r() - 0.5) * 280, y - 4 + r() * 28, 19 + 33 * r(), 1 + r() * 5, 0)
  }
  for (let i = 1; i < height - 1; i++)
    for (let j = 0; j < width; j++) {
      const k = i * width + j
      if (!field[k]) continue
      const dx = field[i * width + ((j + width - 1) % width)] - field[i * width + ((j + 1) % width)]
      const dy = field[k - width] - field[k + width]
      const norm = Math.hypot(dx, dy, 2)
      bytes.set(
        [
          127 + (127 * dx) / norm,
          127 + (127 * dy) / norm,
          255 * clamp(field[k] / 56),
          255 * ease(0, 4, field[k]),
        ],
        4 * k,
      )
    }
  const map = new T.DataTexture(bytes, width, height)
  map.wrapS = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}
