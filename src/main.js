import * as T from 'three'
import { landscape, V } from './environment.js'
import { Rig, kit } from './rig.js'
import { world, step, action, deck, materials, parts } from './game.js'
import { height, clamp, wrap, distance, radius, blocked } from './land.js'
import { makeUI } from './ui.js'
import { effects } from './effects.js'

const canvas = document.getElementById('world')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.18, 1800)
if (!canvas.getContext('webgl2', { antialias: true, alpha: false })) {
  document.querySelector('#loading').textContent =
    'Enable browser hardware acceleration and WebGL 2, then reload.'
  throw Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
})
renderer.shadowMap.type = T.PCFShadowMap
const env = landscape(scene)
const settings = { quality: 1, sound: true, sunset: false }
const fx = effects(scene, settings)
const rigs = new Map(),
  boxes = []
const keys = new Set(),
  cursor = new T.Vector2()
const ray = new T.Raycaster(),
  hitBox = new T.Box3()
const saveKey = 'oww:solo:1'
let w = world(),
  p = w.actors[0],
  room = '',
  socket = null,
  pilot = 1
let paused = false,
  started = false,
  drag = false,
  fire = false,
  sight = false,
  off = -0.5,
  dir = -0.5,
  orbit = 0.12,
  range = 25,
  sightPitch = -0.075
let last = performance.now(),
  lastUI = 0,
  lastSave = 0,
  freeUntil = 0,
  impact = 0,
  lastSend = 0,
  trigger = false,
  finishAt = 0
