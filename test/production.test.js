import { heading, wrap, road, distance } from '../src/land.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { step, buy, guns, action } from '../src/game.js'
import { expedition, person, doJob } from '../src/crew.js'
import { restore, checkpoint, preferences } from '../src/save.js'
import { villages, routes } from '../src/routes.js'
import { paints, unlocked } from '../src/dispatch.js'

function run(w, seconds, cmd, hz = 40) {
  for (let i = 0; i < Math.round(seconds * hz); i++) step(w, { 1: cmd }, 1 / hz)
}
test('Helm ramps up, centers on release and brakes consistently at two tick rates', () => {
  const headings = []
  for (const hz of [40, 60]) {
    const w = expedition(),
      p = w.actors[0]
    run(w, 0.1, { turn: 1 }, hz)
    const tap = p.yaw
    assert.ok(p.turn > 0 && p.turn < 1)
    run(w, 0.9, { turn: 1 }, hz)
    assert.ok(p.yaw > 10 * tap)
    run(w, 0.5, {}, hz)
    assert.equal(p.turn, 0)
    headings.push(p.yaw)
    p.yaw = 0
    run(w, 1, { go: 1, fast: true }, hz)
    assert.ok(p.vel > 11)
    run(w, 0.025, { go: -1 }, hz)
    assert.ok(p.vel > 0)
    run(w, 1, { brake: true, go: 1, turn: 1 }, hz)
    assert.deepEqual([p.vel, p.turn, p.braking], [0, 0, true])
    run(w, 0.3, { go: -1 }, hz)
    assert.ok(p.vel < 0 && !p.braking)
  }
  assert.ok(Math.abs(headings[0] - headings[1]) < 0.01)
})
test('A fired or reloading gun takes its timers with it. Storage returns loaded rounds once', () => {
  const w = expedition(),
    p = w.actors[0]
  run(w, 0.025, { fire: true })
  const timer = p.delays[0]
  assert.equal(timer, guns[0].cycle)
  assert.ok(buy(p, 'mount', 1, 0))
  assert.equal(p.delays[1], timer)
  action(w, p, ['slot', 1])
  run(w, 0.1, { fire: true })
  assert.equal(p.ammo[1], 4)
  assert.ok(action(w, p, ['reload']))
  assert.equal(action(w, p, ['reload']), false)
  assert.ok(buy(p, 'mount', 2, 0))
  assert.equal(p.reload[2], guns[0].reload)
  const total = () => p.reserve.reduce((a, b) => a + b) + p.ammo.reduce((a, b) => a + b)
  const start = total()
  for (const kind of [3, 0, 3, 0]) {
    assert.ok(buy(p, 'mount', 2, kind))
    assert.equal(total(), start)
    run(w, 5, {})
    assert.equal(total(), start)
  }
})
test('All eight deliveries grant exactly 960 crowns, four finishes and no repeat payouts', () => {
  const w = expedition(),
    p = w.actors[0]
  for (const id of [-1, 8, 0.5, NaN, '0']) assert.equal(action(w, p, ['dispatch', id]), false)
  assert.equal(buy(p, 'paint', 4), false)
  for (const v of villages) {
    Object.assign(p, { x: 0, z: 0 })
    if (v.id) assert.equal(action(w, p, ['dispatch', v.id - 1]), false)
    assert.equal(action(w, p, ['dispatch', v.id]), true)
    assert.equal(action(w, p, ['dispatch', v.id]), false)
    Object.assign(p, { x: v.x, z: v.z })
    run(w, 0.1, {})
    assert.equal(p.job, -1)
    assert.equal(p.delivered.length, v.id + 1)
    assert.equal(p.crowns, 240 + 120 * (v.id + 1))
    assert.ok(buy(p, 'paint', 4 + Math.floor(v.id / 2)) || p.paint === 4 + Math.floor(v.id / 2))
    assert.equal(action(w, p, ['dispatch', 0]), false)
  }
  assert.equal(w.events.filter((e) => e.type === 'delivery').length, 8)
  assert.equal(w.events.filter((e) => e.reward).length, 4)
  assert.ok(paints.every((f) => unlocked(p, f)))
  assert.deepEqual(restore(checkpoint(w)).actors[0].delivered, p.delivered)
})
test('Captain-only cargo, cancellation, geographic checks and competitive restrictions', () => {
  const w = expedition(),
    p = w.actors[0],
    leader = w.crew[0],
    member = person(2)
  w.multiplayer = true
  assert.equal(action(w, p, ['dispatch', 0]), false)
  w.crew.push(member)
  w.lobby = { launched: true }
  assert.equal(doJob(w, member, ['dispatch', 0]), false)
  assert.equal(doJob(w, member, ['buy', 'paint', 1]), false)
  assert.ok(doJob(w, leader, ['dispatch', 0]))
  p.z = -620
  assert.equal(doJob(w, member, ['dispatch', -1]), false)
  assert.ok(doJob(w, leader, ['dispatch', -1]))
  assert.equal(doJob(w, leader, ['dispatch', 1]), false)
  assert.equal(p.crowns, 240)
  p.z = 0
  w.duel = {}
  assert.equal(doJob(w, leader, ['dispatch', 0]), false)
  delete w.duel
  p.hp = 0
  assert.equal(doJob(w, leader, ['dispatch', 0]), false)
})
test('Version 2 checkpoint migration retains inventory, reservations and cache cooldowns', () => {
  const w = expedition(1),
    p = w.actors[0]
  p.ammo[0] = 2
  p.delays[0] = 0.45
  w.chests.length = 150
  w.chests[0].ready = 55
  for (const a of w.actors) for (const key of ['paint', 'job', 'delivered', 'braking']) delete a[key]
  const copy = restore(checkpoint(w)),
    next = copy.actors[0]
  assert.equal(copy.chests.length, 252)
  assert.equal(copy.chests[0].ready, 55)
  assert.deepEqual(next.ammo, p.ammo)
  assert.deepEqual(next.reserve, p.reserve)
  assert.deepEqual(next.delays, p.delays)
  assert.deepEqual([next.paint, next.job, next.delivered], [0, -1, []])
  assert.ok(action(copy, next, ['dispatch', 3]))
  assert.ok(buy(next, 'paint', 2))
  const resumed = restore(checkpoint(copy)).actors[0]
  assert.deepEqual([resumed.job, resumed.paint], [3, 2])
})
test('Malformed saves and out-of-range preferences are rejected before rendering', () => {
  for (const value of [null, '{}', '{', 'null', '[]']) assert.equal(restore(value), null)
  const raw = checkpoint(expedition())
  for (const [key, value] of [
    ['x', null],
    ['slot', 5],
    ['delivered', [0, 0]],
    ['paint', 6],
    ['weapons', [3, 2, 77]],
    ['ammo', [-1, 0, 0]],
    ['stash', {}],
    ['hp', 0],
    ['job', 21],
    ['size', 4],
    ['fittings', ['bogus']],
  ]) {
    const data = JSON.parse(raw)
    data.world.actors[0][key] = value
    assert.equal(restore(JSON.stringify(data)), null, key)
  }
  assert.deepEqual(preferences('{"quality":9,"weather":"wind","sensitivity":-1}'), preferences(null))
  assert.equal(preferences('{"sunset":true}').daytime, 'sunset')
})

