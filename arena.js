import { WebSocketServer } from 'ws'
import { world, actor, action, step } from './src/game.js'
import { distance, road } from './src/land.js'

export function attachArena(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 768 })
  const rooms = new Map()
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/arena') return
    if (
      req.headers.origin &&
      !['https://' + req.headers.host, 'http://' + req.headers.host].includes(req.headers.origin)
    ) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  })
  wss.on('connection', (ws) => {
    let room,
      player,
      code,
      count = 0
    const send = (obj) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(obj))
    }
    const deadline = setTimeout(() => {
      if (!room) ws.close()
    }, 5000)
    ws.on('message', (raw) => {
      if (++count > 120) return ws.close(1008)
      try {
        const m = JSON.parse(raw.toString())
        if (!room) {
          if (typeof m.join !== 'string' || !/^[A-Z0-9]{4,8}$/.test(m.join)) return ws.close(1008)
          code = m.join
          if (!rooms.has(code) && rooms.size < 32)
            rooms.set(code, { w: world(true), clients: new Map(), inputs: {}, next: 1 })
          const candidate = rooms.get(code)
          if (!candidate || candidate.clients.size >= 8) return ws.close(1013)
          room = candidate
          const z = [0, -68, 68, -132, 132, -196, 196, 262].find((z) =>
            room.w.actors.every((a) => distance(a, { x: road(z), z }) > 10),
          )
          player = actor(room.next++, road(z), z)
          player.yaw = z < 0 ? Math.PI : 0
          room.clients.set(ws, player)
          room.w.actors.push(player)
          send({ id: player.id, code })
          return
        }
        if (m.action) action(room.w, player, m.action)
        if (m.input) {
          const { go, turn, fast, fire, x, y, z } = m.input
          if (![go, turn].every(Number.isFinite)) return
          room.inputs[player.id] = { go, turn, fast: !!fast, fire: !!fire, x, y, z }
        }
        if (m.respawn && player.hp === 0 && room.w.time - player.death > 4) {
          const z = player.id % 2 ? 224 : -224
          Object.assign(player, actor(player.id, road(z), z), { kills: player.kills, death: 0 })
        }
      } catch {
        ws.close(1008)
      }
    })
    ws.on('close', () => {
      clearTimeout(deadline)
      if (!room) return
      room.clients.delete(ws)
      delete room.inputs[player.id]
      room.w.actors = room.w.actors.filter((a) => a !== player)
      if (!room.clients.size) rooms.delete(code)
    })
    ws.on('error', () => ws.terminate())
    ws.resetCount = () => (count = 0)
  })
  let tick = 0
  const timer = setInterval(() => {
    tick++
    for (const { w, clients, inputs } of rooms.values()) {
      step(w, inputs, 1 / 40)
      for (const p of w.actors) if (p.hp === 0 && !p.death) p.death = w.time
      if (tick % 2) continue
      const msg = JSON.stringify(w)
      for (const ws of clients.keys()) {
        if (tick % 40 === 0) ws.resetCount()
        if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(msg)
      }
      w.events.length = 0
    }
  }, 25)
  server.on('close', () => {
    clearInterval(timer)
    wss.close()
  })
}