try {
  Object.assign(settings, JSON.parse(localStorage.getItem('oww:settings') || '{}'))
  const save = JSON.parse(localStorage.getItem(saveKey))
  if (save?.version === 1 && save.world.actors[0].hp > 0 && save.world.actors.length === 6) {
    w = save.world
    p = w.actors[0]
    w.active = false
  }
} catch {
  /* Storage is optional in private browsing. */
}
function save() {
  try {
    localStorage.setItem('oww:settings', JSON.stringify(settings))
    if (!w.multiplayer)
      localStorage.setItem(
        saveKey,
        JSON.stringify({ version: 1, world: { ...w, events: [], shots: [] } }),
      )
  } catch {
    /* Continue in memory when storage is disabled. */
  }
}
function apply() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, [0.7, 1, 1.6][settings.quality]))
  renderer.setSize(innerWidth, innerHeight)
  renderer.shadowMap.enabled = settings.quality > 0
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  save()
}
apply()
addEventListener('resize', apply)
const ui = makeUI({
  state: () => ({ w, p, settings, room }),
  apply,
  act,
  join,
  reset,
  pause: (on) => {
    paused = on
    clearInput()
    save()
  },
})
function clearInput() {
  keys.clear()
  drag = fire = trigger = false
}
function send(msg) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(msg))
}
function act(a) {
  if (w.multiplayer) send({ action: a })
  else action(w, p, a)
  if (a[0] === 'sit') fx.sound('servo')
  if (a[0] === 'buy') {
    fx.sound('craft')
    save()
  }
}
function resetCamera() {
  clearInput()
  sight = false
  orbit = 0.12
  range = 25
  off = -0.5
  finishAt = 0
  document.getElementById('hud').className = ''
  ui.open()
}
function reset(op) {
  if (op === 'respawn') {
    if (w.time - p.death <= 4) {
      const el = document.querySelector('[data-do="respawn"]')
      el.textContent = 'Redeploy in ' + Math.ceil(4 - (w.time - p.death)) + 's'
      setTimeout(() => {
        el.textContent = 'Redeploy'
      }, 1000)
    } else send({ respawn: true })
    return
  }
  if (socket) {
    const old = socket
    socket = null
    old.close()
  }
  pilot = 1
  room = ''
  if (op === 'leave' && solo) {
    w = solo
    solo = null
  } else w = world()
  p = w.actors[0]
  resetCamera()
  save()
}
let solo = null
function join(code) {
  if (socket) return
  save()
  const ws = new WebSocket(
    (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/arena',
  )
  socket = ws
  ws.onopen = () => send({ join: code })
  ws.onmessage = (e) => {
    if (ws !== socket) return
    const data = JSON.parse(e.data)
    if (data.id) {
      pilot = data.id
      room = data.code
      return
    }
    const player = data.actors.find((a) => a.id === pilot)
    if (!player) return
    const entering = !w.multiplayer
    if (entering) solo = w
    w = data
    p = player
    if (entering || (p.hp && ui.panel === 'dead')) resetCamera()
    handleEvents()
  }
  ws.onclose = () => {
    if (socket !== ws) return
    socket = null
    if (w.multiplayer) {
      reset('leave')
      ui.toast('Connection lost · Solo expedition restored')
    } else ui.networkError('Could not join. Use a running arena server with an available slot.')
  }
}
function toggle(which) {
  if (['dead', 'won'].includes(ui.panel)) return
  if (which === 'settings' && ui.panel) ui.open()
  else ui.open(ui.panel === which ? '' : which)
}
function toggleSight() {
  sight = !sight
  off = 0
  freeUntil = 0
  document.getElementById('hud').classList.toggle('sight', sight)
}
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    if (sight && !paused) toggleSight()
    else toggle('settings')
    return
  }
  if (e.target.tagName === 'INPUT') return
  if (e.code === 'Space') e.preventDefault()
  if (e.repeat) return
  fx.unlock()
  if (e.code === 'KeyB') return toggle('workshop')
  if (e.code === 'KeyM') return toggle('map')
  if (paused) return
  keys.add(e.code)
  if (e.code === 'KeyH') document.getElementById('hud').hidden = !document.getElementById('hud').hidden
  if (e.code === 'Space') act(['sit'])
  if (e.code === 'KeyC') toggleSight()
  if (e.code === 'KeyR') act(['reload'])
  if (/^Digit[123]$/.test(e.code)) act(['slot', Number(e.key) - 1])
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  clearInput()
  save()
  if (w.multiplayer) send({ input: { go: 0, turn: 0 } })
})
addEventListener('pagehide', save)
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  fx.unlock()
  canvas.setPointerCapture(e.pointerId)
  if (e.button === 2) drag = true
  if (e.button === 0) {
    trigger = fire = true
    point(e)
  }
}
function point(e) {
  cursor.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight)
}
canvas.onpointermove = (e) => {
  if (paused) return
  point(e)
  if (drag) {
    off = wrap(off + e.movementX * 0.005)
    freeUntil = performance.now() + 1600
    if (sight) sightPitch = clamp(sightPitch - e.movementY * 0.004, -0.93, 0.87)
    else orbit = clamp(orbit + e.movementY * 0.004, -0.06, 0.91)
  }
}
addEventListener('pointerup', (e) => {
  if (e.button === 2) drag = false
  if (e.button === 0) fire = false
})
canvas.onwheel = (e) => {
  range = clamp(range + e.deltaY * 0.024, 14, 48)
}
function placeCamera(dt, now) {
  if (!drag && !sight && now > freeUntil && (Math.abs(p.vel) > 0.1 || p.turn))
    off *= Math.exp(-dt * 2.6)
  dir = wrap(p.yaw + off)
  const y = deck(p)
  if (sight) {
    camera.fov = 43
    camera.position.set(p.x, y + 6.42, p.z)
    camera.lookAt(p.x + Math.sin(dir), y + 6.42 + Math.tan(sightPitch), p.z - Math.cos(dir))
  } else {
    camera.fov = 52
    let h = y + 1.48
    const x = p.x - Math.sin(dir) * range * Math.cos(orbit),
      z = p.z + Math.cos(dir) * range * Math.cos(orbit)
    let camY = Math.max(height(x, z) + 2, h + range * Math.sin(orbit))
    for (let i = 3; i <= 20; i++) {
      const f = i / 20,
        tx = p.x + (x - p.x) * f,
        tz = p.z + (z - p.z) * f
      const base = height(tx, tz),
        building = blocked({ x: tx, z: tz, y: base })
      const minY = building ? building.top + 1 : base + 1.2
      camY = Math.max(camY, h + (minY - h) / f)
    }
    camera.position.set(x, camY, z)
    camera.lookAt(p.x, h, p.z)
  }
  camera.updateProjectionMatrix()
  if (impact > 0.005) {
    camera.position.y += impact * (Math.random() - 0.5)
    impact *= Math.exp(-dt * 13)
  }
  camera.updateMatrixWorld()
}
function input() {
  const obj = {
    go: Number(keys.has('KeyW')) - Number(keys.has('KeyS')),
    turn: Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
    fast: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    fire: fire || trigger,
  }
  if (!sight && !obj.fire) return obj
  ray.setFromCamera(sight ? new T.Vector2() : cursor, camera)
  let target = V(),
    limit = 510
  for (const a of w.actors) {
    if (a === p || !a.hp) continue
    hitBox.min.set(a.x - 3.4, height(a.x, a.z), a.z - 3.4)
    hitBox.max.set(a.x + 3.4, deck(a) + 5.9, a.z + 3.4)
    const hit = ray.ray.intersectBox(hitBox, V())
    if (hit && hit.distanceTo(camera.position) < limit) {
      limit = hit.distanceTo(camera.position)
      target = ray.ray.at(limit + 1, V())
    }
  }
  // Sample terrain along the view ray instead of traversing every ground triangle.
  if (limit === 510)
    for (let d = 1; d <= limit; d += 0.8) {
      ray.ray.at(d, target)
      if (target.y <= Math.max(0, height(target.x, target.z)) || blocked(target)) break
    }
  return { ...obj, x: target.x, y: target.y, z: target.z }
}
function handleEvents() {
  for (const ev of w.events) {
    if (ev.type === 'fire') {
      if (ev.owner === p.id) impact = ev.kind === 1 ? 0.08 : 0.35
      fx.blast(ev, p)
    }
    if (ev.type === 'burst') fx.burst(ev, p)
    if (ev.type === 'loot' && ev.id === p.id) {
      ui.toast('+45 timber　 +32 metal　 +7 gears')
      fx.sound('craft')
    }
    if (ev.type === 'hit') {
      if (ev.id === p.id) {
        ui.hurt()
        impact = 0.42
      }
      if (ev.by === p.id) {
        ui.toast(
          ev.kill
            ? 'Rival destroyed · +65 timber  +55 metal  +12 gears'
            : `−${ev.hit} HP　 ${materials[ev.mat].name} · ${parts[ev.part]}`,
        )
      }
      if (ev.kill) fx.burst({ ...ev, kind: 2 }, p, true)
    }
  }
  w.events.length = 0
}
function crate() {
  const { box, finish } = kit()
  box(0x925426, 0, 0.86, 0, 2.64, 1.7, 1.94)
  for (const s of [-1, 1]) {
    box(0x373937, s * 0.91, 0.96, 0, 0.22, 1.94, 2.06)
    for (const h of [0.16, 1.57]) box(0x472e18, 0, h, s, 2.77, 0.23, 0.13)
    box(0xffcf54, 0, 0.9, s * 1.06, 0.53, 0.53, 0.1, 0, 0, 0.785, 'glow')
  }
  return finish(new T.Group())
}
function pin(a, y, icon) {
  const pt = V(a.x, y, a.z).project(camera)
  if (pt.z > 1 || pt.z < 0 || Math.abs(pt.x) > 0.94 || Math.abs(pt.y) > 0.74) return ''
  const x = (pt.x + 1) * 50,
    h = (1 - pt.y) * 50
  if (!sight && Math.abs(x - 50) < 12 && h > 24 && h < 82) return ''
  return `<div class="${icon}" style="left:${x}%;top:${h}%;--v:${a.hp / (a.bot ? 4.7 : 10)}%">${Math.floor(distance(a, p))} m<i></i></div>`
}
const chest = crate()
function drawEntities(dt) {
  let markers = ''
  for (const [id, rig] of rigs)
    if (
      !w.actors.some((a) => a.id === id && a.hp && distance(p, a) < 230) ||
      rig.enemy === (p.id === id)
    ) {
      scene.remove(rig.root)
      rigs.delete(id)
    }
  for (const a of w.actors) {
    if (!a.hp || distance(p, a) >= 230) continue
    if (!rigs.has(a.id)) rigs.set(a.id, new Rig(scene, a !== p))
    const rig = rigs.get(a.id)
    rig.update(a, w.time, dt, p === a ? fx.step : null)
    if (a === p && sight) rig.root.visible = false
    if (a !== p) markers += pin(a, deck(a) + 8, 'hostile')
    if (w.time > (rig.puffAt || 0) && rig.root.visible) {
      rig.puffAt = w.time + 0.24
      fx.smoke(rig.body.localToWorld(V(-1.39, 7.3, 0.57)), a.hp < 200)
    }
  }
  for (const mesh of boxes) if (mesh) mesh.visible = false
  for (const [i, c] of w.chests.entries()) {
    const d = distance(p, c)
    if (c.ready > w.time || d > 155) continue
    if (!boxes[i]) {
      boxes[i] = chest.clone()
      scene.add(boxes[i])
    }
    const mesh = boxes[i]
    mesh.visible = true
    mesh.position.set(c.x, height(c.x, c.z), c.z)
    if (d < 67) markers += pin(c, mesh.position.y + 3, 'salvage')
  }
  return markers
}

