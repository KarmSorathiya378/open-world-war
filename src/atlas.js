import { height, road, radius, biomeAt, regions, noise, clamp, markets, distance } from './land.js'
import { routes, villages } from './routes.js'

const span = radius * 2 + 92
export const metres = (d) => (d >= 1000 ? (d / 1000).toFixed(2) + ' km' : Math.round(d) + ' m')

export function atlasPanel(p, selected) {
  return `<div class="atlas">
  <canvas id="bigmap" width="880" height="880" aria-label="North-up terrain map with numbered villages"></canvas>
  <aside><label>Village waypoints</label>
  ${villages
    .map(
      (v) => `<button data-do="waypoint ${v.id}" aria-pressed="${selected === v}">
    <b>${v.id + 1}</b><span>${v.name}<small>${regions[v.biome].name}</small></span><em>${metres(distance(p, v))}</em></button>`,
    )
    .join('')}
  <small>${selected ? 'Select the same village to clear your waypoint.' : 'Select a village to mark it on your compass.'}</small></aside></div>
  <div class="map-key"><span>North up</span><span>◆ Salvage</span><span>⌂ Market</span><span>● Rival</span><span>━ Road</span></div>`
}

export function pickVillage(canvas, e) {
  const rect = canvas.getBoundingClientRect()
  const point = {
    x: ((e.clientX - rect.left) / rect.width - 0.5) * span,
    z: ((e.clientY - rect.top) / rect.height - 0.5) * span,
  }
  return villages.find((v) => distance(v, point) < span * 0.032)
}

