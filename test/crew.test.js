import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import WebSocket from 'ws'
import { attachArena } from '../arena.js'
import { expedition, crewInput, doJob, nearby, person } from '../src/crew.js'
import { challenges, stepDuel } from '../duel.js'
import { classes, guns, step, deck } from '../src/game.js'

test('Each chassis has its own hull, cargo and usable stores', () => {
  for (const [size, c] of classes.entries()) {
    const w = expedition(size),
      p = w.actors[0],
      u = w.crew[0]
    assert.equal(p.hp, c.hull)
    assert.equal(p.reserve[0], c.crates * guns[0].clip)
    doJob(w, u, ['meal'])
    doJob(w, u, ['meal'])
    assert.equal(p.food, c.crates)
    assert.equal(p.boost, 60)
    p.ammo[0] = 0
    p.reserve[0] = 2
    doJob(w, u, ['load', 0])
    for (let i = 0; i < 150; i++) step(w, {}, 0.025)
    assert.equal(p.ammo[0], 2)
    assert.equal(p.reserve[0], 0)
    doJob(w, u, ['supply', 0])
    assert.equal(p.stash[1], 79)
    assert.equal(p.reserve[0], 10)
  }
})
test('A crew member walks to storage while another pilot drives and keeps the wheel', () => {
  const w = expedition(1),
    driver = w.crew[0],
    u = person(2)
  w.crew.push(u)
  assert.equal(doJob(w, u, ['seat', 'helm']), false)
  assert.equal(doJob(w, u, ['sit']), false)
  assert.equal(doJob(w, u, ['buy', 'drive']), false)
  for (let i = 0; i < 40; i++) {
    const input = crewInput(w, { 1: { go: 1 }, 2: { go: -1, turn: 1, look: 0 } }, 0.025)
    step(w, { 1: input }, 0.025)
  }
  assert.equal(nearby(u).id, 'pantry')
  assert.ok(w.actors[0].z < -3)
  doJob(w, driver, ['seat', 'walk'])
  assert.equal(doJob(w, u, ['seat', 'helm']), true)
})

