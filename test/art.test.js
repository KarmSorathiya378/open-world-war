import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cloudBank } from '../src/clouds.js'
import { treeShape } from '../src/woodland.js'
import { gulls } from '../src/wildlife.js'
import { climateAt } from '../src/climate.js'
import { height } from '../src/land.js'

test('cloud silhouettes repeat around the horizon and fade before the zenith', () => {
  const sky = cloudBank()
  const { width, height, data } = sky.image
  assert.equal(sky.wrapS, T.RepeatWrapping)
  assert.equal(sky.wrapT, T.ClampToEdgeWrapping)
  assert.deepEqual(data, cloudBank().image.data)
  let lit = 0
  for (let i = 3; i < data.length; i += 4) if (data[i]) lit++
  assert.ok(lit > width * height * 0.05 && lit < width * height * 0.8)
  for (let i = 3; i < 4 * width; i += 4) assert.equal(data[4 * width * (height - 1) + i], 0)
})

test('near and distant tree meshes share attributes and lower detail reduces triangles', () => {
  for (const name of ['pine', 'oak', 'trunk', 'bush']) {
    const near = treeShape(name, 1),
      far = treeShape(name, 1, true)
    assert.ok(far.attributes.position.count < near.attributes.position.count)
    assert.deepEqual(near.attributes.position.array, treeShape(name, 1).attributes.position.array)
    for (const geo of [near, far]) {
      const { position, normal, color } = geo.attributes
      assert.equal(position.count % 3, 0)
      for (const a of [position, normal, color]) {
        assert.equal(position.count, a.count)
        assert.ok(a.array.every(Number.isFinite))
      }
      for (let i = 0; i < normal.count; i++) {
        assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal, i).length() - 1) < 0.00001)
      }
    }
  }
})

test('birds reuse a single mesh, stay above ground and follow simulation time and weather', () => {
  const scene = new T.Scene()
  const update = gulls(scene)
  const clear = climateAt(0, { daytime: 'day', weather: 'clear' })
  update(14, clear, 1)
  const flock = scene.children[0]
  assert.ok(flock.visible)
  const p = flock.geometry.attributes.position
  const saved = p.array.slice()
  for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) > height(p.getX(i), p.getZ(i)))
  update(17, clear, 2)
  assert.notDeepEqual(p.array, saved)
  update(14, clear, 2)
  assert.deepEqual(p.array, saved)
  for (const [daytime, weather, quality] of [
    ['day', 'clear', 0],
    ['day', 'storm', 1],
    ['night', 'clear', 2],
  ]) {
    update(15, climateAt(0, { daytime, weather }), quality)
    assert.equal(flock.visible, false)
  }
  assert.equal(scene.children.length, 1)
})
