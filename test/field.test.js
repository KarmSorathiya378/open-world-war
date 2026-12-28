import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { actor, world, fit, step, deck, scale, muzzle } from '../src/game.js'
import { blocked, buildings, offset, heading, distance, height } from '../src/land.js'
import { intercept, crossHull, clearPath, sightTrack } from '../src/aim.js'
import { bufferRatio, governor } from '../src/performance.js'
import { crewInput, doJob, expedition, nearby, person } from '../src/crew.js'
import { preferences } from '../src/save.js'

test('Indexed building collision preserves overlap order, padding and height clearance', () => {
  for (const o of buildings) {
    for (const padding of [0, 0.55, 5.7, 9]) {
      for (const sign of [-1, 1])
        for (const y of [undefined, o.top, o.top + 0.1]) {
          const pt = { x: o.x + (o.r + padding - 0.01) * sign, z: o.z, y }
          assert.equal(
            blocked(pt, padding),
            buildings.find((b) => !(pt.y > b.top) && distance(b, pt) < b.r + padding) ?? null,
          )
        }
    }
  }
})

test('Optical ray resolves a rotated hull, the gap under it and all four independent leg volumes', () => {
  for (const size of [0, 1, 2]) {
    const p = fit(actor(2, 5, -2), size)
    p.yaw = 0.85
    const r = scale(p),
      y = deck(p)
    const ray = { x: Math.sin(p.yaw), y: 0, z: -Math.cos(p.yaw) }
    const origin = { ...offset(p, 0, 45), y: y - 2 }
    assert.equal(crossHull(origin, ray, p, y, r, 80), Infinity)
    origin.y = y + 2
    assert.ok(Math.abs(crossHull(origin, ray, p, y, r, 80) - (45 - 3.3 * r)) < 1e-6)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const foot = { ...offset(p, sx * 2.7 * r, sz * 3 * r), y: y - 2 }
        assert.equal(crossHull(foot, ray, p, y, r, 1), 0)
      }
    assert.equal(crossHull(origin, ray, p, y, r, 10), Infinity)
  }
})

test('Projectile sweeps use the same entry point as the sight and miss between feet', () => {
  const w = world(true),
    house = actor(2)
  w.actors = [house]
  for (const h of [1, -2])
    w.shots.push({
      owner: 1,
      kind: 3,
      x: 0,
      y: deck(house) + h,
      z: 8,
      vx: 0,
      vy: 0,
      vz: -320,
      power: 20,
      life: 1,
    })
  step(w, {}, 0.05)
  const hits = w.events.filter((e) => e.type === 'hit')
  assert.equal(hits.length, 1)
  assert.ok(Math.abs(hits[0].z - 3.3 * scale(house)) < 1e-6)
  assert.equal(w.shots.length, 1)
})

test('The lead mark accounts for lateral velocity, height and maximum flight time', () => {
  const origin = { x: 0, y: 6, z: 0 },
    target = { x: 0, y: 10, z: -118 }
  const lead = intercept(origin, target, { vel: 10, yaw: Math.PI / 2 }, 118)
  assert.ok(lead.x > 10 && lead.time > 1)
  assert.ok(Math.abs(Math.hypot(lead.x, 4, lead.z) - 118 * lead.time) < 1e-7)
  assert.equal(intercept(origin, { ...target, z: -500 }, { vel: 0, yaw: 0 }, 118), null)
})

test('Rival detours around mill cover, signals before a shot and stops attacking a wreck', () => {
  const w = world(true),
    player = actor(1, 22, -168),
    enemy = actor(2, 22, -100, true)
  w.actors = [player, enemy]
  assert.equal(clearPath(muzzle(enemy), { ...player, y: deck(player) + 1 }), false)
  let drift = 0,
    warning = 0,
    first = 0
  for (let i = 0; i < 40 * 60; i++) {
    if (i === 40 * 32) player.hp = 0
    step(w, {}, 0.025)
    drift = Math.max(drift, Math.abs(enemy.x - 22))
    if (!warning && enemy.warning > 0) warning = w.time
    for (const ev of w.events)
      if (ev.type === 'fire') {
        first ||= w.time
        assert.ok(player.hp > 0)
        assert.equal(enemy.warning, 1)
      }
    w.events.length = 0
    assert.ok(height(enemy.x, enemy.z) > -0.5)
    assert.equal(blocked(enemy, 3.05 * scale(enemy)), null)
  }
  assert.ok(first && warning && first - warning >= 0.62)
  assert.ok(drift > 6 && distance(player, enemy) < 50)
  assert.equal(enemy.warning, 0)
})