function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 0.12)
  last = now
  if (paused && !w.multiplayer) {
    if (ui.panel === 'map') ui.update(dir, '')
    requestAnimationFrame(loop)
    return
  }
  placeCamera(dt, now)
  const cmd = paused ? { go: 0, turn: 0 } : input()
  if (w.multiplayer) {
    if (now - lastSend > 38 || trigger) {
      send({ input: cmd })
      lastSend = now
      trigger = false
    }
  } else {
    if (cmd.go || cmd.fire || cmd.turn) w.active = true
    const frames = Math.max(1, Math.ceil(dt * 60))
    for (let n = 0; n < frames; n++) step(w, { 1: cmd }, dt / frames)
    trigger = false
    handleEvents()
    if (now - lastSave > 3500) {
      lastSave = now
      save()
    }
  }
  if (p.hp && w.multiplayer) finishAt = 0
  if (!p.hp || (!w.multiplayer && w.actors.slice(1).every((a) => !a.hp))) {
    if (!finishAt) finishAt = now + 1100
    if (now > finishAt && !['dead', 'won'].includes(ui.panel)) ui.open(p.hp ? 'won' : 'dead')
  }
  if (Math.hypot(p.x, p.z) > radius - 6 && cmd.go) ui.toast('Valley boundary · Turn back')
  else if (p.sit && p.lift === 0 && cmd.go) ui.toast('Press Space to stand before driving')
  else if (cmd.go && !p.vel && p.lift === 1) ui.toast('Path blocked · Reverse and turn')
  placeCamera(0, now)
  env.update(p, w.time, settings)
  const markers = drawEntities(dt)
  fx.update(dt, w)
  renderer.render(scene, camera)
  if (now - lastUI > 60 || !started) {
    ui.update(dir, markers)
    lastUI = now
  }
  if (!started) {
    started = true
    document.getElementById('loading').remove()
  }
  requestAnimationFrame(loop)
}
T.DefaultLoadingManager.onLoad = () => {
  if (!started) {
    last = performance.now()
    requestAnimationFrame(loop)
  }
}
T.DefaultLoadingManager.onError = (url) => console.warn('Could not load texture', url)
