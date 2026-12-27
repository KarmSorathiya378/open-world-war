import { randomBytes } from 'node:crypto'
import { crewInput } from './src/crew.js'
import { step, world } from './src/game.js'
import { heading, road } from './src/land.js'

export const readyToLaunch = ({ w }) => w.crew.length >= 2 && w.crew.every((u) => u.ready)

// Only the host's challenge is public to the opponent. Crew invites and seats stay in each room.
export function challenges() {
  const offers = new Map()
  function cancel(room) {
    const lobby = room.w.lobby
    if (lobby.duelCode) {
      offers.delete(lobby.duelCode)
      delete lobby.duelCode
    }
  }
  function request(room, challenge) {
    if (challenge === 'cancel') return cancel(room)
    if (room.w.lobby.duelCode) return 'Cancel your current challenge first.'
    if (!readyToLaunch(room)) return 'At least two pilots must be aboard and everyone must be ready.'
    if (challenge === 'host') {
      let code
      do {
        code = 'D' + randomBytes(3).toString('hex').toUpperCase()
      } while (offers.has(code))
      room.w.lobby.duelCode = code
      offers.set(code, room)
      return
    }
    const host = offers.get(challenge)
    if (!host || host === room || !readyToLaunch(host))
      return 'No crew is waiting with that challenge code.'
    cancel(host)
    startDuel([host, room])
  }
  return { request, cancel }
}

function startDuel(teams) {
  const arena = world(true)
  const duel = { teams, arena, countdown: 5, finished: false }
  // Pilot IDs are local to a crew. Projectile ownership uses the two distinct house IDs.
  arena.actors = teams.map(({ w }, index) => {
    const p = w.actors[0],
      // Both road positions are ~33 m from Copperwind, outside trading and pickup range.
      z = index ? -21.4 : 27
    Object.assign(p, { id: index + 1, x: road(z), z })
    return p
  })
  for (const [i, room] of teams.entries()) {
    const { w } = room,
      house = arena.actors[i],
      rival = arena.actors[1 - i]
    house.yaw = heading(house, rival)
    room.duel = duel
    w.lobby.launched = true
    w.lobby.open = false
    w.active = true
    w.actors = [house, rival]
    w.chests = arena.chests
    w.duel = { countdown: 5, result: null }
  }
}

export function stepDuel(match, dt) {
  if (match.finished) return
  const { arena, teams } = match
  const forfeit = teams.find((t) => !t.w.crew.length)
  if (forfeit) forfeit.w.actors[0].hp = 0
  else if (match.countdown > 0) match.countdown = Math.max(0, match.countdown - dt)
  else {
    const controls = {}
    for (const { w, inputs } of teams) controls[w.actors[0].id] = crewInput(w, inputs, dt)
    step(arena, controls, dt)
  }
  match.finished = arena.actors.some((p) => p.hp === 0)
  for (const { w } of teams) {
    w.duel.countdown = Math.ceil(match.countdown)
    w.time = arena.time
    w.shots = arena.shots
    w.events.push(...arena.events)
    if (match.finished) {
      w.duel.forfeit = !!forfeit
      w.duel.result =
        !w.actors[0].hp && !w.actors[1].hp ? 'draw' : w.actors[0].hp ? 'victory' : 'defeat'
      w.duel.countdown = 0
    }
  }
  arena.events.length = 0
}
