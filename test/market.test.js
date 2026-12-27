import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, action, hull, powerFor, reloadTime, guns, step } from '../src/game.js'
import { markets, marketNear, blocked, height } from '../src/land.js'
import { doJob, expedition, person } from '../src/crew.js'
import { goods, gold } from '../src/trade.js'

test('All six markets have a usable approach and a solid counter', () => {
  assert.equal(markets.length, 6)
  for (const m of markets) {
    const point = (d) => ({
      x: m.x + Math.sin(m.angle) * d,
      z: m.z + Math.cos(m.angle) * d,
      y: m.y + 3,
    })
    assert.equal(marketNear(point(22)), m)
    assert.equal(marketNear(point(25)), undefined)
    assert.ok(blocked(point(0)))
    assert.equal(blocked(point(12), 5), null)
    const { x, z } = point(12)
    assert.ok(height(x, z) > 0.1)
  }
})
test('House upgrades are checked against currency, distance, actor state and ownership', () => {
  const p = actor(1)
  const buy = (id) => action({}, p, ['trade', id])
  assert.ok(buy('frame'))
  assert.equal(gold(p), 100)
  assert.equal(hull(p), 1200)
  assert.equal(p.hp, hull(p))
  for (const id of ['frame', 'breech', '__proto__', 'refit', null]) assert.equal(buy(id), false)
  assert.equal(p.crowns, 100)
  p.x = 88
  assert.equal(buy('garden'), false)
  p.x = 0
  p.wear[2] = 76
  p.hp -= 100
  assert.ok(buy('refit'))
  assert.equal(p.hp, hull(p))
  assert.equal(p.wear[2], 0)
  assert.equal(p.crowns, 0)
  p.hp = 0
  p.crowns = 100
  assert.ok(!buy('garden'))
})
test('Crew members browse and only the captain may spend shared crowns', () => {
  const w = expedition(2),
    p = w.actors[0],
    member = person(2)
  w.crew.push(member)
  assert.equal(doJob(w, member, ['trade', 'frame']), false)
  assert.equal(p.crowns, 240)
  assert.ok(doJob(w, w.crew[0], ['trade', 'frame']))
  assert.equal(hull(p), 1950)
  assert.equal(p.hp, 1950)
  assert.equal(p.crowns, 100)
})
test('All catalogue entries work on older saves. Permanent purchases cannot be repeated', () => {
  const p = actor(1)
  delete p.crowns
  delete p.fittings
  assert.equal(gold(p), 240)
  assert.ok(action({}, p, ['trade', 'garden']))
  assert.equal(gold(p), 175)
  assert.deepEqual(p.fittings, ['garden'])
  const q = actor(1)
  const ammo = q.reserve.slice()
  q.hp -= 80
  q.crowns = 5000
  for (const g of goods) {
    const before = q.crowns
    assert.ok(action({}, q, ['trade', g.id]), g.id)
    assert.equal(q.crowns, before - g.price)
    if (!g.repeat) assert.equal(action({}, q, ['trade', g.id]), false)
  }
  assert.equal(q.hp, 1200)
  assert.equal(q.rail, true)
  assert.equal(powerFor(q, 0), guns[0].power * 1.12)
  assert.equal(reloadTime(q, guns[0]), guns[0].reload * 0.8)
  assert.deepEqual(
    q.reserve,
    ammo.map((v, i) => v + guns[i].clip * 2),
  )
  assert.equal(q.food, 9)
  assert.deepEqual(q.stash, [190, 130, 26])
})
test('A salvage winch reaches the next crate and rewards it exactly once', () => {
  const w = expedition(),
    p = w.actors[0]
  w.chests = [{ x: 9, z: 0, ready: 0 }]
  step(w, {}, 1 / 60)
  assert.equal(p.crowns, 240)
  action(w, p, ['trade', 'winch'])
  for (let i = 0; i < 20; i++) step(w, {}, 1 / 60)
  assert.equal(p.crowns, 190)
})
