import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import WebSocket from 'ws'
import { arenaEndpoint } from '../src/endpoint.js'
import { createGameServer } from '../server.js'
import { expedition, person, crewInput, doJob, stowPack, ration } from '../src/crew.js'
import { guns, firingSolution, muzzle, step } from '../src/game.js'
import { checkpoint, restore } from '../src/save.js'
import { treadAtlas, imprint } from '../src/winter.js'

test('Desktop connects only to an arena, using the packaged origin', async (t) => {
  for (const host of [
    'https://shop.example',
    'ws://user:pw@server',
    'file:///',
    'ws://game/path',
    'ws://game/?token=test',
  ])
    assert.equal(arenaEndpoint(host), null)
  assert.equal(arenaEndpoint('wss://game.example'), 'wss://game.example/arena')
  const server = createGameServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  t.after(() => server.close())
  for (const path of ['/', '/index.html', '/OpenWorldWar.html', '/sky.jpg'])
    assert.equal((await fetch(base + path)).status, 404)
  assert.equal((await fetch(base + '/healthz')).status, 200)
  const address = arenaEndpoint('ws://127.0.0.1:' + server.address().port)
  const ws = new WebSocket(address, { origin: 'stonepine://app' })
  t.after(() => {
    ws.terminate()
  })
  await once(ws, 'open')
  ws.send(JSON.stringify({ crew: { mode: 'duo', size: 0, operation: 'create' } }))
  const [message] = await once(ws, 'message')
  assert.equal(JSON.parse(message).crew, true)
})
test('Lodge and pack conserve resources through transfers, refusal, reloading and departure', () => {
  const w = expedition(),
    p = w.actors[0],
    u = person(2)
  w.crew.push(u)
  const run = (op, id) => doJob(w, u, [op, id])
  for (const id of [-1, 5, 0.5, '1', null]) assert.equal(run('take', id), false)
  assert.equal(run('take', 0), true)
  assert.equal(run('take', ration), true)
  assert.equal(run('take', 1), false)
  assert.equal(run('stow', 1), false)
  assert.equal(run('equip', 0), false)
  assert.equal(p.reserve[0], 10)
  assert.equal(p.food, 3)
  stowPack(p, u)
  assert.deepEqual(u.pack, [])
  assert.equal(p.reserve[0], 15)
  assert.equal(p.food, 4)
  assert.equal(run('take', ration), true)
  assert.equal(run('equip', ration), true)
  assert.equal(p.boost, 60)
  assert.equal(run('take', 0), true)
  p.ammo[0] = 1
  assert.equal(run('equip', 0), true)
  assert.deepEqual(u.pack, [])
  for (let i = 0; i < 160; i++) step(w, {}, 0.025)
  assert.equal(p.ammo[0], guns[0].clip)
  assert.equal(p.reserve[0], 11)
})
test('Packs round-trip, old v2 saves have empty packs, corrupt slots are rejected', () => {
  const w = expedition()
  doJob(w, w.crew[0], ['take', 2])
  assert.deepEqual(restore(checkpoint(w)).crew[0].pack, [2])
  delete w.crew[0].pack
  assert.deepEqual(restore(checkpoint(w)).crew[0].pack, [])
  for (const pack of [null, [1, 2, 3], [-1], [5], '1']) {
    w.crew[0].pack = pack
    assert.equal(restore(checkpoint(w)), null)
  }
})
test('Side turrets respect the moving hull and reject cross-deck fire without a cooldown', () => {
  for (const s of [1, 2]) {
    const w = expedition(),
      p = w.actors[0]
    const sign = s === 1 ? 1 : -1
    p.yaw = 1.3
    p.slot = s
    const m = muzzle(p)
    const aim = (k) => ({
      x: m.x + k * sign * 100 * Math.cos(p.yaw),
      z: m.z + k * sign * 100 * Math.sin(p.yaw),
      y: m.y,
      fire: true,
    })
    assert.ok(firingSolution(p, s, aim(-1)).blockedArc)
    step(w, { 1: aim(-1) }, 0.01)
    assert.equal(w.shots.length, 0)
    assert.equal(p.delays[s], 0)
    assert.equal(p.ammo[s], guns[s].clip)
    step(w, { 1: aim(1) }, 0.01)
    assert.equal(w.shots.length, 1)
    assert.equal(w.events[0].slot, s)
    for (const k of ['x', 'y', 'z']) assert.equal(w.events[0][k], m[k])
  }
})
test('Cabin movement accelerates, coasts to a stop and cannot keep walking against the bulkhead', () => {
  const w = expedition(),
    u = w.crew[0]
  doJob(w, u, ['seat', 'walk'])
  for (let n = 0; n < 5; n++) crewInput(w, { 1: { turn: 1 } }, 0.025)
  const speed = u.dx
  crewInput(w, {}, 0.025)
  assert.ok(u.dx > 0 && u.dx < speed)
  for (let n = 0; n < 60; n++) crewInput(w, { 1: { turn: 1, fast: true } }, 0.025)
  assert.equal(u.walking, false)
  assert.equal(u.x, 1.5)
  doJob(w, u, ['seat', 'helm'])
  assert.equal(u.dx, 0)
})
test('Tread atlas caches stationary frames and clears world-space impressions on restart', () => {
  const a = treadAtlas()
  assert.ok(imprint(0.3, 0.05) > imprint(0.3, 0.24))
  a.add({ x: 0, z: 0 }, 0.73)
  a.update({ x: 0, z: 0 })
  const tex = a.texture,
    version = tex.version
  assert.ok(tex.image.data.some((v, i) => i % 4 === 2 && v > 200))
  a.update({ x: 1, z: 2 })
  assert.equal(tex.version, version)
  a.clear()
  a.update({ x: 1, z: 2 })
  assert.ok(!tex.image.data.some(Boolean))
})
