import { WebSocketServer } from 'ws'
import { randomBytes } from 'node:crypto'
import { expedition, person, crewInput, doJob, stowPack } from './src/crew.js'
import { world, actor, action, step, classes, fit } from './src/game.js'
import { challenges, readyToLaunch, stepDuel } from './duel.js'
import { distance, road } from './src/land.js'

export function attachArena(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 768 })
  const rooms = new Map()
  const board = challenges()
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/arena') return
    if (
      req.headers.origin &&
      !['stonepine://app', 'https://' + req.headers.host, 'http://' + req.headers.host].includes(
        req.headers.origin,
      )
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
          ws.compact = m.compact === true
          ws.orders = m.orders === true
        }
        if (!room && m.crew) {
          const { mode, size, visibility, operation, code: invite } = m.crew
          if (!['duo', 'team'].includes(mode) || ![0, 1, 2].includes(size)) return ws.close(1008)
          const fail = (message) => {
            send({ error: message })
            ws.close(1000)
          }
          let target
          if (operation === 'join') {
            if (!/^[A-Z0-9]{6}$/.test(invite)) return fail('Enter a six-character invite code.')
            target = rooms.get('crew:' + invite)
            if (!target) return fail('Crew not found on this server.')
          } else if (operation === 'find') {
            target = [...rooms.values()].find(
              (r) =>
                r.w.lobby?.open &&
                !r.w.lobby.duelCode &&
                !r.w.duel &&
                r.w.lobby.mode === mode &&
                r.w.actors[0].size === size &&
                r.w.crew.length < r.w.lobby.capacity &&
                r.w.actors[0].hp > 0,
            )
            if (!target) return fail('No open crew of this size yet. Create one to start.')
          } else if (operation === 'create') {
            if (rooms.size >= 32) return fail('All rooms are full.')
            let key
            do {
              key = randomBytes(3).toString('hex').toUpperCase()
            } while (rooms.has('crew:' + key))
            const w = expedition(size, m.crew.roof === true)
            w.crew = []
            w.multiplayer = true
            w.lobby = {
              mode,
              open: visibility === 'open',
              code: key,
              capacity: mode === 'duo' ? 2 : classes[size].berths,
              launched: false,
            }
            target = { w, clients: new Map(), inputs: {}, next: 1 }
            rooms.set('crew:' + key, target)
          } else return ws.close(1008)
          const { w } = target
          if (w.lobby.duelCode || w.duel) return fail('That crew is locked for a duel.')
          if (w.crew.length >= w.lobby.capacity) return fail('That house is full.')
          if (!w.actors[0].hp) return fail('That expedition has ended.')
          room = target
          code = 'crew:' + w.lobby.code
          player = person(room.next++, !w.crew.length)
          if (w.lobby.launched) player.ready = true
          w.crew.push(player)
          room.clients.set(ws, player)
          send({ id: player.id, code: w.lobby.code, crew: true })
          return
        }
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
          player = fit(actor(room.next++, road(z), z), [0, 1, 2].includes(m.size) ? m.size : 0)
          player.operator = person(player.id, true)
          player.yaw = z < 0 ? Math.PI : 0
          room.clients.set(ws, player)
          room.w.actors.push(player)
          send({ id: player.id, code })
          return
        }
        const w = room.w
        if (w.lobby) {
          const leader = w.crew[0] === player
          if (!w.lobby.launched) {
            if (leader && m.challenge) {
              const issue = board.request(room, m.challenge)
              if (issue) send({ notice: issue })
              return
            }
            if (w.lobby.duelCode) return
            if (m.launch && leader && readyToLaunch(room)) {
              w.lobby.launched = true
              w.active = true
            } else if (m.ready && !leader) player.ready = !player.ready
            if (leader && typeof m.open === 'boolean') w.lobby.open = m.open
            return
          }
          if (w.duel?.result) return
        }
        if (Array.isArray(m.action)) {
          const u = player.operator ?? player
          const seat = u.seat
          const done = w.lobby
            ? doJob(w, player, m.action)
            : ['seat', 'ladder', 'cancelClimb', 'slot', 'reload', 'sit', 'buy'].includes(m.action[0])
              ? doJob({ ...w, actors: [player], crew: [u] }, u, m.action)
              : action(w, player, m.action)
          if (u.seat !== seat || (done && ['ladder', 'cancelClimb'].includes(m.action[0])))
            delete room.inputs[player.id]
          if (!done && ['ladder', 'seat'].includes(m.action[0]) && ws.orders)
            send({ stationError: true })
          const [op, id] = m.action
          if (op === 'trade') send({ receipt: done ? id : false })
          else if (
            ws.orders &&
            ['take', 'stow', 'equip', 'buy', 'meal', 'supply', 'dispatch', 'sit'].includes(op)
          )
            send({ order: op, ok: !!done, cancelled: op === 'dispatch' && id === -1 })
        }
        // Let crews assign stations and prepare supplies before the bell.
        if (w.duel?.countdown) return
        if (m.input) {
          const { go, turn, fast, fire, x, y, z } = m.input
          if (![go, turn].every(Number.isFinite)) return
          room.inputs[player.id] = {
            go: Math.max(-1, Math.min(1, go)),
            turn: Math.max(-1, Math.min(1, turn)),
            look: m.input.look,
            duck: !!m.input.duck,
            jump: !!m.input.jump,
            third: !!m.input.third,
            strafe: !!m.input.strafe,
            crab: !!m.input.crab,
            fast: !!fast,
            brake: !!m.input.brake,
            fire: !!fire,
            x,
            y,
            z,
            expires: w.time + 0.45,
          }
        }
        if (!w.lobby && m.respawn && player.hp === 0 && room.w.time - player.death > 4) {
          const z = player.id % 2 ? 224 : -224
          Object.assign(player, fit(actor(player.id, road(z), z), player.size), {
            operator: person(player.id, true),
            kills: player.kills,
            death: 0,
          })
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
      if (room.w.crew) {
        stowPack(room.w.actors[0], player)
        board.cancel(room)
        room.w.crew = room.w.crew.filter((u) => u !== player)
        const leader = room.w.crew[0]
        if (leader) {
          leader.ready = true
          if (!room.w.crew.some((u) => u.seat === 'helm')) {
            delete room.inputs[leader.id]
            doJob(room.w, leader, ['seat', 'helm'])
          }
        }
      } else room.w.actors = room.w.actors.filter((a) => a !== player)
      if (!room.clients.size) rooms.delete(code)
    })
    ws.on('error', () => ws.terminate())
    ws.resetCount = () => (count = 0)
  })
  let tick = 0
  const timer = setInterval(() => {
    tick++
    const duels = new Set()
    for (const { w, inputs, duel } of rooms.values()) {
      for (const id in inputs) if (inputs[id].expires < w.time) delete inputs[id]
      if (duel) duels.add(duel)
      else if (!w.lobby) {
        const controls = {}
        for (const p of w.actors)
          if (p.hp) controls[p.id] = crewInput({ actors: [p], crew: [p.operator] }, inputs, 1 / 40)
        step(w, controls, 1 / 40)
      } else if (w.lobby.launched) step(w, { 1: crewInput(w, inputs, 1 / 40) }, 1 / 40)
    }
    for (const duel of duels) stepDuel(duel, 1 / 40)
    for (const { w, clients } of rooms.values()) {
      for (const p of w.actors) if (p.hp === 0 && !p.death) p.death = w.time
      if (tick % 2) continue
      // Cache positions never move. Only send active timers after a client's first full snapshot.
      let full, compact
      const snapshot = () => {
        const { chests, ...state } = w
        state.cooldowns = []
        for (const [i, c] of chests.entries()) if (c.ready > w.time) state.cooldowns.push([i, c.ready])
        return JSON.stringify(state)
      }
      for (const ws of clients.keys()) {
        if (tick % 40 === 0) ws.resetCount()
        if (ws.readyState !== 1 || ws.bufferedAmount >= 65536) continue
        if (ws.compact && ws.hasMap) ws.send((compact ??= snapshot()))
        else {
          ws.send((full ??= JSON.stringify(w)))
          ws.hasMap = true
        }
      }
      w.events.length = 0
    }
  }, 25)
  server.on('close', () => {
    clearInterval(timer)
    wss.close()
  })
}