async function session(t) {
  const server = createServer()
  attachArena(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const clients = []
  t.after(() => {
    for (const c of clients) c.terminate()
    server.close()
  })
  return async (crew) => {
    const c = new WebSocket('ws://127.0.0.1:' + server.address().port + '/arena')
    clients.push(c)
    c.on('message', (raw) => {
      const data = JSON.parse(raw)
      if (data.id) c.id = data.id
      else c.data = data
    })
    c.until = async (check) => {
      for (let i = 0; i < 75; i++) {
        if (c.data && check(c.data)) return c.data
        await once(c, 'message')
      }
      assert.fail('Expected a matching crew state')
    }
    c.post = (obj) => c.send(JSON.stringify(obj))
    await once(c, 'open')
    c.post({ crew: { size: 1, mode: 'duo', ...crew } })
    await c.until(() => true)
    return c
  }
}
test(
  'Private duo requires readiness and leadership, shares gunfire and food, then transfers leadership',
  { timeout: 12000 },
  async (t) => {
    const join = await session(t)
    const a = await join({ operation: 'create', visibility: 'private' })
    const code = a.data.lobby.code
    assert.match(code, /^[A-F0-9]{6}$/)
    assert.match((await join({ operation: 'find' })).data.error, /No open/)
    const b = await join({ operation: 'join', code })
    assert.equal(b.data.actors[0].size, 1)
    assert.equal(b.data.lobby.capacity, 2)
    assert.match((await join({ operation: 'join', code })).data.error, /full/)
    a.post({ launch: true })
    a.post({ open: true })
    await b.until((w) => w.lobby.open)
    assert.equal(b.data.lobby.launched, false)
    b.post({ ready: true })
    b.post({ launch: true })
    await a.until((w) => w.crew[1]?.ready)
    assert.equal(a.data.lobby.launched, false)
    a.post({ launch: true })
    await b.until((w) => w.lobby.launched)
    b.post({ action: ['seat', 'gun1'] })
    b.post({ action: ['meal'] })
    b.post({ input: { go: 0, turn: 0, fire: true, x: 100, y: 10, z: 0 } })
    a.post({ input: { go: 1, turn: 0, fire: true, x: 0, y: 10, z: -100 } })
    await a.until((w) => w.actors[0].ammo[1] < 60 && w.actors[0].z < -0.45)
    assert.equal(a.data.actors[0].food, 5)
    assert.equal(a.data.actors[0].ammo[0], 4)
    assert.equal(a.data.crew[1].seat, 'gun1')
    a.close()
    await b.until((w) => w.crew.length === 1)
    assert.equal(b.data.crew[0].id, b.id)
    assert.equal(b.data.crew[0].seat, 'helm')
    b.post({ action: ['buy', 'drive'] })
    await b.until((w) => w.actors[0].drive === 1)
  },
)
test(
  'Find crew matches the correct class and mode up to four people',
  { timeout: 12000 },
  async (t) => {
    const join = await session(t)
    const leader = await join({ operation: 'create', mode: 'team', size: 2, visibility: 'open' })
    const find = { operation: 'find', mode: 'team', size: 2 }
    assert.ok((await join({ ...find, mode: 'duo' })).data.error)
    assert.ok((await join({ ...find, size: 0 })).data.error)
    for (let i = 1; i <= 3; i++) {
      const member = await join(find)
      assert.equal(member.data.lobby.code, leader.data.lobby.code)
      assert.equal(member.data.crew.length, i + 1)
    }
    assert.ok((await join(find)).data.error)
  },
)
test('A duel runs once per tick, shares hit events and freezes both houses on a kill', () => {
  const teams = [0, 1].map((size) => {
    const w = expedition(size)
    w.lobby = {}
    w.crew.push(person(2))
    w.crew[1].ready = true
    return { w, inputs: {} }
  })
  const [a, b] = teams,
    board = challenges()
  board.request(a, 'host')
  board.request(b, a.w.lobby.duelCode)
  const enemy = b.w.actors[0],
    home = a.w.actors[0]
  assert.equal(doJob(a.w, a.w.crew[1], ['seat', 'gun1']), true)
  assert.equal(doJob(a.w, a.w.crew[0], ['slot', 1]), false)
  a.inputs[1] = a.inputs[2] = { x: enemy.x, y: deck(enemy) + 1, z: enemy.z, fire: true }
  for (let i = 0; i < 185; i++) stepDuel(a.duel, 1 / 40)
  assert.equal(a.w.time, 0)
  assert.deepEqual(home.ammo, [5, 60, 6])
  for (let i = 0; i < 1300 && !a.duel.finished; i++) stepDuel(a.duel, 1 / 40)
  assert.equal(a.w.duel.result, 'victory')
  assert.equal(b.w.duel.result, 'defeat')
  assert.equal(enemy.hp, 0)
  assert.equal(home.kills, 1)
  assert.notEqual(home.id, enemy.id)
  assert.equal(home.hp, 1000)
  assert.deepEqual(a.w.events, b.w.events)
  assert.ok(
    a.w.events.some((ev) => ev.type === 'hit' && ev.kill && ev.id === enemy.id && ev.by === home.id),
  )
  const end = a.w.time
  stepDuel(b.duel, 1 / 40)
  assert.equal(b.w.time, end)
})

test(
  'Two crews lock separate rosters, replace a challenge, transfer the wheel and win by forfeit',
  { timeout: 15000 },
  async (t) => {
    const join = await session(t)
    async function team(size) {
      const leader = await join({ operation: 'create', size, mode: 'team', visibility: 'open' })
      const member = await join({ operation: 'join', code: leader.data.lobby.code })
      member.post({ challenge: 'host' })
      member.post({ ready: true })
      await leader.until((w) => w.crew[1]?.ready)
      assert.ok(!leader.data.lobby.duelCode)
      return [leader, member]
    }
    const [a, b] = await team(1),
      [c, d] = await team(2)
    a.post({ challenge: 'host' })
    await b.until((w) => w.lobby?.duelCode)
    const old = b.data.lobby.duelCode
    assert.match(old, /^D[A-F0-9]{6}$/)
    assert.match((await join({ operation: 'join', code: b.data.lobby.code })).data.error, /locked/)
    a.post({ challenge: 'cancel' })
    await b.until((w) => !w.lobby.duelCode)
    c.post({ challenge: old })
    const notice = await c.until((w) => !!w.notice)
    assert.match(notice.notice, /No crew/)
    a.post({ challenge: 'host' })
    await a.until((w) => w.lobby.duelCode)
    c.post({ challenge: a.data.lobby.duelCode })
    for (const player of [a, b, c, d]) {
      await player.until((w) => w.duel?.countdown)
      assert.equal(player.data.actors.length, 2)
      assert.equal(player.data.crew.length, 2)
      assert.equal(player.data.lobby.duelCode, undefined)
    }
    assert.equal(a.data.actors[0].id, d.data.actors[1].id)
    assert.notEqual(c.data.lobby.code, b.data.lobby.code)
    assert.equal(c.data.actors[0].size, 2)
    assert.equal(b.data.actors[0].size, 1)
    a.post({ action: ['meal'] })
    await b.until((w) => w.actors[0].boost > 0)
    assert.equal(c.data.actors[0].boost, 0)
    a.close()
    await b.until((w) => w.crew.length === 1)
    assert.equal(b.data.crew[0].seat, 'helm')
    assert.equal(b.data.duel.result, null)
    b.close()
    await c.until((w) => w.duel.result === 'victory')
    assert.equal(c.data.duel.forfeit, true)
  },
)
