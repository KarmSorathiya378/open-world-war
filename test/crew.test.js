import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import WebSocket from 'ws'
import { attachArena } from '../arena.js'
import { expedition, crewInput, doJob, nearby, person } from '../src/crew.js'
import { markets, marketNear, distance } from '../src/land.js'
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
      // A receipt can share one socket read with the next state snapshot.
      if ('receipt' in data) c.emit('purchase', data.receipt)
      if (data.notice) return c.emit('notice', data.notice)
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
  'Two connected pilots share purchased upgrades and the server rejects unauthorized trades',
  { timeout: 12000 },
  async (t) => {
    const connect = await session(t)
    const captain = await connect({ operation: 'create' })
    const member = await connect({ operation: 'join', code: captain.data.lobby.code })
    member.post({ ready: true })
    await captain.until((w) => w.crew?.[1]?.ready)
    captain.post({ launch: true })
    await member.until((w) => w.lobby?.launched)
    async function trade(client, item, expected) {
      const reply = once(client, 'purchase')
      client.post({ action: ['trade', item] })
      assert.deepEqual(await reply, [expected])
    }
    await trade(member, 'frame', false)
    await trade(captain, 'frame', 'frame')
    const state = await member.until((w) => w.actors?.[0]?.fittings.includes('frame'))
    assert.equal(state.actors[0].hp, 1550)
    assert.equal(state.actors[0].crowns, 100)
    await trade(captain, 'frame', false)
    await trade(captain, 'garden', 'garden')
    const updated = await member.until((w) => w.actors?.[0]?.fittings.includes('garden'))
    assert.equal(updated.actors[0].crowns, 35)
  },
)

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
    a.post({ action: ['slot', 1] })
    await b.until((w) => w.actors[0].slot === 1)
    b.post({ action: ['seat', 'gun1'] })
    await a.until((w) => w.crew[1].seat === 'gun1')
    // A driver cannot fire an occupied mount, and the gunner cannot shoot through the cabin.
    a.post({ input: { go: 0, turn: 0, fire: true, x: 85, y: 12, z: 0 } })
    b.post({ input: { go: 0, turn: 0, fire: true, x: -90, y: 12, z: 0 } })
    await a.until((w) => Math.abs(w.actors[0].bearings[1]?.[0] ?? 0) > 0.1)
    assert.equal(a.data.actors[0].ammo[1], 60)
    a.post({ input: { go: 0, turn: 0 } })
    a.post({ action: ['slot', 0] })
    b.post({ action: ['meal'] })
    b.post({ input: { go: 0, turn: 0, fire: true, x: 100, y: 10, z: 0 } })
    a.post({ input: { go: 1, turn: 0, fire: true, x: 0, y: 10, z: -100 } })
    await a.until((w) => w.actors[0].ammo[1] < 60 && w.actors[0].z < -0.45)
    assert.equal(a.data.actors[0].food, 5)
    assert.equal(a.data.actors[0].ammo[0], 4)
    assert.equal(a.data.crew[1].seat, 'gun1')
    a.post({ action: ['take', 0] })
    await b.until((w) => w.crew[0]?.pack?.[0] === 0)
    const stored = b.data.actors[0].reserve[0]
    a.close()
    await b.until((w) => w.crew.length === 1)
    assert.equal(b.data.actors[0].reserve[0], stored + guns[0].clip)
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
  assert.ok(Math.abs(distance(home, markets[0]) - distance(enemy, markets[0])) < 1)
  for (const house of [home, enemy]) {
    assert.equal(marketNear(house), undefined)
    assert.ok(a.w.chests.every((c) => distance(house, c) > 6.6))
  }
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
    // A one-shot notice and the next tick can arrive in the same socket read.
    const notice = once(c, 'notice')
    c.post({ challenge: old })
    assert.match((await notice)[0], /No crew/)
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

test(
  'Eight clients steer two Ironcrests and operate six guns with independent ammunition',
  { timeout: 25000 },
  async (t) => {
    const join = await session(t)
    async function prepare() {
      const captain = await join({ operation: 'create', mode: 'team', size: 2 })
      const members = await Promise.all(
        [1, 2, 3].map(() => join({ operation: 'join', code: captain.data.lobby.code })),
      )
      for (const m of members) m.post({ ready: true })
      await captain.until((w) => w.crew.length === 4 && w.crew.every((c) => c.ready))
      return [captain, ...members]
    }
    const [one, two] = await Promise.all([prepare(), prepare()])
    one[0].post({ challenge: 'host' })
    const offer = await one[0].until((w) => w.lobby.duelCode)
    two[0].post({ challenge: offer.lobby.duelCode })
    const both = [one, two].flat()
    await Promise.all(both.map((c) => c.until((w) => w.duel?.countdown)))
    for (const crew of [one, two]) {
      for (const [i, c] of crew.slice(1).entries()) c.post({ action: ['seat', 'gun' + i] })
    }
    // Let the server count down on its own clock, checking a new snapshot every tick.
    for (let n = 0; n < 3 && one[0].data.duel.countdown; n++) {
      const until = one[0].data.time
      for (let i = 0; i < 50 && one[0].data.time === until; i++) await once(one[0], 'message')
    }
    await Promise.all(both.map((c) => c.until((w) => !w.duel.countdown)))
    for (const crew of [one, two]) {
      const opponent = crew[0].data.actors[1]
      crew[0].post({ input: { go: 1, turn: 0 } })
      for (const m of crew.slice(1))
        m.post({
          input: { go: 0, turn: 0, x: opponent.x, y: deck(opponent) + 1, z: opponent.z, fire: true },
        })
    }
    for (const client of both) {
      const snapshot = await client.until((w) =>
        w.actors.every((p) => p.ammo[0] < 5 && p.ammo[1] < 60 && p.ammo[2] < 6 && p.vel > 0),
      )
      assert.equal(new Set(snapshot.crew.map((c) => c.seat)).size, 4)
      assert.equal(snapshot.actors[0].id, one.includes(client) ? 1 : 2)
    }
    await one[0].until((w) => w.actors.every((p) => p.hp < 1750))
  },
)

