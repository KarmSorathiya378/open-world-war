import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  bend,
  waterLevel,
  surfaceHeight,
  localFloor,
  bridgeY,
  village,
  valleyVolumes,
} from '../src/bend.js'
import { noise, ease } from '../src/land.js'

function glb(name) {
  const bytes = readFileSync(new URL('../art/valley/exports/' + name + '.glb', import.meta.url))
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON')
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert.ok(doc.buffers.every((buf) => !buf.uri))
  return doc
}

test('Stonepine has the required GLB sockets and self-contained cedar UVs', () => {
  const doc = glb('kingfisher')
  const names = new Set(doc.nodes.map((n) => n.name))
  for (const key of [
    'Kestrel',
    'Wheelhouse',
    'Helm',
    'Gauntlets',
    'Crossing',
    'Bearing',
    'IronBoot',
    'Hinge',
    'Breech',
    ...village.map((v) => v[0]),
  ])
    assert.ok(names.has(key), key)
  const cedar = doc.materials.findIndex((m) => m.name === 'Raked cedar')
  const index = doc.materials[cedar].pbrMetallicRoughness.baseColorTexture.index
  assert.ok(Number.isInteger(doc.images[doc.textures[index].source].bufferView))
  for (const key of ['Kestrel', 'Wheelhouse', 'Helm']) {
    const mesh = doc.meshes[doc.nodes.find((n) => n.name === key).mesh]
    const primitive = mesh.primitives.find((p) => p.material === cedar)
    assert.ok(
      primitive && 'TEXCOORD_0' in primitive.attributes && 'COLOR_0' in primitive.attributes,
      key,
    )
  }
})

test('the pilot has a skinned mesh and an animation targeting its rig', () => {
  const { nodes, skins, animations, meshes } = glb('pathfinder')
  const pilot = nodes.find((n) => n.name === 'Pathfinder')
  const joints = skins[pilot.skin].joints
  assert.equal(joints.length, 24)
  for (const p of meshes[pilot.mesh].primitives)
    assert.ok('JOINTS_0' in p.attributes && 'WEIGHTS_0' in p.attributes)
  const clip = animations.find((c) => c.name === 'Lookout')
  assert.ok(clip.channels.some((c) => joints.includes(c.target.node) && c.target.path === 'rotation'))
})

test('the bridge carries the Kestrel above the river and the village closes the route at buildings', () => {
  const floor = (x, z) => surfaceHeight(x, z, noise, ease)
  for (let x = -4; x <= 4; x += 1) {
    const z = bend(x)
    assert.ok(localFloor(x, z, noise, ease) < waterLevel)
    assert.equal(floor(x, z), bridgeY(z))
    assert.ok(floor(x, z) > waterLevel)
  }
  const walls = valleyVolumes(floor)
  for (const [, x, z] of village)
    assert.ok(walls.some((w) => w.x === x && w.z === z && w.top > floor(x, z)))
  for (let z = -30; z <= 0; z++) assert.ok(walls.every((w) => Math.hypot(w.x, w.z - z) > w.r + 4))
})