test('An Ironcrest can drive from Copperwind to every delivery using the main road and loop', () => {
  // No encounters or cache bonuses. Drive exclusively by steering and throttle
  // to check actual turning clearance, terrain collision and one payout.
  for (const v of villages) {
    const w = expedition(2)
    w.actors.length = 1
    w.chests = []
    const p = w.actors[0]
    assert.equal(action(w, p, ['dispatch', v.id]), true)
    const start = v.z < 0 ? villages[0] : villages[4],
      path = []
    for (let z = 0; Math.abs(z) < Math.abs(start.z); z += Math.sign(start.z) * 6)
      path.push({ x: road(z), z })
    const circle = routes[0].slice(0, -1)
    let i = circle.findIndex(([x, z]) => x === start.x && z === start.z)
    const dir = start.z * v.x > 0 ? -1 : 1
    for (let n = 0; n < circle.length; n++) {
      const [x, z] = circle[i]
      path.push({ x, z })
      if (v.x === x && v.z === z) break
      i = (i + dir + circle.length) % circle.length
    }
    for (const target of path) {
      let limit = 4000
      while (p.job !== -1 && distance(target, p) > 3 && --limit) {
        const error = wrap(heading(p, target) - p.yaw)
        const cmd = {
          turn: Math.max(-1, Math.min(1, error * 3)),
          go: Math.abs(error) < 0.6 ? 1 : 0,
          fast: Math.abs(error) < 0.2,
        }
        step(w, { 1: cmd }, 1 / 40)
      }
      assert.ok(limit, v.name + ' blocked near ' + p.x + ', ' + p.z)
    }
    assert.equal(p.job, -1, v.name)
    assert.equal(p.crowns, 360, v.name)
  }
})
