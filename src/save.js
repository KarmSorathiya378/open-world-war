import { aloft, climbing, ring, settle } from './deck.js'
import { validPack } from './crew.js'
import { expandCaches, guns, hull } from './game.js'
import { paints, unlocked } from './dispatch.js'
import { villages } from './routes.js'
import { goods } from './trade.js'
import { radius } from './land.js'
import { dayModes, weatherModes } from './climate.js'

export const saveKey = 'oww:solo:2'
export const settingsKey = 'oww:settings'
export const sensitivities = [0.65, 1, 1.5]

export function preferences(raw) {
  const state = {
    quality: 1,
    sound: true,
    daytime: 'cycle',
    weather: 'auto',
    sensitivity: 1,
    steady: false,
    walkView: 'person',
    freeLook: true,
    fov: 70,
    invert: false,
    aimSensitivity: 1,
    adaptive: true,
    cap: 0,
  }
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return state
  }
  if (!data) return state
  if (data.walkView === 'eyes') state.walkView = 'eyes'
  if ([0, 1, 2].includes(data.quality)) state.quality = data.quality
  if ([0, 30, 60].includes(data.cap)) state.cap = data.cap
  if ([60, 70, 80].includes(data.fov)) state.fov = data.fov
  if (sensitivities.includes(data.aimSensitivity)) state.aimSensitivity = data.aimSensitivity
  if (sensitivities.includes(data.sensitivity)) state.sensitivity = data.sensitivity
  if (dayModes.includes(data.daytime)) state.daytime = data.daytime
  if (data.sunset === true) state.daytime = 'sunset'
  if (weatherModes.includes(data.weather)) state.weather = data.weather
  for (const key of ['sound', 'steady', 'adaptive', 'freeLook', 'invert'])
    if (typeof data[key] === 'boolean') state[key] = data[key]
  return state
}

const count = (n) => Number.isSafeInteger(n) && n >= 0
const positive = (n) => Number.isFinite(n) && n >= 0
const flag = (b) => typeof b === 'boolean'
const index = (length) => (n) => count(n) && n < length
const list = (a, length, check) => Array.isArray(a) && a.length === length && a.every(check)
const unique = (a, check) => Array.isArray(a) && a.every(check) && a.length === new Set(a).size
const position = (v) =>
  v && Number.isFinite(v.x) && Number.isFinite(v.z) && Math.hypot(v.x, v.z) <= radius
function validActor(p, i) {
  if (!position(p) || p.id !== i + 1 || p.bot !== i > 0) return false
  // Fields introduced after the first version-2 checkpoint.
  p.delivered ??= []
  p.job ??= -1
  p.paint ??= 0
  p.fittings ??= []
  p.crowns ??= 240
  p.braking = false
  p.sideSpeed = 0
  return (
    index(3)(p.slot) &&
    index(3)(p.size) &&
    flag(p.sit) &&
    flag(p.rail) &&
    [p.vel, p.turn, p.yaw, p.pitch, p.aim].every(Number.isFinite) &&
    positive(p.lift) &&
    p.lift <= 1 &&
    positive(p.boost) &&
    [p.food, p.crowns, p.kills, p.loot, p.hp].every(count) &&
    unique(p.fittings, (id) => goods.some((g) => g.id === id && !g.repeat)) &&
    p.hp <= hull(p) &&
    (i > 0 || p.hp > 0) &&
    list(p.armor, 5, index(4)) &&
    list(p.wear, 5, (n) => positive(n) && n <= 100) &&
    list(p.stash, 3, count) &&
    list(p.reserve, 4, count) &&
    list(p.levels, 4, index(4)) &&
    index(4)(p.drive) &&
    list(p.decor, 4, flag) &&
    list(p.owned, 4, flag) &&
    list(p.weapons, 3, index(4)) &&
    new Set(p.weapons).size === 3 &&
    list(p.ammo, 3, (n, j) => count(n) && n <= guns[p.weapons[j]].clip) &&
    list(p.reload, 3, positive) &&
    list(p.delays, 3, positive) &&
    list(p.bearings, 3, (b) => b === null || list(b, 2, Number.isFinite)) &&
    unique(p.delivered, index(villages.length)) &&
    !p.delivered.includes(p.job) &&
    (p.job === -1 || index(villages.length)(p.job)) &&
    index(paints.length)(p.paint) &&
    unlocked(p, paints[p.paint])
  )
}

// Parse into a fresh object. Never write a partially validated world back to storage.
export function restore(raw) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (data?.version !== 2) return null
  const w = data.world
  if (
    !w ||
    w.drill ||
    w.multiplayer ||
    w.lobby ||
    w.duel ||
    !positive(w.time) ||
    !list(w.actors, 9, validActor) ||
    !list(
      w.crew,
      1,
      (u) =>
        position(u) &&
        u.id === 1 &&
        validPack(u.pack === undefined ? [] : u.pack) &&
        Number.isFinite(u.look) &&
        (u.deck === undefined || u.deck === 'cabin' || u.deck === 'roof') &&
        (u.climb === undefined || (u.seat === 'walk' && positive(u.climb) && u.climb <= 1)) &&
        ['walk', 'helm', 'gun0', 'gun1', 'gun2'].includes(u.seat),
    ) ||
    !Array.isArray(w.chests) ||
    ![150, 252].includes(w.chests.length) ||
    !w.chests.every((c) => position(c) && positive(c.ready))
  )
    return null
  const u = w.crew[0],
    p = w.actors[0]
  if (climbing(u)) {
    u.seat = 'walk'
    settle(u, u.climb >= 0.5)
  } else if (aloft(u)) {
    if (!['walk', 'gun0'].includes(u.seat) || Math.abs(u.x) > 1.36 || Math.abs(u.z) > 2.23) return null
  } else if (u.seat === 'gun0' && ring(p)) {
    u.seat = 'walk'
    settle(u, false)
  }
  u.jumpY = u.vy = u.land = u.duck = 0
  delete u.climb
  p.hatch = 0
  p.roofCrew = []
  delete p.traverse
  w.crew[0].pack ??= []
  w.crew[0].dx = w.crew[0].dz = 0
  w.crew[0].walking = false
  expandCaches(w.chests)
  if (w.chests.length !== 252) return null
  return { ...w, shots: [], events: [], active: false, multiplayer: false }
}

export function checkpoint(w) {
  return JSON.stringify({ version: 2, world: { ...w, events: [], shots: [] } })
}
