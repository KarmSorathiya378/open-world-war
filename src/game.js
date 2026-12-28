import {
  height,
  road,
  ease,
  blocked,
  clamp,
  mix,
  rng,
  radius,
  distance,
  heading,
  wrap,
  offset,
} from './land.js'

import { clearPath, crossHull, flightTime, openArc, obstruction } from './aim.js'
import { crownZ, ring, obstructionAt } from './deck.js'
import { paints, unlocked, dispatch, arrive } from './dispatch.js'
import { trade, owned, gold } from './trade.js'
import { villages } from './routes.js'
export const guns = [
  {
    name: 'Siege cannon',
    power: 92,
    cycle: 1.18,
    clip: 5,
    reload: 3.4,
    speed: 118,
    gravity: 9.81,
    splash: 3.8,
    pierce: 0.32,
  },
  {
    name: 'Rotary gun',
    power: 13,
    cycle: 0.095,
    clip: 60,
    reload: 3,
    speed: 235,
    gravity: 9.81,
    splash: 0,
    pierce: 0,
  },
  {
    name: 'Rocket pod',
    power: 62,
    cycle: 0.34,
    clip: 6,
    reload: 4.8,
    speed: 78,
    gravity: 0,
    splash: 7,
    pierce: 0.15,
  },
  {
    name: 'Rail cannon',
    power: 142,
    cycle: 2.1,
    clip: 3,
    reload: 4,
    speed: 320,
    gravity: 9.81,
    splash: 0,
    pierce: 0.76,
  },
]
export const materials = [
  { name: 'Pine', resist: 0, color: 0xebae73, cost: [0, 0, 0] },
  { name: 'Hardwood', resist: 0.23, color: 0xa96539, cost: [40, 0, 0] },
  { name: 'Steel', resist: 0.55, color: 0x67787e, cost: [5, 38, 3] },
  { name: 'Titanium', resist: 0.72, color: 0xa6bacc, cost: [10, 65, 10] },
]
export const parts = ['Front', 'Right', 'Rear', 'Left', 'Legs']
export const mounts = ['Crown', 'Starboard', 'Port']
export const decor = ['Flower boxes', 'Brass lanterns', 'Signal flag', 'Cargo rack']
export const prices = {
  repair: [18, 8, 0],
  drive: [30, 20, 5],
  gun: [10, 28, 6],
  rail: [0, 45, 10],
  decor: [12, 0, 1],
}
export const classes = [
  {
    name: 'Kestrel',
    label: 'Small',
    hull: 1000,
    scale: 1.18,
    speed: 1.16,
    berths: 2,
    crates: 3,
    roof: 0x0091a1,
  },
  {
    name: 'Hearthwood',
    label: 'Medium',
    hull: 1350,
    scale: 1.52,
    speed: 1,
    berths: 3,
    crates: 5,
    roof: 0xeb4521,
  },
  {
    name: 'Ironcrest',
    label: 'Large',
    hull: 1750,
    scale: 1.84,
    speed: 0.82,
    berths: 4,
    crates: 8,
    roof: 0x7157c7,
  },
]
export const hull = (p) => classes[p.size].hull + (owned(p, 'frame') ? 200 : 0)
export const reloadTime = (p, gun) => gun.reload * (owned(p, 'breech') ? 0.8 : 1)
export const powerFor = (p, kind) =>
  guns[kind].power * (1 + p.levels[kind] * 0.22) * (owned(p, 'rifling') ? 1.12 : 1)
