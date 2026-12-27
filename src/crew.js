import { action, classes, fit, world } from './game.js'
import { distance, clamp } from './land.js'
export const stations = [
  { x: 0, z: -1.55, name: 'Take the wheel', id: 'helm' },
  { x: -1.86, z: -0.73, name: 'Port gun', id: 'gun2' },
  { x: 1.86, z: -0.73, name: 'Starboard gun', id: 'gun1' },
  { x: 0, z: 1.85, name: 'Crown gun', id: 'gun0' },
  { x: -1.75, z: 1.45, name: 'Ammunition locker', id: 'magazine' },
  { x: 1.75, z: 1.45, name: 'Pantry & supplies', id: 'pantry' },
]
export function person(id, leader = false) {
  return {
    id,
    x: leader ? 0 : 0.38 * ((id % 3) - 1),
    z: leader ? -0.72 : 0.34,
    seat: leader ? 'helm' : 'walk',
    look: 0,
    walking: false,
    ready: leader,
  }
}
export function expedition(size = 0) {
  const w = world()
  fit(w.actors[0], size)
  w.crew = [person(1, true)]
  return w
}
export const slotFor = (p, u) => (u?.seat.startsWith('gun') ? Number(u.seat[3]) : p.slot)
export const nearby = (u) =>
  stations.filter((s) => distance(s, u) < 1.06).sort((a, b) => distance(a, u) - distance(b, u))[0]
export function doJob(w, u, a) {
  const p = w.actors[0]
  if (!p.hp || !Array.isArray(a) || !u) return false
  const [cmd, id] = a
  if (cmd === 'seat') {
    if (id === 'walk') {
      if (u.seat === 'helm') {
        u.x = 0.38
        u.z = -0.45
      }
      u.seat = 'walk'
      return true
    }
    const target = stations.find((s) => s.id === id)
    if (
      !target ||
      !(id === 'helm' || id.startsWith('gun')) ||
      w.crew.some((m) => m !== u && m.seat === id)
    )
      return false
    u.x = target.x * 0.6
    u.z = id === 'helm' ? -1.55 + 0.86 / classes[p.size].scale : target.z * 0.6
    u.look = id === 'gun1' ? 1.57 : id === 'gun2' ? -1.57 : 0
    u.walking = false
    u.seat = id
    return true
  }
  if ((cmd === 'trade' || cmd === 'dispatch') && w.crew[0] !== u) return false
  if (cmd === 'buy' && w.crew[0] !== u && id !== 'repair') return false
  if (cmd === 'sit' && u.seat !== 'helm') return false
  if (cmd === 'slot') {
    if (u.seat !== 'helm') return doJob(w, u, ['seat', 'gun' + id])
    if (w.crew.some((m) => m.seat === 'gun' + id)) return false
  }
  if (cmd === 'reload') return action(w, p, ['load', slotFor(p, u)])
  return action(w, p, a)
}
// A player moves in the cabin coordinate system even as the house turns.
export function crewInput(w, inputs, dt) {
  const p = w.actors[0],
    driver = w.crew.find((u) => u.seat === 'helm')
  const command = driver ? inputs[driver.id] || {} : {}
  const weapons = {}
  for (const u of w.crew) {
    const input = inputs[u.id] || {}
    if (u.seat === 'walk') {
      const { go = 0, turn = 0, look = 0 } = input
      u.look = Number.isFinite(look) ? look : 0
      const rate = (2.85 * dt) / classes[p.size].scale / Math.max(1, Math.hypot(go, turn))
      u.x = clamp(u.x + rate * (turn * Math.cos(u.look) + go * Math.sin(u.look)), -1.5, 1.5)
      u.z = clamp(u.z + rate * (turn * Math.sin(u.look) - go * Math.cos(u.look)), -1.48, 1.54)
      // Leave clearance around the binnacle and the stores partition.
      const size = classes[p.size].scale
      if (Math.abs(u.x) < 1.55 / size) u.z = Math.max(u.z, -1.55 + 0.54 / size)
      if (Math.abs(u.z - 0.62) < 0.24 / size) u.x = clamp(u.x, -2.18 + 1.14 / size, 2.18 - 1.14 / size)
      u.walking = !!(go || turn)
    } else if (u.seat.startsWith('gun')) weapons[slotFor(p, u)] = input
  }
  return { ...command, weapons }
}
