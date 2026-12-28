import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { actor, deck, fit, firingSolution, guns, step, world } from '../src/game.js'
import { flightTime, intercept, openArc } from '../src/aim.js'
import { height, blocked, distance } from '../src/land.js'
import { practice, expedition, crewInput, doJob } from '../src/crew.js'
import { checkpoint, restore, preferences } from '../src/save.js'
import { cadence } from '../src/performance.js'

test('Low arc arrives at an elevated or downhill aim point for every weapon', () => {
  const p = actor(1, 12, -20)
  for (const [kind, g] of guns.entries())
    for (const y of [9, 30]) {
      p.weapons[0] = kind
      const point = { x: 36, y, z: -163 }
      const { origin, aim, pitch, time } = firingSolution(p, 0, point)
      const horizontal = time * g.speed * Math.cos(pitch)
      assert.ok(Math.abs(origin.x + horizontal * Math.sin(aim) - point.x) < 1e-7)
      assert.ok(Math.abs(origin.z - horizontal * Math.cos(aim) - point.z) < 1e-7)
      assert.ok(
        Math.abs(origin.y + time * g.speed * Math.sin(pitch) - 0.5 * g.gravity * time * time - y) <
          1e-7,
      )
    }
  assert.equal(flightTime({ x: 0, y: 0, z: 0 }, { x: 0, y: 800, z: 100 }, 20, 9.81), Infinity)
})

test('Simulation integrates the shell identically at 40 Hz, 60 Hz and with uneven frames', () => {
  for (const dts of [Array(40).fill(0.025), Array(60).fill(1 / 60), [0.03, 0.11, 0.35, 0.51]]) {
    const w = world(true)
    w.shots.push({
      owner: 1,
      kind: 0,
      x: 5,
      y: 120,
      z: -7,
      vx: 64,
      vy: 20,
      vz: -90,
      power: 90,
      life: 3.6,
    })
    for (const dt of dts) step(w, {}, dt)
    const [shot] = w.shots
    assert.ok(Math.abs(shot.y - (140 - 9.81 / 2)) < 1e-9 && Math.abs(shot.vy - 10.19) < 1e-9)
    assert.ok(Math.abs(shot.x - 69) < 1e-9 && Math.abs(shot.z + 97) < 1e-9)
  }
})

test('Moving lead follows terrain and the flight check detects intervening mill cover', () => {
  const w = practice(),
    a = w.actors[1]
  const point = { x: a.x, y: deck(a) + 1.6, z: a.z }
  const { origin } = firingSolution(w.actors[0], 0, point)
  const mark = intercept(origin, point, a, 118, 9.81, true)
  assert.ok(mark.x > 0)
  assert.ok(Math.abs(mark.y - height(mark.x, mark.z) - point.y + height(a.x, a.z)) < 1e-6)
  assert.ok(Math.abs(mark.x - a.vel * mark.time) < 1e-6)
  const from = { x: 22, y: 18, z: -106 },
    to = { x: 22, y: 18, z: -143 }
  assert.equal(openArc(from, to, flightTime(from, to, 118, 9.81), 9.81), false)
  from.y = to.y = 37
  assert.ok(openArc(from, to, flightTime(from, to, 118, 9.81), 9.81))
})

test('Range hits, respawns and resetting do not modify a solo checkpoint or pay kill rewards', () => {
  const solo = expedition(2)
  solo.actors[0].crowns = 351
  const before = checkpoint(solo)
  for (const size of [0, 1, 2]) {
    const w = practice(size),
      [p, target] = w.actors
    assert.equal(p.size, size)
    assert.equal(restore(checkpoint(w)), null)
    target.hp = 1
    const start = p.crowns
    for (let i = 0; i < 140; i++) {
      step(w, { 1: { x: 0, y: deck(target) + 1, z: -42, fire: i === 0 } }, 0.025)
      w.events.length = 0
    }
    assert.equal(w.drill.shots, 1)
    assert.equal(w.drill.hits, 1)
    assert.ok(w.drill.damage > 0)
    assert.equal(target.hp, 470)
    assert.equal(p.crowns, start)
    assert.equal(p.kills, 0)
    assert.equal(p.ammo[0], 4)
    assert.equal(practice(size).drill.shots, 0)
    assert.equal(checkpoint(solo), before)
  }
})

