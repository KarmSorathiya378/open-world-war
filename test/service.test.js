import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import WebSocket from 'ws'
import { createGameServer } from '../server.js'

async function serve(t) {
  const server = createGameServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return '127.0.0.1:' + server.address().port
}

test('Game server exposes a minimal liveness response and limits HTTP methods', async (t) => {
  const endpoint = 'http://' + (await serve(t)) + '/healthz'
  const response = await fetch(endpoint)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { status: 'ok' })
  assert.equal((await fetch(endpoint, { method: 'POST' })).status, 405)
  assert.equal((await fetch(endpoint + '/missing')).status, 404)
})

test(
  'Server receipts distinguish rejections and grants, and stale helms stop moving',
  { timeout: 10000 },
  async (t) => {
    const ws = new WebSocket('ws://' + (await serve(t)) + '/arena')
    t.after(() => ws.terminate())
    const send = (data) => ws.send(JSON.stringify(data))
    function next(predicate) {
      return new Promise((resolve) => {
        const receive = (raw) => {
          const data = JSON.parse(raw)
          if (!predicate(data)) return
          ws.off('message', receive)
          resolve(data)
        }
        ws.on('message', receive)
      })
    }
    await once(ws, 'open')
    send({ join: 'RIVALS', size: 0, orders: true })
    await next((m) => m.actors)
    const order = async (action, ok) => {
      send({ action })
      assert.equal((await next((m) => m.order === action[0])).ok, ok)
    }
    await order(['buy', 'paint', 4], false)
    await order(['buy', 'paint', 2], true)
    await order(['dispatch', 1], false)
    await order(['meal'], true)
    await order(['meal'], false)
    const state = (await next((m) => m.actors)).actors[0]
    assert.deepEqual([state.food, state.paint, state.job], [3, 2, -1])
    send({ input: { go: 1, turn: 1 } })
    await next((m) => m.actors?.[0].vel > 2)
    send({ input: { go: 1, turn: 1, brake: true } })
    await next((m) => m.actors?.[0].braking && m.actors[0].vel < 1)
    send({ input: { go: 1, turn: -1 } })
    await next((m) => m.actors?.[0].turn < -0.4)
    await next((m) => m.actors?.[0].vel === 0 && m.actors[0].turn === 0)
  },
)
