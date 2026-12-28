import { action, classes, fit, guns, reload, world } from './game.js'
import {
  aloft,
  attach,
  climbing,
  climbTick,
  gunStand,
  ladderReach,
  ring,
  settle,
  walkTick,
} from './deck.js'
import { distance, clamp } from './land.js'
export const stations = [
  { x: 0, z: -1.55, name: 'Take the wheel', id: 'helm' },
  { x: -1.86, z: -0.73, name: 'Port gun', id: 'gun2' },
  { x: 1.86, z: -0.73, name: 'Starboard gun', id: 'gun1' },
  { x: 0, z: 1.85, name: 'Roof ladder', id: 'gun0' },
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
    deck: 'cabin',
    pack: [],
    ready: leader,
  }
}
export function expedition(size = 0, roof = false) {
  const w = world()
  const p = fit(w.actors[0], size)
  if (roof) {
    action(w, p, ['buy', 'mount', 0, 1])
    p.slot = 1
  }
  w.crew = [person(1, true)]
  return w
}
// Build a separate, disposable range with a broadside target. The real
// expedition and its checkpoint stay untouched even when changing chassis.
export function practice(size = 0, roof = false) {
  const w = expedition(size, roof)
  w.actors.length = 2
  w.chests = []
  w.drill = { hits: 0, shots: 0, damage: 0, direction: 1, roof }
  Object.assign(w.actors[1], { x: 0, z: -42, yaw: Math.PI / 2, vel: 4.7 })
  w.active = true
  return w
}
export const slotFor = (p, u) => (u?.seat.startsWith('gun') ? Number(u.seat[3]) : p.slot)
export function nearby(u) {
  if (climbing(u)) return null
  if (ladderReach(u)) return { name: aloft(u) ? 'Descend ladder' : 'Open roof hatch', id: 'ladder' }
  if (aloft(u)) return distance(u, gunStand) < 1.03 ? { name: 'Mount crown gun', id: 'gun0' } : null
  return stations
    .filter((s) => s.id !== 'gun0' && distance(s, u) < 1.06)
    .sort((a, b) => distance(a, u) - distance(b, u))[0]
}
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
  if (climbing(u)) {
    if (cmd !== 'cancelClimb') return false
    settle(u, u.climb >= 0.5)
    return true
  }
  if (cmd === 'ladder') return attach(w, u)
  if (
    cmd === 'buy' &&
    id === 'mount' &&
    w.crew.some((m) => m.seat === 'gun0') &&
    (a[2] === 0 || a[3] === p.weapons[0])
  )
    return false
  if (['take', 'stow', 'equip'].includes(cmd)) return transfer(p, u, cmd, id)
  if (cmd === 'seat') {
    if (id === 'walk') {
      if (u.seat === 'gun0' && aloft(u)) {
        // Step clear of the grips so first person has room to look around.
        Object.assign(u, gunStand, {
          z: gunStand.z + 0.48 / classes[p.size].scale,
          seat: 'walk',
          walking: false,
          dx: 0,
          dz: 0,
        })
        return true
      }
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
    if (aloft(u) && (id !== 'gun0' || u.seat !== 'walk' || nearby(u)?.id !== 'gun0' || u.jumpY > 0))
      return false
    if (id === 'gun0' && ring(p) && !aloft(u)) return false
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
    if (id === 'gun0' && aloft(u)) Object.assign(u, gunStand, { look: 0 })
    u.jumpY = u.vy = u.duck = u.land = 0
    u.walking = false
    u.dx = u.dz = 0
    u.seat = id
    return true
  }
  if ((cmd === 'trade' || cmd === 'dispatch') && w.crew[0] !== u) return false
  if (cmd === 'buy' && w.crew[0] !== u && id !== 'repair') return false
  if (cmd === 'sit' && u.seat !== 'helm') return false
  if (cmd === 'slot') {
    if (id === 0 && ring(p) && !aloft(u)) return false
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
  const command = driver ? inputs[driver.id] || {} : { brake: true }
  p.hatch = clamp((p.hatch || 0) + (w.crew.some(climbing) ? 1 : -1) * dt * 2.7)
  p.roofCrew = []
  const weapons = {}
  for (const u of w.crew) {
    const input = inputs[u.id] || {}
    if (climbing(u)) climbTick(p, u, input, dt)
    else if (u.seat === 'walk') walkTick(u, input, classes[p.size].scale, dt)
    else if (u.seat.startsWith('gun')) {
      const slot = slotFor(p, u)
      if (slot !== 0 || !ring(p) || aloft(u)) weapons[slot] = input
    }
    if ((aloft(u) && u.seat === 'walk') || (climbing(u) && u.climb > 0.55)) p.roofCrew.push([u.x, u.z])
  }
  // The helm can still drive while another player runs the rotary ring.
  if (ring(p) && !weapons[0]) weapons[0] = {}
  return { ...command, weapons }
}
