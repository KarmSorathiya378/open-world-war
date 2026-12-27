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

export const guns = [
  {
    name: 'Siege cannon',
    power: 92,
    cycle: 1.18,
    clip: 5,
    reload: 3.4,
    speed: 118,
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
export const maxHP = 1000
export const slots = [
  [0, -1.7, 5.5],
  [3.11, -0.65, 1.34],
  [-3.11, -0.65, 1.34],
]
export const deck = (p) => height(p.x, p.z) + 1.14 + 3.03 * ease(0, 1, p.lift)
export function muzzle(p) {
  const [x, z, y] = slots[p.slot],
    m = offset(p, x, z)
  return { ...m, y: deck(p) + y + 0.25 }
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
    wear: [0, 0, 0, 0, 0],
    armor: [0, 2, 0, 2, 2],
    weapons: [0, 1, 2],
    levels: [0, 0, 0, 0],
    drive: 0,
    decor: [true, true, true, false],
    owned: [true, true, true, false],
    stash: [120, 85, 18],
    kills: 0,
    loot: 0,
    rail: false,
    ammo: [5, 60, 6],
    reload: [0, 0, 0],
    cool: 0,
    attacker: 0,
  }
}
export function world(multiplayer = false) {
  const r = rng(947),
    chests = []
  for (let i = 0; i < 63; i++) {
    const z = i === 0 ? -42 : i < 11 ? (i - 5.5) * 62 : (r() - 0.5) * 680,
      x = i === 0 ? road(z) + 16 : i < 11 ? road(z) + (i % 2 ? -5 : 5) : (r() - 0.5) * 640
    if (height(x, z) > 0.3 && Math.hypot(x, z) < radius) chests.push({ x, z, ready: 0 })
  }
  const actors = []
  if (!multiplayer) {
    actors.push(actor(1))
    for (const [x, z] of [
      [road(-105), -105],
      [104, -54],
      [70, 146],
      [-94, 175],
      [-55, -252],
    ]) {
      const b = actor(actors.length + 1, x, z, true)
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
        for (const a of [p.weapons, p.ammo, p.reload]) [a[i], a[old]] = [a[old], a[i]]
      } else {
        p.weapons[i] = j
        p.ammo[i] = 0
        p.reload[i] = guns[j].reload
      }
      return true
    }
    case 'drive':
      return p.drive < 3 && pay(prices.drive, () => p.drive++)
    case 'repair':
      return (
        (p.hp < maxHP || p.wear.some(Boolean)) &&
        pay(prices.repair, () => {
          p.hp = Math.min(maxHP, p.hp + 320)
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
  if (!p || p.hp <= 0 || !Array.isArray(a)) return
  const [op, i, j, k] = a
  if (op === 'sit' && (p.lift === 0 || p.lift === 1)) {
    p.sit = !p.sit
    p.vel = 0
  }
  if (op === 'slot' && valid(i, 3)) p.slot = i
  if (op === 'buy') return buy(p, i, j, k)
  if (op === 'reload' && !p.reload[p.slot]) {
    const g = guns[p.weapons[p.slot]]
    if (p.ammo[p.slot] < g.clip) p.reload[p.slot] = g.reload
  }
}
function ai(w, p) {
  const u = w.actors[0],
    d = distance(p, u)
  if (!w.active || u.hp <= 0 || (!p.attacker && d > 85)) return {}
  const t = heading(p, u),
    phase = w.time * 0.72 + p.id
  return {
    turn: clamp(wrap(t - p.yaw) * 2, -1, 1),
    go: d > 46 ? 0.52 : 0,
    x: u.x + Math.sin(phase) * 3.9,
    z: u.z + Math.cos(phase) * 4,
    y: deck(u) + 0.5 + 2 * Math.sin(phase * 1.5),
    fire: d < 130 && Math.sin(phase * 0.83) > 0.1,
  }
}
function updateWalker(w, p, input, dt) {
  const { go = 0, turn = 0, x, y, z, fast = false, fire = false } = input
  p.lift = clamp(p.lift + ((p.sit ? -1 : 1) * dt) / 3.4)
  const mobile = p.lift === 1 && !p.sit
  p.turn = mobile ? clamp(turn, -1, 1) * 1.12 : 0
  p.yaw = wrap(p.yaw + dt * p.turn)
  const speed = (fast ? 10 : 6.2) * (1 + 0.15 * p.drive) * (p.wear[4] === 100 ? 0.52 : 1)
  p.vel = mobile ? mix(p.vel, clamp(go, -1, 1) * speed, 1 - Math.exp(-dt * 4)) : 0
  const next = offset(p, 0, -p.vel * dt)
  const obstacle = blocked(next, 3.05)
  if (
    (!obstacle || distance(next, obstacle) > distance(p, obstacle)) &&
    Math.hypot(next.x, next.z) < radius &&
    height(next.x, next.z) > -0.5 &&
    !w.actors.some(
      (o) => p !== o && o.hp > 0 && distance(next, o) < 7 && distance(next, o) < distance(p, o),
    )
  ) {
    p.x = next.x
    p.z = next.z
  } else p.vel = 0
  for (let i = 0; i < 3; i++)
    if (p.reload[i]) {
      p.reload[i] = Math.max(0, p.reload[i] - dt)
      if (!p.reload[i]) p.ammo[i] = guns[p.weapons[i]].clip
    }
  p.cool = Math.max(0, p.cool - dt)
  const m = muzzle(p),
    s = p.slot,
    kind = p.weapons[s],
    g = guns[kind]
  if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
    p.aim = heading(m, { x, z })
    p.pitch = clamp(Math.atan2(y - m.y, Math.max(0.01, distance(m, { x, z }))), -1.25, 1.2)
  } else {
    p.aim = p.yaw
    p.pitch = 0
  }
  if (fire && !p.cool && !p.reload[s] && p.ammo[s]) {
    const v = g.speed,
      c = Math.cos(p.pitch) * v
    const shot = {
      ...m,
      kind,
      owner: p.id,
      vx: c * Math.sin(p.aim),
      vy: v * Math.sin(p.pitch),
      vz: -c * Math.cos(p.aim),
      life: 3.6,
      power: g.power * (1 + p.levels[kind] * 0.22) * (p.bot ? 0.29 : 1),
    }
    w.shots.push(shot)
    w.events.push({ type: 'fire', ...shot })
    p.cool = g.cycle * (p.bot ? 2.3 : 1)
    if (--p.ammo[s] === 0) p.reload[s] = g.reload
  }
  if (!p.bot)
    for (const box of w.chests)
      if (box.ready <= w.time && distance(box, p) < 6.6) {
        box.ready = w.time + 95
        p.loot++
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
    p.attacker = b.owner
    if (!p.hp && source) {
      source.kills++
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
  b.life -= dt
  // Substep fast rounds so even a low frame rate can't skip through a wall.
  const n = Math.ceil((dt * guns[b.kind].speed) / 1.15)
  for (let i = 0; i < n; i++) {
    b.x += (b.vx * dt) / n
    b.y += (b.vy * dt) / n
    b.z += (b.vz * dt) / n
    for (const p of w.actors) {
      if (!p.hp || p.id === b.owner || distance(p, b) > 4.7) continue
      const h = b.y - deck(p)
      if (h < -0.5 - p.lift * 3.65 || h > 5.95) continue
      const dx = b.x - p.x,
        dz = b.z - p.z,
        c = Math.cos(p.yaw),
        s = Math.sin(p.yaw)
      const x = Math.abs(dx * c + dz * s),
        z = Math.abs(dz * c - dx * s)
      if (h < -0.48 ? x < 1.75 || z < 0.9 || x > 4.2 || z > 3.6 : x > 3.32 || z > 3.3) continue
      impact(w, b, p)
      return false
    }
    if (b.y <= Math.max(0, height(b.x, b.z)) || blocked(b)) {
      impact(w, b)
      return false
    }
  }
  return b.life > 0
}
export function step(w, inputs, dt) {
  w.time += dt
  for (const p of w.actors) if (p.hp) updateWalker(w, p, p.bot ? ai(w, p) : inputs[p.id] || {}, dt)
  w.shots = w.shots.filter((b) => advance(w, b, dt))
}
