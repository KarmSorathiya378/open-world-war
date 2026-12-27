import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MotionBuffer } from '../src/motion.js'
function snapshot(time, x, yaw, hp = 1000) {
  return {
    time,
    actors: [{ id: 3, x, z: 0, yaw, hp }],
    crew: [{ id: 3, seat: 'walk', x: x / 3, z: 0 }],
    shots: [{ id: 3, x: x * 4, z: 2, y: 10 }],
  }
}
test('Online poses blend through the shortest turn while damage is shown immediately', () => {
  const motion = new MotionBuffer()
  motion.receive(snapshot(0, 0, 3.1), 0)
  const w = snapshot(0.05, 1, -3.1, 600)
  motion.receive(w, 50)
  motion.draw(w, 75)
  assert.equal(w.actors[0].hp, 600)
  assert.equal(w.actors[0].x, 0.5)
  assert.ok(Math.abs(w.actors[0].yaw) > 3.14)
  assert.equal(w.crew[0].x, 1 / 6)
  assert.equal(w.shots[0].x, 2)
  motion.draw(w, 150)
  assert.equal(w.actors[0].x, 1)
  assert.equal(w.shots[0].x, 4)
})
test('Changing seats, respawning and joining a new session bypass interpolation', () => {
  const motion = new MotionBuffer()
  motion.receive(snapshot(0, 0, 0), 0)
  const w = snapshot(0.05, 231, 1)
  w.crew[0].seat = 'helm'
  motion.receive(w, 50)
  assert.equal(w.crew[0].x, 77)
  assert.equal(w.actors[0].x, 231)
  motion.clear()
  const next = snapshot(0.1, 232, 0)
  motion.receive(next, 100)
  assert.equal(next.actors[0].x, 232)
})
