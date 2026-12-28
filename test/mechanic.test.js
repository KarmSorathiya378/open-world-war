import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { mechanic } from '../src/mechanic.js'
import { advance, stepTarget, runnerHeight } from '../src/stride.js'
import { walkTick } from '../src/deck.js'
import { person, practice, doJob, crewInput } from '../src/crew.js'
import { preferences } from '../src/save.js'
import { MotionBuffer } from '../src/motion.js'

test('The pilot has normalized skin weights, continuous elbow and knee bands and moving finger joints', () => {
  const { mesh, limbs, body } = mechanic(1)
  const { skinIndex, skinWeight, normal, position } = mesh.geometry.attributes
  assert.ok(mesh.isSkinnedMesh)
  assert.equal(mesh.skeleton.bones.length, 24)
  assert.ok(mesh.geometry.index.count / 3 <= 32000)
  let blended = new Set()
  for (let i = 0; i < position.count; i++) {
    const a = skinWeight.getX(i),
      b = skinWeight.getY(i)
    assert.ok(a >= 0 && b >= 0 && Math.abs(a + b - 1) < 1e-6)
    assert.ok(skinIndex.getX(i) < mesh.skeleton.bones.length)
    if (a * b > 0) blended.add(mesh.skeleton.bones[skinIndex.getY(i)].name)
    assert.ok(Number.isFinite(normal.getX(i) + normal.getY(i) + normal.getZ(i)))
  }
  for (const name of ['Forearm.L', 'Forearm.R', 'Shin.L', 'Shin.R']) assert.ok(blended.has(name))
  const p = new Vector3()
  const finger = limbs[0].fingers[1]
  const i = Array.from({ length: skinIndex.count }, (_, i) => i).find(
    (i) => skinIndex.getX(i) === finger.userData.index,
  )
  const original = new Vector3().fromBufferAttribute(position, i)
  mesh.getVertexPosition(i, p)
  assert.ok(p.distanceTo(original) < 0.00001)
  finger.rotation.z = 0.4
  limbs[0].elbow.rotation.x = 0.94
  body.updateMatrixWorld(true)
  mesh.getVertexPosition(i, p)
  assert.ok(p.distanceTo(original) > 0.15)
})

test('Distance sets walk phase. Looking around at a stop leaves the feet pointing along the last stride', () => {
  for (const hz of [30, 60, 120]) {
    const u = { ...person(2), seat: 'walk', walking: true, travel: true, dx: 1.35, dz: 0 }
    const m = {}
    advance(m, u, 1, 0, 0, true)
    for (let i = 0; i < hz; i++) {
      u.x += 1.35 / hz
      advance(m, u, 1, 0, 1 / hz)
    }
    assert.ok(Math.abs(m.phase - (1.35 / 1.19 - 1)) < 1e-5)
    assert.ok(Math.abs(m.faceAngle - Math.PI / 2) < 0.001)
    const heading = m.faceAngle
    u.walking = false
    u.dx = 0
    for (let i = 0; i < hz; i++) advance(m, u, 1, -2.3, 1 / hz)
    assert.equal(m.faceAngle, heading)
    assert.ok(m.stride < 0.0001 && Math.abs(m.twist) > 0.1)
    u.travel = false
    advance(m, u, 1, -2.3, 1 / hz)
    assert.ok(Math.abs(m.faceAngle - heading) <= 12 / hz + 0.00001)
  }
})

test('Planted boots stay on the moving deck and release for a swing or jump', () => {
  const model = {
    phase: 0.1,
    run: 0,
    stride: 1,
    speed: 1.35,
    pivot: 0,
    fwd: 1,
    lat: 0,
    stepLength: 1.19,
    rate: 0,
  }
  const leg = { s: -1 }
  const a = stepTarget(model, leg, 0, 0, 0, 0, 0)
  model.phase += 0.1
  const b = stepTarget(model, leg, 0, -0.119, 0, 0, 0)
  assert.ok(Math.abs(b.z - 0.119 - a.z) < 1e-6)
  model.phase = 0.8
  assert.ok(stepTarget(model, leg, 0, -0.42, 0, 0, 0).lift > 0.09)
  assert.equal(leg.plant, null)
  assert.ok(stepTarget(model, leg, 0, -0.42, 0, 0.4, 0).lift > 0.12)
})

test('Walking, aiming and sprinting produce distinct speeds in all directions, with no boost from a diagonal', () => {
  for (const [input, expected] of [
    [{ crab: true }, 1.35],
    [{ strafe: true, fast: true }, 1.92],
    [{}, 2.85],
    [{ fast: true }, 3.85],
  ]) {
    for (const theta of [0, Math.PI * 0.25, Math.PI * 0.84, -Math.PI * 0.53]) {
      const u = { ...person(2), x: 0, z: 0 }
      for (let i = 0; i < 20; i++)
        walkTick(u, { go: 1, turn: 1, third: true, look: theta, ...input }, 1.84, 1 / 60)
      assert.ok(Math.abs(Math.hypot(u.dx, u.dz) * 1.84 - expected) < 0.015)
      assert.equal(u.travel, !input.strafe)
    }
  }
  assert.equal(preferences('{}').walkView, 'person')
  assert.equal(preferences('{"walkView":"eyes"}').walkView, 'eyes')
  assert.equal(preferences('{"walkView":"bogus"}').walkView, 'person')
})

test('Using a spare magazine from the deck returns the unused rounds and keeps the other pocket intact', () => {
  const w = practice(0, true),
    u = w.crew[0],
    p = w.actors[0]
  assert.ok(doJob(w, u, ['take', 1]) && doJob(w, u, ['take', 4]))
  assert.ok(!doJob(w, u, ['equip', 1]))
  assert.deepEqual(u.pack, [1, 4])
  p.ammo[0] -= 5
  assert.ok(doJob(w, u, ['equip', 1]))
  assert.deepEqual(u.pack, [4])
  assert.ok(p.reload[0] > 0)
  assert.equal(p.reserve[1], 180)
  assert.ok(!doJob(w, u, ['equip', 1]))
})

test('Crew interpolation blends velocity and height without carrying movement across a seat handoff', () => {
  const w = practice(),
    u = w.crew[0]
  doJob(w, u, ['seat', 'walk'])
  crewInput(w, {}, 0.025)
  const buffer = new MotionBuffer()
  buffer.receive(structuredClone(w), 0)
  w.time += 0.05
  u.dx = 2
  u.duck = 0.6
  u.jumpY = 0.2
  buffer.receive(w, 50)
  buffer.draw(w, 75)
  assert.equal(u.dx, 1)
  assert.equal(u.duck, 0.3)
  assert.equal(u.jumpY, 0.1)
})

test('Both boots can straddle the raised runner and the pelvis eases over its edge', () => {
  assert.equal(runnerHeight(0.91, 0, 1, 0.063), 0.081)
  assert.equal(runnerHeight(1.17, 0, 1, 0.063), 0)
  assert.equal(runnerHeight(1.04, 0, 1), 0.0405)
  assert.equal(runnerHeight(0, -1.9, 1), 0)
  assert.equal(runnerHeight(0, -1.9, 1.3), 0.081)
})
