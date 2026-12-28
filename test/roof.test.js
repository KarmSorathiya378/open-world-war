import test from 'node:test'
import assert from 'node:assert/strict'
import { crewInput, expedition, practice, doJob, person, nearby } from '../src/crew.js'
import { climbing, aloft, walkTick, obstructionAt, settle } from '../src/deck.js'
import { deck, scale, step, muzzle, firingSolution } from '../src/game.js'
import { checkpoint, restore, preferences } from '../src/save.js'
import { boomFraction, dampBoom } from '../src/boom.js'
import { MotionBuffer } from '../src/motion.js'

const walk = (w, m, n = 1) => {
  for (let i = 0; i < n; i++) step(w, { 1: crewInput(w, { 1: m }, 0.025) }, 0.025)
}
function board(w) {
  const u = w.crew[0]
  assert.ok(doJob(w, u, ['seat', 'walk']))
  walk(w, { go: -1 }, 64)
  assert.equal(nearby(u)?.id, 'ladder')
  assert.ok(doJob(w, u, ['ladder']))
  walk(w, { go: 1 }, 100)
  assert.ok(aloft(u))
  assert.ok(!climbing(u))
  walk(w, { go: 1 }, 45)
  assert.equal(nearby(u)?.id, 'gun0')
  assert.ok(doJob(w, u, ['seat', 'gun0']))
}
test('All three houses support a round trip, physical ring access, reload and safe release', () => {
  for (const size of [0, 1, 2]) {
    const w = practice(size, true),
      p = w.actors[0],
      u = w.crew[0]
    assert.deepEqual(p.weapons, [1, 0, 2])
    assert.equal(doJob(w, u, ['seat', 'gun0']), false)
    assert.equal(doJob(w, u, ['slot', 0]), false)
    assert.ok(doJob(w, u, ['take', 1]))
    p.slot = 0
    walk(w, { fire: true, x: 0, y: 9, z: -42 }, 12)
    assert.equal(p.ammo[0], 60)
    board(w)
    assert.equal(doJob(w, u, ['buy', 'mount', 1, 1]), false)
    const eye = muzzle(p, 0)
    walk(w, { fire: true, x: eye.x, y: eye.y, z: eye.z - 55 }, 27)
    assert.ok(w.drill.shots >= 5)
    assert.equal(p.ammo[0], 60 - w.drill.shots)
    assert.ok(doJob(w, u, ['equip', 1]))
    walk(w, {}, 125)
    assert.equal(p.ammo[0], 60)
    assert.equal(u.pack.length, 0)
    assert.ok(doJob(w, u, ['seat', 'walk']))
    assert.equal(doJob(w, u, ['seat', 'helm']), false)
    walk(w, { go: -1 }, 55)
    assert.ok(doJob(w, u, ['ladder']))
    walk(w, { go: -1 }, 100)
    assert.ok(!aloft(u) && !climbing(u))
    walk(w, { go: 1 }, 64)
    assert.equal(nearby(u).id, 'helm')
    assert.ok(doJob(w, u, ['seat', 'helm']))
    assert.equal(p.hatch, 0)
  }
})
test('The ladder has one occupant, respects both endpoints and recovers an interrupted save', () => {
  const w = expedition(0, true),
    u = w.crew[0],
    v = person(2)
  doJob(w, u, ['seat', 'walk'])
  assert.equal(doJob(w, u, ['ladder']), false)
  u.z = v.z = 1.05
  w.crew.push(v)
  assert.ok(doJob(w, u, ['ladder']))
  assert.equal(doJob(w, v, ['ladder']), false)
  assert.equal(doJob(w, u, ['seat', 'gun1']), false)
  walk(w, { go: 1 }, 49)
  assert.ok(u.climb > 0.2 && u.climb < 0.5)
  assert.equal(w.actors[0].hatch, 1)
  w.crew.pop()
  const restored = restore(checkpoint(w))
  assert.ok(!climbing(restored.crew[0]) && !aloft(restored.crew[0]))
  assert.equal(restored.actors[0].hatch, 0)
  walk(w, { go: -1 }, 10)
  assert.ok(u.climb < 0.35)
  assert.ok(doJob(w, u, ['cancelClimb']))
  assert.ok(doJob(w, u, ['ladder']))
  walk(w, { go: 1 }, 80)
  assert.ok(aloft(restore(checkpoint(w)).crew[0]))
  walk(w, {}, 410)
  assert.ok(!climbing(u))
})
test('Walking rotates with gaze, diagonal speed is bounded, jump and crouch settle at several tick rates', () => {
  for (const rate of [30, 60, 120]) {
    for (const [turn, go, angle] of [
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, Math.PI / 2],
    ]) {
      const u = person(1)
      Object.assign(u, { seat: 'walk', z: 0 })
      for (let n = 0; n < rate * 0.3; n++) walkTick(u, { turn, go, look: angle }, 1.52, 1 / rate)
      assert.ok(Math.abs(Math.hypot(u.dx, u.dz) * 1.52 - 2.85) < 0.03)
      assert.ok(u.x > 0)
      if (angle) assert.ok(Math.abs(u.z) < 1e-6)
      let max = 0
      for (let n = 0; n < rate; n++) {
        walkTick(u, { jump: true }, 1.52, 1 / rate)
        max = Math.max(max, u.jumpY)
      }
      assert.ok(max > 0.5 && max < 0.55)
      assert.equal(u.jumpY, 0)
      for (let n = 0; n < rate; n++) walkTick(u, { duck: true }, 1.52, 1 / rate)
      assert.ok(u.duck > 0.98)
    }
  }
})
test('Crab steps keep the helm bearing, vacant helms brake, and crossing a deck change never interpolates through the lid', () => {
  const w = expedition(),
    p = w.actors[0],
    u = w.crew[0]
  walk(w, { turn: 1, crab: true }, 20)
  assert.ok(p.x > 0.7)
  assert.equal(p.yaw, 0)
  walk(w, { go: 1 }, 15)
  doJob(w, u, ['seat', 'walk'])
  walk(w, {}, 23)
  assert.ok(p.braking && p.vel < 0.03)
  const buffer = new MotionBuffer()
  buffer.receive(structuredClone(w), 0)
  settle(u, true)
  w.time += 0.05
  buffer.receive(w, 50)
  buffer.draw(w, 55)
  assert.equal(u.z, 0.49)
})
test('Shoulder boom retracts at the bulkhead, respects the ceiling and eases back into clear space', () => {
  const start = { x: 1.45, y: 1.5, z: 0 }
  const f = boomFraction(start, { x: 1.45, y: 1.6, z: 2 }, 1.18, false)
  assert.ok(f > 0 && f < 0.4)
  assert.equal(dampBoom(1, f, 0.016), f)
  assert.ok(dampBoom(f, 1, 0.016) > f && dampBoom(f, 1, 0.016) < 1)
  assert.equal(boomFraction({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 1.6, z: 1 }, 1.18, false), 1)
  assert.ok(boomFraction(start, { ...start, y: 3.5 }, 1.18, false) < 0.7)
  assert.equal(preferences('{"fov":1000,"freeLook":"bad"}').fov, 70)
})
test('Roof gun checks muzzle height, chimney, hatch, crew, slew and blocked fire without spending ammo', () => {
  const w = practice(0, true),
    p = w.actors[0]
  board(w)
  walk(w, {}, 1)
  const sz = scale(p),
    az = Math.atan2(-1.39, -2.27)
  assert.match(obstructionAt(p, az, 0, sz), /Chimney/)
  assert.equal(obstructionAt(p, az, 1, sz), '')
  assert.match(obstructionAt(p, 0, -0.32, sz), /Elevation/)
  assert.match(obstructionAt(p, Math.PI, -0.19, sz), /rail/)
  p.hatch = 1
  assert.match(obstructionAt(p, Math.PI, 0, sz), /Hatch/)
  p.hatch = 0
  p.roofCrew = [[1, -1.7]]
  assert.match(obstructionAt(p, Math.PI / 2, 0, sz), /Crew/)
  p.roofCrew = []
  const m = muzzle(p, 0)
  const point = { x: m.x + Math.sin(az) * 55, y: m.y, z: m.z - Math.cos(az) * 55, fire: true }
  assert.ok(firingSolution(p, 0, point).blockedArc)
  walk(w, point, 65)
  assert.equal(p.ammo[0], 60)
  assert.equal(p.delays[0], 0)
  const clear = { x: 60, y: deck(p) + 5.75, z: m.z, fire: true }
  walk(w, clear)
  assert.equal(p.ammo[0], 60)
  walk(w, clear, 92)
  assert.ok(p.ammo[0] < 60)
  assert.ok(w.events.find((e) => e.type === 'fire').x > m.x + 2)
})