test('All three cabins retain exclusive stations and release crew without extra momentum', () => {
  for (const size of [0, 1, 2]) {
    const w = expedition(size),
      u = w.crew[0],
      guest = person(2)
    w.crew.push(guest)
    for (const id of ['gun0', 'gun1', 'gun2', 'helm']) {
      assert.ok(doJob(w, u, ['seat', id]))
      assert.equal(doJob(w, guest, ['seat', id]), false)
      assert.ok(doJob(w, u, ['seat', 'walk']))
      assert.equal(nearby(u)?.id, id === 'gun0' ? 'ladder' : id)
      crewInput(w, {}, 0.025)
      assert.equal(Math.hypot(u.dx, u.dz), 0)
    }
    u.x = 1.5
    u.z = 0.62
    crewInput(w, {}, 0.001)
    assert.ok(!u.walking)
  }
})

test('The render budget holds through a hitch, steps down under load and recovers gradually', () => {
  const budget = governor()
  assert.equal(budget.sample(600, 1), 1)
  let k
  for (let i = 0; i < 320; i++) k = budget.sample(40, 1)
  assert.equal(k, 0.75)
  for (let i = 0; i < 200; i++) k = budget.sample(16, 1)
  assert.equal(k, 0.75)
  for (let i = 0; i < 1100; i++) k = budget.sample(16, 1)
  assert.equal(k, 1)
  assert.ok(3840 * 2160 * bufferRatio(3840, 2160, 2, 1) ** 2 <= 1920 * 1080)
  assert.equal(preferences('{"adaptive":false}').adaptive, false)
  assert.equal(preferences('{"adaptive":123}').adaptive, true)
})

test('Gun bores track world aim over slopes and a moving joint reaches a fixed grip', async (t) => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  globalThis.window = {}
  t.after(() => {
    delete globalThis.window
  })
  const { reach } = await import('../src/cabin.js')
  const { Rig } = await import('../src/rig.js')
  const shoulder = new T.Group(),
    elbow = new T.Group()
  shoulder.add(elbow)
  elbow.position.y = -0.345
  for (const target of [new T.Vector3(0.21, -0.16, -0.55), new T.Vector3(-0.14, -0.27, -0.51)]) {
    reach(shoulder, elbow, target, new T.Vector3(1, -1, 0), 0.345)
    assert.ok(elbow.localToWorld(new T.Vector3(0, -0.345, 0)).distanceTo(target) < 1e-6)
  }
  const scene = new T.Scene(),
    p = fit(actor(1, 170, 119), 2)
  p.yaw = 1.5
  p.turn = 0.65
  p.vel = 5
  const rig = new Rig(scene, false, 2)
  p.bearings = [
    [0.48, 0.61],
    [2.45, -0.13],
    [0.35, 0.28],
  ]
  rig.update(p, 4, 0.1)
  for (const [i, turret] of rig.turrets.entries()) {
    const [a, h] = p.bearings[i]
    const unit = new T.Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h))
    turret.updateWorldMatrix(true, false)
    assert.ok(new T.Vector3(0, 0, -1).transformDirection(turret.matrixWorld).dot(unit) > 0.99999)
  }
  for (const leg of rig.legs) assert.ok(leg.sleeve.scale.y > 0 && leg.rod.scale.y > 0)
})

test('The lead guide stays on a moving rival through snapshot replacement and clears on loss or exit', () => {
  const guide = sightTrack()
  const rival = actor(2)
  const w = { time: 10, actors: [rival] }
  assert.equal(guide(w, rival), rival)
  w.time += 0.45
  w.actors = [{ ...rival, x: 8 }]
  assert.equal(guide(w, null).x, 8)
  w.time += 0.4
  assert.equal(guide(w, null), null)
  guide(w, rival)
  guide(w, null, false)
  assert.equal(guide(w, null), null)
  guide(w, rival)
  w.actors[0].hp = 0
  assert.equal(guide(w, null), null)
})
