import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import WebSocket from 'ws'
import { attachArena } from '../arena.js'
test(
  'two pilots share movement, weapon fire, salvage spending, damage and disconnects while a third room stays separate',
  { timeout: 12000 },
  async (t) => {
    const server = createServer()
    attachArena(server)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const url = 'ws://127.0.0.1:' + server.address().port + '/arena'
    const clients = []
    t.after(() => {
      clients.forEach((c) => c.terminate())
      server.close()
    })
    async function enter(code) {
      const ws = new WebSocket(url)
      clients.push(ws)
      ws.on('message', (data) => {
        const m = JSON.parse(data.toString())
        if (m.id) ws.pilot = m.id
        else ws.world = m
      })
      await once(ws, 'open')
      ws.send(JSON.stringify({ join: code }))
      return ws
    }
    async function until(ws, check) {
      for (let i = 0; i < 75; i++) {
        if (ws.world && check(ws.world)) return
        await once(ws, 'message')
      }
      assert.fail('timed out waiting for state')
    }
    const a = await enter('BIRCH'),
      b = await enter('BIRCH'),
      c = await enter('OTHER')
    await until(a, (w) => w.actors.length === 2)
    await until(c, (w) => w.actors.length === 1)
    assert.notEqual(a.pilot, b.pilot)
    a.send(JSON.stringify({ action: ['buy', 'drive'] }))
    a.send(JSON.stringify({ input: { go: 1, turn: 0 } }))
    await until(b, (w) => w.actors[0].z < -0.4 && w.actors[0].drive === 1)
    assert.equal(c.world.actors[0].z, 0)
    const target = b.world.actors[1]
    a.send(JSON.stringify({ input: { go: 0, turn: 0, fire: true, x: target.x, y: 11, z: target.z } }))
    await until(b, (w) => w.actors[1].hp < 1000)
    a.close()
    await until(b, (w) => w.actors.length === 1)
  },
)
