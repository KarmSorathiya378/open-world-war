import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { height, road, millSites, cottages } from '../src/land.js'
import { meadow, plantTile } from '../src/meadow.js'
import { billow, pennant } from '../src/pennant.js'
import { sceneryBatches } from '../src/woodland.js'

test('Spatial batches preserve the transforms and colors of trees in separate groves', () => {
  const scene = new T.Scene()
  const source = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 3)
  const positions = [-770, -782, 380]
  const matrix = new T.Matrix4()
  const color = new T.Color()
  for (const [i, x] of positions.entries()) {
    source.setMatrixAt(i, matrix.makeTranslation(x, 5, 18))
    source.setColorAt(i, color.setRGB(i * 0.5, 0.5, 0.25))
  }
  sceneryBatches(scene, source)
  assert.equal(scene.children.length, 2)
  const seen = []
  for (const batch of scene.children) {
    assert.ok(batch.castShadow && batch.receiveShadow)
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, matrix)
      batch.getColorAt(i, color)
      const pos = new T.Vector3().setFromMatrixPosition(matrix)
      assert.ok(batch.boundingSphere.containsPoint(pos))
      assert.equal(color.r, 0.5 * positions.indexOf(pos.x))
      seen.push(pos.x)
    }
  }
  assert.deepEqual(seen.sort(), positions.sort())
})

test('Meadow tiles are repeatable on both sides of the origin and place reeds at the waterline', () => {
  const collect = (i, j) => {
    const samples = []
    plantTile(i, j, (...sample) => samples.push(sample))
    return samples
  }
  const shore = collect(-2, -3)
  const meadow = collect(0, 1)
  assert.deepEqual(shore, collect(-2, -3))
  assert.deepEqual(meadow, collect(0, 1))
  const kinds = new Set()
  for (const [kind, x, y, z] of [...shore, ...meadow]) {
    kinds.add(kind)
    assert.equal(height(x, z), y)
    assert.ok(Math.abs(x - road(z)) >= 3.45)
    assert.ok(kind === 'reeds' ? y >= -0.37 && y < 0.84 : y >= 0.84)
  }
  assert.deepEqual([...kinds].sort(), ['flowers', 'grass', 'reeds'])
})

test('Crossing a tile boundary reuses the meadow buffers and Low skips placement', () => {
  const scene = new T.Scene()
  const update = meadow(scene, { value: 0 }, new T.Vector3())
  const group = scene.children[0]
  update({ x: 0, z: 0 }, 0)
  assert.equal(group.children.length, 0)
  update({ x: 0, z: 0 }, 1)
  const buffers = group.children.map((m) => m.instanceMatrix)
  const versions = () => buffers.map((buffer) => buffer.version)
  const initial = versions()
  update({ x: 1, z: 1 }, 2)
  assert.deepEqual(versions(), initial)
  update({ x: -1, z: 1 }, 2)
  const changes = versions().filter((v, i) => v !== initial[i]).length
  assert.ok(changes > 0 && changes <= buffers.length / 5)
  update({ x: 600, z: -400 }, 0)
  assert.ok(!group.visible)
  update({ x: 600, z: -400 }, 1)
  assert.ok(group.visible)
  assert.equal(group.children.length, buffers.length)
  group.children.forEach((m, i) => assert.equal(m.instanceMatrix, buffers[i]))
})

test('Lodge cloth moves at the trailing edge but stays pinned along the pole', () => {
  const flag = pennant(new T.Group(), 0xffac19, 1, 2, 3)
  const { position, uv } = flag.geometry.attributes
  billow(0)
  const original = position.clone()
  billow(0.67)
  for (let i = 0; i < position.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(position, i)
    assert.ok(v.toArray().every(Number.isFinite))
    const movement = v.distanceTo(new T.Vector3().fromBufferAttribute(original, i))
    if (uv.getX(i) === 0) assert.equal(movement, 0)
    if (uv.getX(i) === 1) assert.ok(movement > 0.01)
  }
})

test('Villages use the same land sites as cover, with moving sails and distance culling', async (t) => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  globalThis.window = {}
  t.after(() => {
    delete globalThis.window
  })
  const { villages } = await import('../src/villages.js')
  const scene = new T.Scene()
  const update = villages(scene, () => {})
  const sites = millSites.filter(([x, z]) => height(x, z) >= 0.5)
  assert.equal(scene.children.length, sites.length)
  scene.children.forEach((village, i) => {
    const [x, z] = sites[i]
    assert.deepEqual(village.position.toArray(), [x, height(x, z), z])
    const homes = cottages.filter(([dx, dz]) => height(x + dx, z + dz) >= 0.4)
    assert.equal(village.children.length, 1 + homes.length)
    const rotor = village.children[0].children.at(-1)
    update({ x, z }, 0)
    assert.ok(village.visible)
    const angle = rotor.rotation.z
    update({ x, z }, 1)
    assert.ok(rotor.rotation.z > angle)
    update({ x: x + 600, z }, 2)
    assert.ok(!village.visible)
  })
})