test('Chassis settle a raised foot vertically at a stop without drifting or repeated strikes', async (t) => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  globalThis.window = {}
  t.after(() => {
    delete globalThis.window
  })
  const { Rig } = await import('../src/rig.js')
  for (let i = 0; i < 3; i++) {
    const p = fit(actor(1, 340, 120), i)
    p.vel = 6
    const rig = new Rig(new T.Scene(), false, i)
    for (let j = 0; j < 14; j++) {
      p.z -= 0.1
      rig.update(p, j / 60, 1 / 60)
    }
    const leg = rig.legs.find((l) => l.start)
    const foot = leg.pad.position.clone()
    assert.ok(foot.y > height(foot.x, foot.z) + 0.25)
    p.vel = 0
    let strikes = 0
    for (let j = 0; j < 50; j++) {
      rig.update(p, (14 + j) / 60, 1 / 60, () => strikes++)
      assert.equal(leg.pad.position.x, foot.x)
      assert.equal(leg.pad.position.z, foot.z)
    }
    assert.ok(Math.abs(leg.pad.position.y - height(foot.x, foot.z)) < 1e-6)
    assert.equal(strikes, 2)
  }
})

test('Cabin reversals against the wall retain speed limits and release at every chassis size', () => {
  for (let size = 0; size < 3; size++) {
    const w = expedition(size),
      u = w.crew[0]
    doJob(w, u, ['seat', 'walk'])
    for (let i = 0; i < 120; i++) crewInput(w, { 1: { turn: 1, fast: true } }, 1 / 60)
    assert.equal(u.x, 1.5)
    assert.equal(u.dx, 0)
    for (let i = 0; i < 6; i++) crewInput(w, { 1: { turn: -1, fast: true } }, 1 / 60)
    assert.ok(u.x < 1.5 && u.dx < 0 && Math.abs(u.dx) < 3.85)
  }
})

test('Rivals reach firing distance around the mill cluster and along the shore', () => {
  for (const [x, z, tx, tz] of [
    [17, -158, 17, -83],
    [-24, -75, -38, -142],
    [17, -42, 17, 19],
  ]) {
    const w = world(true),
      rival = fit(actor(2, x, z, true), 2),
      player = actor(1, tx, tz)
    w.actors = [player, rival]
    let closest = Infinity,
      fired = false
    for (let i = 0; i < 30 * 40; i++) {
      step(w, {}, 0.025)
      fired ||= w.events.some((e) => e.type === 'fire')
      w.events.length = 0
      closest = Math.min(closest, distance(rival, player))
      assert.ok(height(rival.x, rival.z) > -0.5)
      assert.equal(blocked(rival, 3.05 * 1.84), null)
    }
    assert.ok(closest < 46.5 && fired, JSON.stringify({ x, z, closest, fired }))
  }
})

test('Frame caps honor high-refresh displays, do not queue work on resume and validate saved values', () => {
  for (const hz of [60, 90, 144, 165])
    for (const limit of [30, 60]) {
      const draw = cadence()
      let count = 0
      for (let n = 0; n < hz * 5; n++) if (draw((n * 1000) / hz, limit)) count++
      assert.ok(Math.abs(count - 5 * limit) <= 1)
      assert.ok(draw(20000, limit))
      assert.equal(draw(20002, limit), false)
      assert.ok(draw(20003, 0))
    }
  assert.equal(preferences('{"cap":30}').cap, 30)
  assert.equal(preferences('{"cap":55}').cap, 0)
})
