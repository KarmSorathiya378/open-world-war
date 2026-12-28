import test from 'node:test'
import assert from 'node:assert/strict'
import { world, actor, action, step, damage, hitPart, buy, guns, deck } from '../src/game.js'
import { offset } from '../src/land.js'
function run(w, t, input = {}) {
  for (let j = 0; j < Math.round(t * 60); j++) step(w, { 1: input }, 1 / 60)
}
test('walker folds over time, braces, then stands before driving', () => {
  const w = world(),
    p = w.actors[0]
  action(w, p, ['sit'])
  run(w, 1.7, { go: 1 })
  assert.ok(Math.abs(p.lift - 0.5) < 0.01)
  action(w, p, ['sit'])
  run(w, 1.8, { go: 1 })
  assert.equal(p.lift, 0)
  assert.equal(p.z, 0)
  action(w, p, ['sit'])
  run(w, 3, { go: 1 })
  assert.equal(p.z, 0)
  run(w, 1, { go: 1 })
  assert.ok(p.z < -1)
})
test('steel resists rotary rounds, penetration reduces armor benefit, and seating braces', () => {
  const p = actor(1)
  assert.ok(damage(p, 0, guns[1], 100) > damage(p, 1, guns[1], 100))
  assert.ok(damage(p, 1, guns[3], 100) > damage(p, 1, guns[1], 100))
  const m = actor(2)
  m.lift = 0
  assert.equal(damage(m, 0, guns[1], 100), 74)
})
test('part selection follows house orientation', () => {
  const p = actor(1)
  p.yaw = 1.4
  for (const [i, [x, z]] of [
    [0, -3],
    [3, 0],
    [0, 3],
    [-3, 0],
  ].entries()) {
    const pt = offset(p, x, z)
    assert.equal(hitPart(p, { ...pt, y: deck(p) }), i)
    assert.equal(hitPart(p, { ...pt, y: deck(p) - 1 }), 4)
  }
})
test('armor and upgrades consume stock once, reject invalid orders, swap loaded modules', () => {
  const p = actor(1)
  assert.ok(buy(p, 'armor', 0, 2))
  const remaining = p.stash.slice()
  assert.equal(buy(p, 'armor', 0, 2), false)
  assert.deepEqual(p.stash, remaining)
  assert.equal(buy(p, 'armor', -1, 2), false)
  assert.ok(buy(p, 'mount', 0, 2))
  assert.deepEqual(p.weapons, [2, 1, 0])
  assert.deepEqual(p.ammo, [6, 60, 5])
  p.stash = [0, 0, 0]
  assert.equal(buy(p, 'gun', 0), false)
})
test('a shot crosses multiple frames, strikes a panel, awards a kill, and reloads', () => {
  const w = world(true),
    p = actor(1),
    q = actor(2, 0, -25)
  w.actors = [p, q]
  q.hp = 15
  p.ammo[0] = 1
  run(w, 1 / 60, { fire: true, x: 0, y: deck(q) + 1, z: q.z })
  assert.equal(w.shots.length, 1)
  assert.equal(q.hp, 15)
  run(w, 0.4)
  assert.equal(q.hp, 0)
  assert.equal(p.kills, 1)
  assert.ok(p.reload[0] > 0)
  run(w, 4)
  assert.equal(p.ammo[0], 5)
})
test('cache pickup has a cooldown, world generation repeats and bots retaliate', () => {
  const w = world(),
    p = w.actors[0]
  assert.deepEqual(w.chests, world().chests)
  Object.assign(p, { x: w.chests[0].x, z: w.chests[0].z })
  run(w, 2)
  assert.equal(p.loot, 1)
  assert.equal(p.stash[0], 165)
  w.active = true
  run(w, 7)
  assert.ok(w.events.some((e) => e.type === 'fire' && e.owner !== 1))
})
test('destroyed leg assembly slows travel and repair restores it', () => {
  const w = world(),
    p = w.actors[0]
  p.wear[4] = 100
  run(w, 1, { go: 1 })
  assert.ok(p.vel < 4)
  assert.ok(buy(p, 'repair'))
  run(w, 1, { go: 1 })
  assert.ok(p.vel > 5)
})
test('a windmill blocks entry and incoming fire but a round above the roof can pass', () => {
  const w = world(true),
    p = actor(1, 22, -114)
  w.actors = [p]
  const shell = { owner: 1, x: 22, z: -119, y: 18, vx: 0, vy: 0, vz: -118, kind: 0, life: 2, power: 92 }
  w.shots.push(shell, { ...shell, y: 36 })
  run(w, 0.08)
  assert.equal(w.shots.length, 1)
  const elapsed = 5 / 60
  assert.ok(Math.abs(w.shots[0].y - (36 - 0.5 * 9.81 * elapsed ** 2)) < 1e-9)
  assert.ok(Math.abs(w.shots[0].vy + 9.81 * elapsed) < 1e-9)
  run(w, 2, { go: 1 })
  assert.ok(p.z > -118)
})
test('all home decorations can be fitted, removed and retained without a second charge', () => {
  const p = actor(1)
  for (let i = 0; i < 4; i++) {
    if (!p.owned[i]) assert.ok(buy(p, 'decor', i))
    const wallet = p.stash.slice(),
      original = p.decor[i]
    assert.ok(buy(p, 'decor', i))
    assert.notEqual(p.decor[i], original)
    assert.ok(buy(p, 'decor', i))
    assert.deepEqual(p.stash, wallet)
  }
})