export const scale = (p) => classes[p.size].scale
export const maxHP = 1000
export function fit(p, size) {
  p.size = size
  p.hp = hull(p)
  p.food = classes[size].crates + 1
  p.reserve = guns.map((g) => g.clip * classes[size].crates)
  return p
}
export const slots = [
  [0, crownZ, 5.5],
  [3.11, -0.65, 1.34],
  [-3.11, -0.65, 1.34],
]
export const deck = (p) => height(p.x, p.z) + 1.14 + 3.03 * ease(0, 1, p.lift)
export function muzzle(p, slot = p.slot) {
  const [x, z, y] = slots[slot],
    m = offset(p, x * scale(p), z * scale(p))
  return { ...m, y: deck(p) + y + 0.25 }
}
// Both simulation and sight use this stop. A small forward overlap lets the
// broadside guns converge down the road without traversing through the cabin.
export function firingSolution(p, slot, point) {
  const pivot = muzzle(p, slot)
  let origin = pivot,
    reason = ''
  const gun = guns[p.weapons[slot]]
  let time = 0,
    aim = p.yaw,
    pitch = 0,
    blockedArc = false
  if ([point.x, point.y, point.z].every(Number.isFinite)) {
    aim = heading(origin, point)
    time = flightTime(origin, point, gun.speed, gun.gravity)
    const rise = time <= 3.6 ? 0.5 * gun.gravity * time * time : 0
    pitch = clamp(
      Math.atan2(point.y + rise - origin.y, Math.max(0.01, distance(origin, point))),
      -1.25,
      1.2,
    )
    if (slot === 0 && ring(p)) {
      // Solve the gravity correction from the rotating tip, not the centre of the ring.
      for (let i = 0; i < 5; i++) {
        const reach = Math.min(2.25, distance(pivot, point) * 0.75)
        origin = {
          x: pivot.x + Math.sin(aim) * Math.cos(pitch) * reach,
          y: pivot.y + Math.sin(pitch) * reach,
          z: pivot.z - Math.cos(aim) * Math.cos(pitch) * reach,
        }
        time = flightTime(origin, point, gun.speed, gun.gravity)
        pitch = Math.atan2(
          point.y + (time <= 3.6 ? 0.5 * gun.gravity * time * time : 0) - origin.y,
          Math.max(0.01, distance(origin, point)),
        )
      }
      reason = obstructionAt(p, aim, pitch, scale(p))
      if (!reason && (distance(pivot, point) < 2.4 || time > 3.6)) reason = 'Beyond range'
      blockedArc = !!reason
      pitch = clamp(pitch, -Math.PI / 15, (65 * Math.PI) / 180)
    }
    if (slot !== 0) {
      const beam = p.yaw + ((slot === 1 ? 1 : -1) * Math.PI) / 2
      const relative = wrap(aim - beam),
        limit = ring(p) ? ((gun === guns[2] ? 35 : 60) * Math.PI) / 180 : Math.PI / 2 + 0.14
      // Wrapping the hull bearing can shift a stop by a few floating-point units.
      blockedArc = Math.abs(relative) > limit + 1e-10
      aim = wrap(beam + clamp(relative, -limit, limit))
    }
  }
  return { origin, aim, pitch, blockedArc, time, reason }
}
export function actor(id, x = 0, z = 0, bot = false) {
  return {
    id,
    x,
    z,
    bot,
    yaw: 0,
    vel: 0,
    turn: 0,
    lift: 1,
    sit: false,
    aim: 0,
    pitch: 0,
    slot: 0,
    hp: 1000,
    size: 0,
    food: 4,
    reserve: [15, 180, 18, 9],
    boost: 0,
    delays: [0, 0, 0],
    bearings: [null, null, null],
    wear: [0, 0, 0, 0, 0],
    armor: [0, 2, 0, 2, 2],
    weapons: [0, 1, 2],
    levels: [0, 0, 0, 0],
    drive: 0,
    decor: [true, true, true, false],
    owned: [true, true, true, false],
    stash: [120, 85, 18],
    crowns: 240,
    paint: 0,
    job: -1,
    delivered: [],
    braking: false,
    fittings: [],
    kills: 0,
    loot: 0,
    rail: false,
    ammo: [5, 60, 6],
    reload: [0, 0, 0],
    cool: 0,
    attacker: 0,
  }
}
// Keep original cache indices and cooldowns intact. The server's compact
// snapshots identify each cache by its position in this array.
export function expandCaches(chests) {
  if (chests.some((c) => Math.hypot(c.x, c.z) > 920)) return
  const add = (x, z) => chests.push({ x, z, ready: 0 })
  for (const v of villages) {
    for (const s of [-1, 1]) {
      const u = -5.8 * s,
        w = 37 * s
      add(
        v.x + Math.cos(v.angle) * u + Math.sin(v.angle) * w,
        v.z - Math.sin(v.angle) * u + Math.cos(v.angle) * w,
      )
    }
  }
  const random = rng(7115)
  for (let i = 0; i < 94; i++) {
    const angle = 2 * Math.PI * random()
    const r = 940 + random() * (radius - 966)
    const spot = { x: Math.sin(angle) * r, z: Math.cos(angle) * r }
    if (
      height(spot.x, spot.z) > 0.5 &&
      !blocked(spot, 6) &&
      !chests.some((c) => distance(c, spot) < 32)
    )
      add(spot.x, spot.z)
  }
}
export function world(multiplayer = false) {
  const r = rng(947),
    chests = []
  for (let i = 0; i < 175; i++) {
    const z = i === 0 ? -42 : i < 11 ? (i - 5.5) * 62 : (r() - 0.5) * 1710,
      x = i === 0 ? road(z) + 16 : i < 11 ? road(z) + (i % 2 ? -5 : 5) : (r() - 0.5) * 1710
    if (height(x, z) > 0.3 && Math.hypot(x, z) < 920) chests.push({ x, z, ready: 0 })
  }
  expandCaches(chests)
  const actors = []
  if (!multiplayer) {
    actors.push(actor(1))
    for (const [x, z] of [
      [road(-105), -105],
      [104, -54],
      [70, 146],
      [-94, 175],
      [-55, -252],
      [422, -285],
      [-476, 345],
      [266, 605],
    ]) {
      const b = actor(actors.length + 1, x, z, true)
      fit(b, b.id % 3)
      b.hp = 470
      b.yaw = heading(b, actors[0])
      b.slot = b.id % 3
      b.armor = [1, 2, 0, 1, 2]
      actors.push(b)
    }
  }
  return { actors, chests, shots: [], events: [], time: 0, multiplayer, active: multiplayer }
}
export function damage(target, part, gun, power) {
  const mat = materials[target.armor[part]]
  const protection = mat.resist * (1 - gun.pierce) * (target.wear[part] >= 100 ? 0.34 : 1)
  const dealt = Math.max(1, Math.round(power * (1 - protection) * (target.lift === 0 ? 0.74 : 1)))
  target.wear[part] = Math.min(100, target.wear[part] + dealt * 0.38)
  target.hp = Math.max(0, target.hp - dealt)
  return dealt
}
const valid = (i, n) => Number.isInteger(i) && i >= 0 && i < n
export function buy(p, kind, i, j) {
  if (p.hp <= 0) return false
  const pay = (cost, action) => {
    if (p.stash.some((v, k) => v < cost[k])) return false
    p.stash = p.stash.map((v, k) => v - cost[k])
    action()
    return true
  }
  switch (kind) {
    case 'paint':
      if (!valid(i, paints.length) || i === p.paint || !unlocked(p, paints[i])) return false
      p.paint = i
      return true
    case 'armor':
      if (!valid(i, 5) || !valid(j, 4) || j <= p.armor[i]) return false
      return pay(materials[j].cost, () => {
        p.armor[i] = j
        p.wear[i] = 0
      })
    case 'gun':
      if (!valid(i, 4) || p.levels[i] >= 3 || (i === 3 && !p.rail)) return false
      return pay(prices.gun, () => p.levels[i]++)
    case 'mount': {
      if (!valid(i, 3) || !valid(j, 4)) return false
      if (j === 3 && !p.rail && !pay(prices.rail, () => (p.rail = true))) return false
      const old = p.weapons.indexOf(j)
      if (old === i) return false
      // Swap the entire module so refitting cannot refill ammunition.
      if (old !== -1) {
        for (const a of [p.weapons, p.ammo, p.reload, p.delays]) [a[i], a[old]] = [a[old], a[i]]
      } else {
        p.reserve[p.weapons[i]] += p.ammo[i]
        p.delays[i] = 0
        p.weapons[i] = j
        p.ammo[i] = 0
        p.reload[i] = p.reserve[j] ? reloadTime(p, guns[j]) : 0
      }
      return true
    }
    case 'drive':
      return p.drive < 3 && pay(prices.drive, () => p.drive++)
    case 'repair':
      return (
        (p.hp < hull(p) || p.wear.some(Boolean)) &&
        pay(prices.repair, () => {
          p.hp = Math.min(hull(p), p.hp + 320)
          p.wear = p.wear.map((v) => Math.max(0, v - 50))
        })
      )
    case 'decor':
      if (!valid(i, 4)) return false
      if (!p.owned[i] && !pay(prices.decor, () => (p.owned[i] = true))) return false
      p.decor[i] = !p.decor[i]
      return true
    default:
      return false
  }
}
export function action(w, p, a) {
  if (!p || p.hp <= 0 || !Array.isArray(a)) return false
  const [op, i, j, k] = a
  if (op === 'sit' && (p.lift === 0 || p.lift === 1)) {
    p.sit = !p.sit
    p.vel = p.turn = 0
    return true
  }
  if (op === 'slot' && valid(i, 3)) {
    p.slot = i
    return true
  }
  if (op === 'dispatch') return dispatch(w, p, i)
  if (op === 'trade') return trade(p, i, hull(p), guns)
  if (op === 'buy') return buy(p, i, j, k)
  if (op === 'meal' && p.food > 0 && p.boost <= 0) {
    p.food--
    p.boost = 60
    return true
  }
  if (op === 'load' && valid(i, 3)) return reload(p, i)
  if (op === 'reload') return reload(p, p.slot)
  if (op === 'supply' && valid(i, 4) && p.stash[1] >= 6) {
    p.stash[1] -= 6
    p.reserve[i] += guns[i].clip * 2
    return true
  }
  return false
}
export function reload(p, slot) {
  if (!p.reload[slot]) {
    const id = p.weapons[slot],
      g = guns[id]
    if (p.ammo[slot] < g.clip && (p.bot || p.reserve[id] > 0)) {
      p.reload[slot] = reloadTime(p, g)
      return true
    }
  }
  return false
}
// Keep route probes out of save data and network snapshots. Replicate just
// the warning so the local HUD and other crew see the same wind-up.
const pilots = new WeakMap()
function passable(w, p, angle, range) {
  const dx = Math.sin(angle),
    dz = -Math.cos(angle)
  for (let r = 2; r <= range; r += 2) {
    const q = { x: p.x + dx * r, z: p.z + dz * r }
    if (Math.hypot(q.x, q.z) > radius - 1 || height(q.x, q.z) < -0.42 || blocked(q, 3.05 * scale(p)))
      return false
    if (
      w.actors.some(
        (o) =>
          o !== p &&
          o.hp &&
          distance(q, o) < 3.48 * (scale(p) + scale(o)) &&
          distance(q, o) < distance(p, o),
      )
    )
      return false
  }
  return true
}
// Only search when local probes have failed to make forward progress.
// Keep the search local and bounded, even if several rivals are chasing.
function detour(p, goal) {
  const pending = [{ x: p.x, z: p.z, cost: 0, rank: 0 }],
    seen = new Set([0])
  const initial = distance(p, goal),
    pad = 3.05 * scale(p) + 0.42
  const free = (x, z) =>
    Math.hypot(x, z) < radius - 1 && height(x, z) > -0.39 && !blocked({ x, z }, pad)
  for (let n = 0; pending.length && n < 72; n++) {
    let i = 0
    for (let j = 1; j < pending.length; j++) if (pending[j].rank < pending[i].rank) i = j
    const node = pending.splice(i, 1)[0]
    if (distance(node, goal) < Math.max(14, initial - 17) && node.parent) {
      const route = []
      for (let a = node; a.parent; a = a.parent) route.push({ x: a.x, z: a.z })
      return route
    }
    for (let dx = -6; dx <= 6; dx += 6)
      for (let dz = -6; dz <= 6; dz += 6) {
        const x = node.x + dx,
          z = node.z + dz
        const key = Math.round(x - p.x) * 512 + Math.round(z - p.z)
        if (seen.has(key) || !free(x, z)) continue
        if (!free(node.x + dx * 0.5, node.z + dz * 0.5)) continue
        seen.add(key)
        const cost = node.cost + Math.hypot(dx, dz)
        pending.push({
          x,
          z,
          cost,
          parent: node,
          rank: cost * 0.74 + Math.hypot(x - goal.x, z - goal.z),
        })
      }
  }
  return []
}
function ai(w, p, dt) {
  if (w.drill) {
    if (Math.abs(p.x) > 11) w.drill.direction = -Math.sign(p.x)
    return { go: 0.92 * w.drill.direction }
  }
  let u,
    d = Infinity
  p.warning = 0
  for (const a of w.actors)
    if (!a.bot && a.hp && distance(p, a) < d) {
      d = distance(p, a)
      u = a
    }
  if (!u || !w.active || (!p.attacker && d > 85)) {
    pilots.delete(p)
    return {}
  }
  let state = pilots.get(p)
  if (!state || state.target !== u.id) {
    state = {
      target: u.id,
      probe: 0,
      clear: false,
      toward: 0,
      charge: 0,
      side: p.id % 2 ? 1 : -1,
      retry: 0,
      route: [],
      best: d,
      progress: w.time,
      back: 0,
    }
    pilots.set(p, state)
  }
  const t = heading(p, u),
    phase = w.time * 0.72 + p.id
  const aim = {
    x: u.x + Math.sin(phase) * 3.9,
    z: u.z + Math.cos(phase) * 4,
    y: deck(u) + 0.85 + 1.75 * Math.sin(phase * 1.5),
  }
  const { origin, blockedArc, time } = firingSolution(p, p.slot, aim)
  if (w.time >= state.probe) {
    state.probe = w.time + 0.2
    state.clear = d < 130 && clearPath(origin, aim)
    if (d <= 46 && state.clear) {
      state.route.length = 0
      state.progress = w.time
      state.best = d
    } else if (d < state.best - 1.8) {
      state.best = d
      state.progress = w.time
    } else if (w.time - state.progress > 3.5) {
      state.route = detour(p, u)
      state.best = d
      state.progress = w.time
    }
    while (state.route.length && distance(p, state.route.at(-1)) < 2.7) state.route.pop()
    // Take one side of a stall or shoreline until the direct path opens.
    const bearing = t + (!state.clear && d < 45 ? state.side * 1.12 : 0)
    let route = state.route.length ? heading(p, state.route.at(-1)) : null
    if (route === null)
      for (const delta of [0, 0.58, 1.08, 1.58, -0.58, -1.08, -1.58, 2.12, -2.12]) {
        const test = bearing + delta * state.side
        if (passable(w, p, test, 12)) {
          route = test
          break
        }
      }
    if (route === null && w.time >= state.retry) {
      state.side *= -1
      state.retry = w.time + 1.9
      if (passable(w, p, p.yaw + Math.PI, 4)) state.back = w.time + 0.72
    }
    state.toward = route ?? t + state.side * 2.42
  }
  const moving = d > 46 || !state.clear
  // Present the fitted broadside when in range instead of driving straight
  // into its mechanical stop at close quarters.
  const bias = p.slot === 0 ? 0 : (p.slot === 1 ? -1 : 1) * 0.39
  const turn = wrap((moving ? state.toward : t + bias) - p.yaw)
  const ready =
    state.clear &&
    !blockedArc &&
    !p.reload[p.slot] &&
    p.ammo[p.slot] > 0 &&
    Math.sin(phase * 0.83) > 0.1
  state.charge = ready ? Math.min(0.68, state.charge + dt) : 0
  p.warning = state.charge / 0.68
  const fire =
    state.charge >= 0.68 &&
    !p.delays[p.slot] &&
    openArc(origin, aim, time, guns[p.weapons[p.slot]].gravity)
  return {
    ...aim,
    turn: clamp(turn * 2, -1, 1),
    go: w.time < state.back ? -0.46 : moving ? Math.max(0, Math.cos(turn)) * 0.56 : 0,
    fire,
  }
}
function updateWalker(w, p, input, dt) {
  const { go = 0, turn = 0, fast = false } = input
  p.boost = Math.max(0, p.boost - dt)
  p.lift = clamp(p.lift + ((p.sit ? -1 : 1) * dt) / 3.4)
  const mobile = p.lift === 1 && !p.sit
  p.braking = mobile && !!input.brake
  const crab = !!input.crab && mobile && !p.braking
  const helm = p.braking || crab ? 0 : clamp(turn, -1, 1) * 1.12 * classes[p.size].speed
  // Settle quickly on release so fine corrections stay predictable.
  p.turn = mobile ? mix(p.turn, helm, 1 - Math.exp(-dt * (helm ? 8 : 16))) : 0
  if (!helm && Math.abs(p.turn) < 0.005) p.turn = 0
  p.yaw = wrap(p.yaw + dt * p.turn)
  const speed =
    (fast ? 10 : 6.2) *
    classes[p.size].speed *
    (p.boost ? 1.2 : 1) *
    (1 + 0.15 * p.drive) *
    (p.wear[4] === 100 ? 0.52 : 1)
  // Measure over a chassis-length span so small surface bumps don't affect thrust.
  let throttle = clamp(go, -1, 1)
  if (mobile && throttle && !p.braking) {
    const ahead = offset(p, 0, -Math.sign(throttle) * 4)
    const grade = (height(ahead.x, ahead.z) - height(p.x, p.z)) * 0.25
    throttle *= clamp(1 - grade * 0.57, 0.71, 1.045)
  }
  const target = p.braking ? 0 : throttle * speed
  const response = p.braking ? 12 : p.vel * target < 0 ? 7 : 4
  p.vel = mobile ? mix(p.vel, target, 1 - Math.exp(-dt * response)) : 0
  if (!target && Math.abs(p.vel) < 0.02) p.vel = 0
  p.sideSpeed = mobile
    ? mix(p.sideSpeed || 0, crab ? clamp(turn, -1, 1) * speed * 0.42 : 0, 1 - Math.exp(-dt * 12))
    : 0
  if (Math.abs(p.sideSpeed) < 0.005) p.sideSpeed = 0
  const next = offset(p, p.sideSpeed * dt, -p.vel * dt)
  const obstacle = blocked(next, 3.05 * scale(p))
  if (
    (!obstacle || distance(next, obstacle) > distance(p, obstacle)) &&
    Math.hypot(next.x, next.z) < radius &&
    height(next.x, next.z) > -0.5 &&
    !w.actors.some(
      (o) =>
        p !== o &&
        o.hp > 0 &&
        distance(next, o) < 3.48 * (scale(p) + scale(o)) &&
        distance(next, o) < distance(p, o),
    )
  ) {
    p.x = next.x
    p.z = next.z
  } else p.vel = p.sideSpeed = 0
  if (p.job >= 0) arrive(w, p)
  for (let i = 0; i < 3; i++)
    if (p.reload[i]) {
      p.reload[i] = Math.max(0, p.reload[i] - dt)
      if (!p.reload[i]) {
        const k = p.weapons[i],
          take = Math.min(p.bot ? Infinity : p.reserve[k], guns[k].clip - p.ammo[i])
        if (!p.bot) p.reserve[k] -= take
        p.ammo[i] += take
      }
    }
  for (let s = 0; s < 3; s++) {
    p.delays[s] = Math.max(0, p.delays[s] - dt)
    const command = input.weapons?.[s] ?? (s === p.slot ? input : null)
    if (!command) {
      p.bearings[s] = null
      continue
    }
    let { origin: m, aim, pitch, blockedArc } = firingSolution(p, s, command)
    if (s === 0 && ring(p)) {
      const { yaw = 0, elevation = 0 } = p.traverse ?? {}
      const delta = wrap(aim - p.yaw - yaw),
        rise = pitch - elevation,
        limit = (dt * 110 * Math.PI) / 180
      p.traverse = {
        yaw: wrap(yaw + clamp(delta, -limit, limit)),
        elevation: elevation + clamp(rise, -limit, limit),
      }
      blockedArc ||=
        ![command.x, command.y, command.z].every(Number.isFinite) ||
        Math.max(Math.abs(delta), Math.abs(rise)) > limit + 1e-6
      aim = wrap(p.yaw + p.traverse.yaw)
      pitch = p.traverse.elevation
    }
    const kind = p.weapons[s],
      g = guns[kind]
    if (command.fire && !blockedArc && !p.delays[s] && !p.reload[s] && p.ammo[s]) {
      const v = g.speed,
        c = Math.cos(pitch) * v
      w.shotId = (w.shotId ?? 0) + 1
      const shot = {
        id: w.shotId,
        ...m,
        kind,
        owner: p.id,
        vx: c * Math.sin(aim),
        vy: v * Math.sin(pitch),
        vz: -c * Math.cos(aim),
        life: 3.6,
        power: powerFor(p, kind) * (p.bot ? 0.29 : 1),
      }
      if (w.drill) w.drill.shots++
      w.shots.push(shot)
      w.events.push({ type: 'fire', slot: s, ...shot })
      p.delays[s] = g.cycle * (p.bot ? 2.3 : 1)
      if (--p.ammo[s] === 0) reload(p, s)
    }

    p.bearings[s] = [aim, pitch]
    if (s === p.slot) {
      p.aim = aim
      p.pitch = pitch
    }
  }
  if (!p.bot)
    for (const box of w.chests)
      if (box.ready <= w.time && distance(box, p) < (owned(p, 'winch') ? 11 : 6.6)) {
        box.ready = w.time + 95
        p.loot++
        p.crowns = gold(p) + 40
        p.food++
        guns.forEach((g, i) => (p.reserve[i] += g.clip))
        reward(p, [45, 32, 7])
        w.events.push({ type: 'loot', id: p.id })
      }
}
function reward(p, amount) {
  p.stash = p.stash.map((v, i) => v + amount[i])
}
export function hitPart(p, point) {
  const y = point.y - deck(p)
  if (y < -0.48) return 4
  return (Math.round(wrap(heading(p, point) - p.yaw) / (Math.PI * 0.5)) + 4) % 4
}
function impact(w, b, direct) {
  const g = guns[b.kind],
    source = w.actors.find((p) => p.id === b.owner)
  w.events.push({ type: 'burst', x: b.x, y: b.y, z: b.z, kind: b.kind })
  for (const p of w.actors) {
    if (!p.hp || p === source) continue
    const dist = Math.hypot(distance(p, b), deck(p) - b.y)
    if (p !== direct && dist >= g.splash) continue
    const part = hitPart(p, b),
      hit = damage(p, part, g, b.power * (p === direct ? 1 : 0.72 * (1 - dist / g.splash)))
    if (w.drill) {
      w.drill.hits++
      w.drill.damage += hit
    }
    p.attacker = b.owner
    if (!p.hp && source && !w.drill) {
      source.kills++
      source.crowns = gold(source) + 100
      reward(source, [65, 55, 12])
    }
    w.events.push({
      type: 'hit',
      id: p.id,
      by: b.owner,
      hit,
      part,
      mat: p.armor[part],
      kill: !p.hp,
      x: b.x,
      y: b.y,
      z: b.z,
    })
  }
}
function advance(w, b, dt) {
  dt = Math.min(dt, b.life)
  if (dt <= 0) return b.life > 0
  b.life -= dt
  const gravity = guns[b.kind].gravity
  const speed = Math.hypot(b.vx, b.vy, b.vz)
  const n = Math.max(1, Math.ceil((dt * (speed + gravity * dt)) / 1.15)),
    h = dt / n
  const ray = {}
  for (let i = 0; i < n; i++) {
    const vy = b.vy - 0.5 * gravity * h
    const velocity = Math.hypot(b.vx, vy, b.vz)
    const length = velocity * h
    if (!length) continue
    ray.x = b.vx / velocity
    ray.y = vy / velocity
    ray.z = b.vz / velocity
    b.vy -= gravity * h
    let first = Infinity,
      victim
    for (const p of w.actors) {
      if (!p.hp || p.id === b.owner || distance(p, b) > 5.55 * scale(p) + length) continue
      const t = crossHull(b, ray, p, deck(p), scale(p), length)
      if (t < first) {
        first = t
        victim = p
      }
    }
    // Resolve the first surface along the shortened segment, including
    // cover directly in front of a hull at the end of a long frame.
    const contact = obstruction(b, ray, Math.min(length, first))
    if (victim || contact !== Infinity) {
      if (contact <= first) {
        first = contact
        victim = undefined
      }

      b.x += ray.x * first
      b.y += ray.y * first
      b.z += ray.z * first
      impact(w, b, victim)
      return false
    }
    b.x += b.vx * h
    b.y += vy * h
    b.z += b.vz * h
  }
  return b.life > 0
}
export function step(w, inputs, dt) {
  w.time += dt
  if (w.drill) {
    const target = w.actors[1]
    if (!target.hp && w.time - w.drill.down > 1.35) {
      delete w.drill.down
      target.hp = 470
      target.wear.fill(0)
      target.attacker = 0
    }
  }
  for (const p of w.actors) if (p.hp) updateWalker(w, p, p.bot ? ai(w, p, dt) : inputs[p.id] || {}, dt)
  w.shots = w.shots.filter((b) => advance(w, b, dt))
  if (w.drill && !w.actors[1].hp) w.drill.down ??= w.time
}
