import assert from 'node:assert/strict'
import test from 'node:test'
import { world, expandCaches, classes } from '../src/game.js'
import { regions, biomeAt, distance, road, height, blocked, radius } from '../src/land.js'
import { villages, plots, routes, trailAt } from '../src/routes.js'
import { pickVillage } from '../src/atlas.js'

test('the new loop connects all eight destinations with room for an Ironcrest', () => {
  const clearance = 3.05 * Math.max(...classes.map((c) => c.scale))
  function check(x, z) {
    assert.ok(Math.hypot(x, z) < radius)
    assert.ok(height(x, z) > 0, 'Water on road at ' + x + ', ' + z)
    assert.equal(blocked({ x, z }, clearance), null, 'Blocked at ' + x + ', ' + z)
  }
  const outer = routes[0]
  assert.deepEqual(outer[0], outer.at(-1))
  for (const village of villages) assert.ok(outer.some(([x, z]) => x === village.x && z === village.z))
  for (const route of routes) {
    if (route !== outer) {
      assert.ok(Math.abs(road(route[0][1]) - route[0][0]) < 1)
      assert.ok(outer.includes(route.at(-1)))
    }
    for (let i = 1; i < route.length; i++) {
      const [x, z] = route[i - 1],
        [bx, bz] = route[i]
      const steps = Math.ceil(Math.hypot(bx - x, bz - z))
      for (let j = 0; j <= steps; j++) {
        const px = x + ((bx - x) * j) / steps,
          pz = z + ((bz - z) * j) / steps
        check(px, pz)
        assert.ok(trailAt(px, pz).distance < 1e-6)
      }
    }
  }
  for (let z = -1040; z <= 1050; z++) check(road(z), z)
})

test('biome identity, village plots and landmark cover agree with the terrain', () => {
  assert.ok(radius ** 2 > 2 * 920 ** 2)
  assert.equal(biomeAt(0, 0).id, 'valley')
  assert.equal(villages.length, 8)
  assert.equal(new Set(villages.map((v) => v.biome)).size, Object.keys(regions).length - 1)
  for (const v of villages) {
    assert.equal(biomeAt(v.x, v.z).id, v.biome, v.name)
    assert.ok(Math.hypot(v.x, v.z) > 920)
    const buildings = plots(v)
    assert.equal(buildings.length, 6)
    for (const p of buildings) {
      assert.ok(Math.abs(height(p.x, p.z) - v.y) < 0.5)
      assert.equal(blocked({ x: p.x, z: p.z, y: v.y + 2 }).top, p.top)
      assert.equal(blocked({ ...p, y: p.top + 1 }), null)
      for (const other of buildings) if (other !== p) assert.ok(distance(p, other) > p.r + other.r)
    }
  }
})

test('a 0.6 save receives the new caches once and retains its old timers', () => {
  const all = world().chests
  const old = all.filter((c) => Math.hypot(c.x, c.z) < 920).map((c) => ({ ...c }))
  assert.equal(old.length, 150)
  old[0].ready = 82
  expandCaches(old)
  expandCaches(old)
  assert.equal(old[0].ready, 82)
  assert.deepEqual(old.slice(1), all.slice(1))
  assert.deepEqual(world(true).chests, all)
  for (const c of all) {
    assert.ok(Math.hypot(c.x, c.z) < radius && height(c.x, c.z) > 0.3)
    assert.equal(blocked(c, 1), null)
  }
  for (const v of villages) assert.ok(all.filter((c) => distance(v, c) < 40).length >= 2)
})

test('a scaled map picks the named village and ignores empty terrain', () => {
  for (const width of [355, 688]) {
    const canvas = { getBoundingClientRect: () => ({ left: 85, top: 16, width, height: width }) }
    const pick = (x, z) =>
      pickVillage(canvas, {
        clientX: 85 + width * (0.5 + x / (2 * radius + 92)),
        clientY: 16 + width * (0.5 + z / (2 * radius + 92)),
      })
    assert.equal(pick(0, 0), undefined)
    for (const v of villages) assert.equal(pick(v.x, v.z), v)
  }
})
