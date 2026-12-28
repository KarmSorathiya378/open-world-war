import { action, classes, fit, guns, reload, world } from './game.js'
import { distance, clamp } from './land.js'
export const stations = [
  { x: 0, z: -1.55, name: 'Take the wheel', id: 'helm' },
  { x: -1.86, z: -0.73, name: 'Port gun', id: 'gun2' },
  { x: 1.86, z: -0.73, name: 'Starboard gun', id: 'gun1' },
  { x: 0, z: 1.85, name: 'Crown gun', id: 'gun0' },
  { x: -1.75, z: 1.45, name: 'Lodge chest', id: 'magazine' },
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
    pack: [],
    ready: leader,
  }
}
export function expedition(size = 0) {
  const w = world()
  fit(w.actors[0], size)
  w.crew = [person(1, true)]
  return w
}
// Build a separate, disposable range with a broadside target. The real
// expedition and its checkpoint stay untouched even when changing chassis.
export function practice(size = 0) {
  const w = expedition(size)
  w.actors.length = 2
  w.chests = []
  w.drill = { hits: 0, shots: 0, damage: 0, direction: 1 }
  Object.assign(w.actors[1], { x: 0, z: -42, yaw: Math.PI / 2, vel: 4.7 })
  w.active = true
  return w
}
export const slotFor = (p, u) => (u?.seat.startsWith('gun') ? Number(u.seat[3]) : p.slot)
export const nearby = (u) =>
  stations.filter((s) => distance(s, u) < 1.06).sort((a, b) => distance(a, u) - distance(b, u))[0]
// Each pack slot holds one entire magazine or one ration. The lodge owns the rest.
export const ration = guns.length
export const capacity = 2
export const validPack = (pack) =>
  Array.isArray(pack) &&
  pack.length <= capacity &&
  pack.every((i) => Number.isInteger(i) && i >= 0 && i <= ration)
function transfer(p, u, op, id) {
  if (!validPack([id])) return false
  if (op === 'take') {
    if (u.pack.length >= capacity) return false
    if (id === ration) {
      if (!p.food) return false
      p.food--
    } else {
      const count = guns[id].clip
      if (p.reserve[id] < count) return false
      p.reserve[id] -= count
    }
    u.pack.push(id)
    return true
  }
  const slot = u.pack.indexOf(id)
  if (slot < 0) return false
  if (op === 'equip' && id === ration) {
    if (p.boost > 0) return false
    p.boost = 60
  } else if (id === ration) p.food++
  else {
    const mount = p.weapons.indexOf(id)
    if (op === 'equip' && (mount < 0 || p.reload[mount] || p.ammo[mount] === guns[id].clip))
      return false
    p.reserve[id] += guns[id].clip
    if (op === 'equip') reload(p, mount)
  }
  u.pack.splice(slot, 1)
  return true
}
export function stowPack(p, u) {
  for (const id of [...u.pack]) transfer(p, u, 'stow', id)
}

export function doJob(w, u, a) {
  const p = w.actors[0]
  if (!p.hp || !Array.isArray(a) || !u) return false
  const [cmd, id] = a
  if (['take', 'stow', 'equip'].includes(cmd)) return transfer(p, u, cmd, id)
  if (cmd === 'seat') {
    if (id === 'walk') {
      if (u.seat === 'helm') {
        u.x = 0.38
        u.z = -0.61
      }
      u.x = clamp(u.x, -1.45, 1.45)
      u.z = clamp(u.z, -1.45, 1.45)
      u.dx = u.dz = 0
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
    const size = classes[p.size].scale
    u.x = Math.sign(target.x) * (2.18 - 0.91 / size)
    u.z = id === 'helm' ? -1.55 + 0.86 / size : id === 'gun0' ? 2.31 - 0.9 / size : target.z
    u.look = id === 'gun1' ? Math.PI / 2 : id === 'gun2' ? -Math.PI / 2 : id === 'gun0' ? Math.PI : 0
    u.walking = false
    u.dx = u.dz = 0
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
      const { go = 0, turn = 0, look = u.look } = input
      u.look = Number.isFinite(look) ? look : 0
      const size = classes[p.size].scale
      const speed = (input.fast ? 3.85 : 2.85) / size / Math.max(1, Math.hypot(go, turn))
      const blend = 1 - Math.exp(-dt * (go || turn ? 15 : 24))
      const x = u.x,
        z = u.z
      u.dx =
        (u.dx || 0) + (speed * (turn * Math.cos(u.look) + go * Math.sin(u.look)) - (u.dx || 0)) * blend
      u.dz =
        (u.dz || 0) + (speed * (turn * Math.sin(u.look) - go * Math.cos(u.look)) - (u.dz || 0)) * blend
      u.x = clamp(x + dt * u.dx, -1.5, 1.5)
      u.z = clamp(z + dt * u.dz, -1.48, 1.54)
      // Leave clearance around the binnacle and the stores partition.
      if (Math.abs(u.x) < 1.55 / size) u.z = Math.max(u.z, -1.55 + 0.54 / size)
      if (Math.abs(u.z - 0.62) < 0.24 / size) u.x = clamp(u.x, -2.18 + 1.14 / size, 2.18 - 1.14 / size)
      if (dt > 0) {
        // A wall may push us sideways. Do not convert that correction into
        // momentum or amplify a collision during a very short frame.
        const constrained = (velocity, displacement) =>
          Math.sign(velocity) *
          Math.min(Math.abs(velocity), Math.max(0, (Math.sign(velocity) * displacement) / dt))
        u.dx = constrained(u.dx, u.x - x)
        u.dz = constrained(u.dz, u.z - z)
      }
      u.walking = Math.hypot(u.dx, u.dz) * size > 0.05
    } else if (u.seat.startsWith('gun')) weapons[slotFor(p, u)] = input
  }
  return { ...command, weapons }
}
