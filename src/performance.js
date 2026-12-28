// Scale the 3D buffer independently of native-resolution text.
export function bufferRatio(width, height, dpr, quality, factor = 1) {
  const maxPixels = [1280 * 720, 1920 * 1080, 3200 * 1800][quality]
  return Math.min(dpr, [0.7, 1, 1.6][quality], Math.sqrt(maxPixels / (width * height))) * factor
}
export function governor() {
  let count = 0,
    elapsed = 0,
    healthy = 0,
    factor = 1
  return {
    reset() {
      count = elapsed = healthy = 0
      factor = 1
    },
    sample(ms, quality) {
      if (ms <= 0 || ms > 300) return factor
      elapsed += ms
      count++
      if (elapsed < 1600 || count < 16) return factor
      const mean = elapsed / count
      const budget = quality === 0 ? 1000 / 30 : 1000 / 50
      if (mean > budget * 1.12) {
        factor = Math.max(0.75, factor - 0.0625)
        healthy = 0
      } else if (mean < budget * 0.9) {
        if (++healthy >= 3) {
          factor = Math.min(1, factor + 0.0625)
          healthy = 0
        }
      } else healthy = 0
      count = elapsed = 0
      return factor
    },
  }
}

export function diagnostics(renderer) {
  const el = document.createElement('output')
  el.id = 'perf'
  el.hidden = true
  document.body.append(el)
  const samples = []
  let last = 0
  renderer.info.autoReset = false
  return {
    toggle() {
      el.hidden = !el.hidden
      samples.length = 0
      last = 0
    },
    update(now, ms) {
      if (el.hidden || ms <= 0 || ms > 1000) return
      samples.push(ms)
      if (samples.length > 180) samples.shift()
      if (now - last < 500) return
      last = now
      const sorted = samples.slice().sort((a, b) => a - b)
      const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1]
      const fps = (1000 * sorted.length) / sorted.reduce((a, b) => a + b, 0)
      const { width, height } = renderer.domElement
      const { render, memory } = renderer.info
      el.textContent =
        Math.round(fps) +
        ' FPS   ·   ' +
        p95.toFixed(1) +
        ' ms p95   ·   ' +
        width +
        ' × ' +
        height +
        '\n' +
        render.calls +
        ' draws   ·   ' +
        Math.round(render.triangles / 1000) +
        'k triangles   ·   ' +
        memory.textures +
        ' textures   ·   ' +
        memory.geometries +
        ' geometries'
    },
  }
}

// Retain fractional time across a missed vsync. A 60 FPS cap on a 144 Hz
// display must alternate intervals instead of falling to a fixed 48 FPS.
export function cadence() {
  let due = 0,
    limit
  return (now, cap) => {
    if (!cap) {
      limit = 0
      return true
    }
    const tick = 1000 / cap
    if (limit !== cap || now - due > tick) {
      limit = cap
      due = now
    }
    if (now + 0.6 < due) return false
    due += tick
    return true
  }
}