test('Side guns accept the exact stop across yaw wrap and block the next fraction of a degree', () => {
  const p = practice(0, true).actors[0]
  for (const yaw of [0, Math.PI - 0.01, -Math.PI + 0.01]) {
    p.yaw = yaw
    for (const slot of [1, 2]) {
      const m = muzzle(p, slot)
      const beam = yaw + ((slot === 1 ? 1 : -1) * Math.PI) / 2
      const limit = ((slot === 1 ? 60 : 35) * Math.PI) / 180
      for (const sign of [-1, 1]) {
        for (const beyond of [0, 1e-6]) {
          const angle = beam + sign * (limit + beyond)
          const target = { x: m.x + 60 * Math.sin(angle), y: m.y, z: m.z - 60 * Math.cos(angle) }
          assert.equal(firingSolution(p, slot, target).blockedArc, beyond > 0)
        }
      }
    }
  }
})

test('Access stays on the correct side of the hatch and only one gunner can claim the ring', () => {
  const w = expedition(0, true)
  const u = w.crew[0]
  board(w)
  const second = person(2)
  w.crew.push(second)
  settle(second, true)
  Object.assign(second, { x: 0.73, z: 2.15 })
  assert.equal(doJob(w, second, ['ladder']), false)
  Object.assign(second, { x: 0.4, z: -0.8 })
  assert.equal(doJob(w, second, ['seat', 'gun0']), false)
  assert.ok(doJob(w, u, ['seat', 'walk']))
  assert.ok(doJob(w, second, ['seat', 'gun0']))
  assert.equal(doJob(w, second, ['seat', 'helm']), false)
})

test('Checkpoint recovery rejects invalid decks, out-of-range climbs and seated climbers', () => {
  const data = JSON.parse(checkpoint(expedition()))
  const u = data.world.crew[0]
  u.climb = 0.3
  assert.equal(restore(JSON.stringify(data)), null)
  u.seat = 'walk'
  u.climb = 1.1
  assert.equal(restore(JSON.stringify(data)), null)
  delete u.climb
  u.deck = 'tower'
  assert.equal(restore(JSON.stringify(data)), null)
})

test('A dismount clears the grips and the shoulder camera can pull away without crossing the gun', () => {
  for (const size of [0, 1, 2]) {
    const w = practice(size, true)
    board(w)
    const u = w.crew[0],
      sz = scale(w.actors[0])
    const grip = u.z * sz
    assert.ok(doJob(w, u, ['seat', 'walk']))
    assert.ok(u.z * sz - grip > 0.45)
    for (const z of [grip, u.z * sz, -0.91 * sz]) {
      const start = { x: 0, y: 1.49, z }
      assert.equal(boomFraction(start, { ...start, z: z + 3.1 }, sz, true), 1)
      assert.ok(boomFraction(start, { ...start, z: z - 3.1 }, sz, true) < 0.35)
    }
  }
})
