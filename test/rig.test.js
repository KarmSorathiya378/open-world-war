import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { actor, buy, fit } from '../src/game.js'
import { height } from '../src/land.js'

test('A planted foot follows the terrain, damaged panels change and a repaired wall recovers', async (t) => {
  // Import scene geometry in Node, replacing only the browser's image loader.
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  globalThis.window = {}
  t.after(() => {
    delete globalThis.window
  })
  const { Rig } = await import('../src/rig.js')
  const rig = new Rig(new T.Scene(), false, 1),
    p = fit(actor(1, 340, 120), 1)
  rig.update(p, 0, 0.016)
  for (const leg of rig.legs) {
    const {
      position: { x, y, z },
      quaternion,
    } = leg.pad
    assert.ok(Math.abs(height(x, z) - y) < 0.0001)
    const normal = new T.Vector3(
      height(x - 0.64, z) - height(x + 0.64, z),
      1.28,
      height(x, z - 0.64) - height(x, z + 0.64),
    ).normalize()
    assert.ok(normal.dot(new T.Vector3(0, 1, 0).applyQuaternion(quaternion)) > 0.99999)
  }
  const stages = [rig.faces[0].name]
  const ready = rig.turrets[0].position.z
  p.delays[0] = 1.18
  p.wear[0] = p.wear[1] = 57
  rig.update(p, 1, 0.016)
  assert.ok(rig.turrets[0].position.z > ready)
  stages.push(rig.faces[0].name)
  p.wear[0] = p.wear[1] = 100
  rig.update(p, 2, 0.016)
  stages.push(rig.faces[0].name)
  assert.equal(new Set(stages).size, 3)
  assert.ok(buy(p, 'repair'))
  assert.ok(buy(p, 'repair'))
  rig.update(p, 3, 0.016)
  assert.equal(rig.faces[0].name, stages[0])
  p.fittings = ['frame', 'garden', 'winch']
  rig.update(p, 4, 0.016)
  for (const id of p.fittings) assert.ok(rig.gear.get(id).children.length && rig.gear.get(id).visible)
  p.fittings = []
  rig.update(p, 5, 0.016)
  for (const g of rig.gear.values()) assert.equal(g.visible, false)
})