export function bakeMap() {
  const map = document.createElement('canvas')
  map.width = map.height = 720
  const ctx = map.getContext('2d')
  const pixels = ctx.createImageData(720, 720)
  const k = 720 / (radius * 2)
  for (let j = 0; j < 720; j++)
    for (let i = 0; i < 720; i++) {
      const x = (i - 360) / k,
        z = (j - 360) / k,
        h = height(x, z)
      let b = clamp(0.96 + (h - height(x - 1, z - 1)) * 0.34, 0.54, 1.24)
      if ((h * 2) % 6 < 0.45) b *= 0.78
      const terrain = biomeAt(x, z)
      b *= 0.83 + 0.22 * noise(x / 21, z / 21)
      const rgb = h < 0.1 ? [49, 114, 151] : regions[terrain.id].map
      if (Math.hypot(x, z) > radius) b *= 0.27
      const index = 4 * (j * 720 + i)
      pixels.data[index] = rgb[0] * b
      pixels.data[index + 1] = rgb[1] * b
      pixels.data[index + 2] = rgb[2] * b
      pixels.data[index + 3] = 255
    }
  ctx.putImageData(pixels, 0, 0)
  ctx.translate(360, 360)
  ctx.scale(k, k)
  ctx.beginPath()
  for (const path of routes) path.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)))
  for (let z = -radius; z <= radius; z += 3)
    z === -radius ? ctx.moveTo(road(z), z) : ctx.lineTo(road(z), z)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#4b2e1d8c'
  ctx.lineWidth = 14
  ctx.stroke()
  ctx.strokeStyle = '#f9d798'
  ctx.lineWidth = 7.5
  ctx.stroke()
  return map
}
export function radar(canvas, map, w, p, dir, full, selected) {
  const ctx = canvas.getContext('2d'),
    s = canvas.width,
    scale = s / (full ? span : 250)
  ctx.save()
  ctx.fillStyle = '#1e302c'
  ctx.fillRect(0, 0, s, s)
  ctx.translate(s / 2, s / 2)
  if (!full) ctx.rotate(-dir)
  ctx.scale(scale, scale)
  if (!full) ctx.translate(-p.x, -p.z)
  ctx.drawImage(map, -radius, -radius, radius * 2, radius * 2)
  ctx.strokeStyle = '#fff3'
  ctx.lineWidth = 0.7 / scale
  for (let j = -1200; j <= 1200; j += 200) {
    ctx.beginPath()
    ctx.moveTo(j, -radius)
    ctx.lineTo(j, radius)
    ctx.moveTo(-radius, j)
    ctx.lineTo(radius, j)
    ctx.stroke()
  }
  ctx.strokeStyle = '#f1e5b9aa'
  ctx.lineWidth = 2 / scale
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.stroke()
  for (const c of w.chests) {
    if (c.ready > w.time) continue
    ctx.save()
    ctx.translate(c.x, c.z)
    ctx.rotate(0.785)
    ctx.fillStyle = '#ffd056'
    ctx.strokeStyle = '#271e15'
    ctx.lineWidth = 2 / scale
    const d = (full ? 6.5 : 16) / scale
    ctx.fillRect(-d / 2, -d / 2, d, d)
    ctx.strokeRect(-d / 2, -d / 2, d, d)
    ctx.restore()
  }
  for (const v of villages) {
    const active = v === selected
    ctx.save()
    ctx.translate(v.x, v.z)
    if (!full) ctx.rotate(dir)
    ctx.scale(1 / scale, 1 / scale)
    ctx.fillStyle = active ? '#ffe29a' : '#162426'
    ctx.strokeStyle = active ? '#1a2a2c' : '#ffe6bd'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, active ? 24 : 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = ctx.strokeStyle
    ctx.font = 'bold 24px Barlow'
    ctx.textAlign = 'center'
    ctx.fillText(String(v.id + 1), 0, 8)
    ctx.restore()
  }
  for (const m of markets) {
    ctx.save()
    ctx.translate(m.x, m.z)
    ctx.scale(1 / scale, 1 / scale)
    if (!full) ctx.rotate(dir)
    ctx.fillStyle = '#0a3436'
    ctx.strokeStyle = '#86ffe0'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-13, -5)
    ctx.lineTo(0, -15)
    ctx.lineTo(13, -5)
    ctx.lineTo(11, 10)
    ctx.lineTo(-11, 10)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#9cffec'
    ctx.textAlign = 'center'
    ctx.font = 'bold 18px sans-serif'
    ctx.fillText('¤', 0, 4)
    if (full) {
      ctx.font = 'bold 16px sans-serif'
      ctx.lineWidth = 4
      ctx.strokeStyle = '#0a2023'
      ctx.strokeText(m.name, 0, -22)
      ctx.fillStyle = '#cafff2'
      ctx.fillText(m.name, 0, -22)
    }
    ctx.restore()
  }
  for (const a of w.actors)
    if (p !== a && a.hp > 0) {
      ctx.fillStyle = '#fb5b48'
      ctx.strokeStyle = '#672922'
      ctx.beginPath()
      ctx.arc(a.x, a.z, (full ? 6 : 10) / scale, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
  if (full && selected) {
    ctx.beginPath()
    ctx.arc(selected.x, selected.z, 32 / scale, 0, Math.PI * 2)
    ctx.lineWidth = 3 / scale
    ctx.strokeStyle = '#fff'
    ctx.stroke()
  }
  ctx.translate(p.x, p.z)
  ctx.scale(1 / scale, 1 / scale)
  ctx.save()
  ctx.rotate(dir)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(full ? -17 : -52, full ? -42 : -97)
  ctx.lineTo(full ? 17 : 52, full ? -42 : -97)
  ctx.fillStyle = '#ffffea3d'
  ctx.fill()
  ctx.restore()
  ctx.rotate(p.yaw)
  ctx.beginPath()
  ctx.moveTo(0, -23)
  ctx.lineTo(16, 17)
  ctx.lineTo(0, 10)
  ctx.lineTo(-16, 17)
  ctx.closePath()
  ctx.fillStyle = 'white'
  ctx.strokeStyle = '#102126'
  ctx.lineWidth = 3
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