test(
  'Live pilots can trade control while steering without carrying a held trigger to the new station',
  { timeout: 14000 },
  async (t) => {
    const join = await session(t)
    const a = await join({ operation: 'create' })
    const b = await join({ operation: 'join', code: a.data.lobby.code })
    b.post({ ready: true })
    await a.until((w) => w.crew[1]?.ready)
    a.post({ launch: true })
    await b.until((w) => w.lobby.launched)
    b.post({ action: ['seat', 'gun1'] })
    a.post({ input: { go: 1, turn: 0.5 } })
    b.post({ input: { go: 0, turn: 0, fire: true, x: 100, y: 10, z: 0 } })
    await a.until((w) => w.actors[0].vel > 0 && w.actors[0].ammo[1] < 60)
    a.post({ action: ['seat', 'walk'] })
    await b.until((w) => w.crew[0].seat === 'walk')
    b.post({ action: ['seat', 'helm'] })
    const swapped = await a.until((w) => w.crew[1].seat === 'helm')
    assert.equal(swapped.actors[0].ammo[0], 5)
    a.post({ action: ['seat', 'gun1'] })
    b.post({ input: { go: -1, turn: -0.5 } })
    await b.until((w) => w.actors[0].vel < 0 && w.crew[0].seat === 'gun1')
    a.post({ input: { go: 0, turn: 0, fire: true, x: 100, y: 10, z: 0 } })
    const after = await b.until((w) => w.actors[0].ammo[1] < swapped.actors[0].ammo[1])
    assert.equal(after.actors[0].ammo[0], 5)
    assert.equal(after.actors[0].turn < 0, true)
  },
)

test(
  'Live Kestrel duo climbs, fires, stows and returns while the helm keeps turning',
  { timeout: 30000 },
  async (t) => {
    const join = await session(t)
    const driver = await join({ operation: 'create', size: 0, roof: true })
    const gunner = await join({ operation: 'join', code: driver.data.lobby.code })
    gunner.post({ ready: true })
    await driver.until((w) => w.crew[1]?.ready)
    driver.post({ launch: true })
    await gunner.until((w) => w.lobby.launched)
    const input = (go = 0) => ({ input: { go, turn: 0, look: 0 } })
    const stop = () => gunner.post(input())
    const action = (...a) => gunner.post({ action: a })
    action('seat', 'gun0')
    action('ladder')
    action('take', 1)
    const initial = await driver.until((w) => w.crew[1].pack.length === 1)
    assert.equal(initial.crew[1].seat, 'walk')
    assert.equal(initial.crew[1].climb, undefined)
    assert.deepEqual(initial.actors[0].weapons, [1, 0, 2])
    let move = -1
    let aim = null
    const heartbeat = setInterval(() => {
      driver.post({ input: { go: 0.42, turn: 0.18 } })
      gunner.post(aim ? { input: aim } : input(move))
    }, 100)
    t.after(() => clearInterval(heartbeat))
    await driver.until((w) => w.crew[1].z > 0.86)
    move = 0
    stop()
    action('ladder')
    await driver.until((w) => w.actors[0].hatch > 0.95)
    move = 1
    const halfway = await gunner.until((w) => w.crew[1].climb > 0.45)
    assert.ok(halfway.actors[0].vel > 0 && halfway.actors[0].turn > 0)
    const roof = await driver.until((w) => w.crew[1].deck === 'roof' && w.crew[1].z < -0.29)
    assert.ok(roof.actors[0].z < halfway.actors[0].z)
    move = 0
    stop()
    action('seat', 'gun0')
    const mounted = await gunner.until((w) => w.crew[1].seat === 'gun0')
    const p = mounted.actors[0]
    const shot = {
      go: 0,
      turn: 0,
      fire: true,
      x: p.x + Math.sin(p.yaw) * 70,
      y: deck(p) + 5,
      z: p.z - Math.cos(p.yaw) * 70,
    }
    aim = shot
    gunner.post({ input: shot })
    const fired = await driver.until((w) => w.actors[0].ammo[0] < 60)
    aim = null
    assert.equal(fired.crew[0].seat, 'helm')
    action('seat', 'walk')
    move = -1
    await gunner.until((w) => w.crew[1].z > 0.15)
    move = 0
    stop()
    action('ladder')
    await gunner.until((w) => w.actors[0].hatch > 0.96)
    move = -1
    await driver.until((w) => w.crew[1].deck === 'cabin' && w.crew[1].climb == null)
    move = 0
    stop()
    action('stow', 1)
    const done = await driver.until((w) => w.crew[1].pack.length === 0 && w.actors[0].hatch === 0)
    assert.equal(done.actors[0].reserve[1], 180)
    assert.equal(done.crew[0].seat, 'helm')
    assert.equal(done.crew[1].seat, 'walk')
  },
)
