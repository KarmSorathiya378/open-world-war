import { valleyScene } from './valley.js'
import { aloft, climbing, ring } from './deck.js'
import * as T from 'three'
import { clearPath, crossHull, intercept, obstruction, openArc, sightTrack } from './aim.js'
import { bufferRatio, diagnostics, governor, cadence } from './performance.js'
import { film } from './film.js'
import { landscape, V } from './environment.js'
import { Rig, kit, weatherSurfaces } from './rig.js'
import { climateAt } from './climate.js'
import { lanterns } from './lanterns.js'
import {
  guns,
  mounts,
  muzzle,
  firingSolution,
  hitPart,
  reloadTime,
  step,
  deck,
  materials,
  parts,
  scale,
  hull,
} from './game.js'
import { expedition, practice, slotFor, person, crewInput, doJob, nearby } from './crew.js'
import { dispatchMenu } from './launch.js'
import { Cabin } from './cabin.js'
import { createMarkets } from './market-scene.js'
import { villages } from './villages.js'
import { settlements } from './settlements.js'
import { billow } from './pennant.js'
import { saveKey, settingsKey, checkpoint, restore, preferences } from './save.js'
import { payout } from './dispatch.js'
import { paintStudio, pilotStudio } from './studio.js'
import { goods } from './trade.js'
import { height, clamp, wrap, heading, distance, radius, blocked, marketNear, markets } from './land.js'
import { makeUI } from './ui.js'
import { effects } from './effects.js'
import { MotionBuffer } from './motion.js'

// Both comparison builds enter the same disposable Kestrel expedition.
const valley = import.meta.env.MODE === 'valley'
const study = valley || import.meta.env.MODE === 'reference'
const canvas = document.getElementById('world')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.045, 3700)
if (
  !canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
) {
  document.querySelector('#loading').textContent =
    'WebGL 2 unavailable. Update the graphics driver and restart the game.'
  throw Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
})
renderer.shadowMap.type = T.PCFShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.97
const env = valley ? valleyScene(scene, renderer) : landscape(scene)
const present = valley ? () => renderer.render(scene, camera) : film(renderer, scene, camera, env.sky)
const updateVillages = valley ? () => {} : villages(scene, env.groundMesh.userData.shade)
const updateSettlements = valley ? () => {} : settlements(scene, env.groundMesh.userData.shade)
const updateMarkets = valley ? () => {} : createMarkets(scene)
const updateLanterns = valley ? () => {} : lanterns(scene)
const settings = preferences(null)
let climate = climateAt(0)
const fx = effects(scene, settings)
const rigs = new Map(),
  boxes = []
const keys = new Set(),
  cursor = new T.Vector2()
const ray = new T.Raycaster(),
  center = new T.Vector2()
const shouldRender = cadence()
const monitor = diagnostics(renderer),
  budget = governor()
let factor = 1,
  lastQuality = -1,
  lastCap,
  lastAdaptive,
  orbitGoal = 0,
  roll = 0,
  kick = 0,
  chaseYaw = 0
let damaged = false,
  storageWarning = false
let w = expedition(),
  p = w.actors[0],
  room = '',
  socket = null,
  pilot = 1
let paused = false,
  started = false,
  pointer = null,
  jump = false,
  walkingView = 'person',
  onLadder = false,
  drag = false,
  fire = false,
  gyro = false,
  previousYaw = 0,
  shoulder = 1,
  sight = false,
  off = -0.5,
  dir = -0.5,
  orbit = 0.12,
  range = 31,
  targetRange = 31,
  cameraReach = 1,
  cameraFloor = null,
  zoomGoal = 43,
  sightZoom = 43,
  sightPitch = -0.075
let last = performance.now(),
  lastUI = 0,
  lastSave = 0,
  freeUntil = 0,
  impact = 0,
  lastSend = 0,
  trigger = false,
  finishAt = 0
let view = 'outside',
  look = 0,
  pitch = 0,
  choosing = true,
  hasSave = false,
  solo,
  roam = person(1, true)
const cabin = new Cabin(scene)
const motion = new MotionBuffer()
function me() {
  return w.crew?.find((m) => m.id === pilot) ?? p.operator ?? roam
}
function state() {
  return { w, p, settings, climate, room, view, you: me(), crew: w.crew ?? [me()] }
}
try {
  const savedPreferences = study ? '{}' : localStorage.getItem(settingsKey)
  Object.assign(settings, preferences(savedPreferences))
  if (!savedPreferences) {
    const gl = renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    if (debug && /llvmpipe|swiftshader|softpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))
      settings.quality = 0
  }
  if (study)
    Object.assign(settings, {
      quality: 1,
      adaptive: false,
      steady: true,
      daytime: 'day',
      weather: 'clear',
    })
  walkingView = settings.walkView
  const raw = study ? null : localStorage.getItem(saveKey)
  const previous = restore(raw)
  if (previous) {
    w = previous
    p = w.actors[0]
    hasSave = true
  } else damaged = raw !== null
} catch {
  storageWarning = true
}
solo = w
function save() {
  if (study) return
  try {
    if (!w.multiplayer && !w.drill && !choosing && !damaged) {
      if (p.hp && w.actors.slice(1).some((a) => a.hp)) {
        localStorage.setItem(saveKey, checkpoint(w))
        hasSave = true
      } else {
        localStorage.removeItem(saveKey)
        hasSave = false
      }
    }
    localStorage.setItem(settingsKey, JSON.stringify(settings))
    storageWarning = false
  } catch {
    storageWarning = true
  }
  document.getElementById('storage-warning')?.toggleAttribute('hidden', !storageWarning)
}
function resizeBuffer() {
  renderer.setDrawingBufferSize(
    innerWidth,
    innerHeight,
    bufferRatio(innerWidth, innerHeight, devicePixelRatio, settings.quality, factor),
  )
  canvas.style.width = '100%'
  canvas.style.height = '100%'
}
function apply() {
  if (
    lastQuality !== settings.quality ||
    lastAdaptive !== settings.adaptive ||
    lastCap !== settings.cap
  ) {
    lastCap = settings.cap
    lastQuality = settings.quality
    lastAdaptive = settings.adaptive
    factor = 1
    budget.reset()
  }
  resizeBuffer()
  renderer.shadowMap.enabled = settings.quality > 0
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  save()
}
apply()
addEventListener('resize', apply)
const ui = makeUI({
  previewPaint: paintStudio(renderer),
  previewPilot: pilotStudio(renderer),
  state,
  apply,
  act,
  command,
  reset,
  pause(on) {
    paused = on
    if (on) {
      releaseLook()
      if (w.multiplayer) send({ input: { go: 0, turn: 0 } })
    }
    if (on && !w.multiplayer) fx.ambience(null)
    clearInput()
    save()
  },
})
const menu = dispatchMenu({
  state,
  preview,
  connect,
  importSave() {
    const picker = document.createElement('input')
    picker.type = 'file'
    picker.accept = '.json'
    picker.onchange = async () => {
      const file = picker.files[0]
      if (!file) return
      try {
        const next = file.size < 2 ** 20 && restore(await file.text())
        if (!next) return menu.fail('Choose a valid Open World War v2 checkpoint.')
        if (
          !choosing ||
          socket ||
          ((hasSave || damaged) && !confirm('Replace the saved solo expedition?'))
        )
          return
        localStorage.setItem(saveKey, checkpoint(next))
        hasSave = true
        damaged = false
        solo = next
        start()
      } catch {
        menu.fail('Could not import this save. Check file and storage access.')
      }
    }
    picker.click()
  },
  command,
  start,
  drill,
  challenge: (challenge) => send({ challenge }),
})
function preview(size, roof = false) {
  w = expedition(size, roof)
  p = w.actors[0]
  off = -0.6
  roll = chaseYaw = kick = 0
  orbit = orbitGoal = 0.028
  cameraFloor = null
  cameraReach = 1
  range = targetRange = 26 + size * 5
}
function choose(back = false) {
  if (study) return loadStudy()
  releaseLook()
  if (!w.multiplayer && !w.drill && !choosing) {
    save()
    solo = w
  }
  choosing = true
  ui.open()
  clearInput()
  view = 'outside'
  sight = false
  cabin.root.visible = false
  preview(solo.actors[0].size)
  menu.show(hasSave, back)
}
if (!study) choose()
function loadStudy() {
  w = expedition(0, true)
  w.actors.length = 1
  w.chests = []
  p = w.actors[0]
  enter()
  off = 0.72
  orbit = orbitGoal = 0.195
  range = targetRange = 19.4
  document.getElementById('hud').hidden = true
}
function start(size, roof = false) {
  if (size !== undefined && damaged) {
    if (
      !confirm(
        'The old checkpoint could not be read. Replace it with a new expedition? Cancel to keep the original.',
      )
    )
      return
    damaged = false
  }
  fx.unlock()
  if (size !== undefined) solo = expedition(size, roof)
  w = solo
  p = w.actors[0]
  pilot = 1
  room = ''
  enter()
}
function drill(size, roof = false) {
  fx.unlock()
  w = practice(size, roof)
  p = w.actors[0]
  pilot = 1
  room = ''
  enter()
  if (!roof) toggleSight()
}
function enter() {
  choosing = false
  env.prints.reset()
  menu.hide()
  ui.begin(p)
  clearInput()
  finishAt = 0
  impact = hitUntil = 0
  rigs.forEach((rig) => rig.root.removeFromParent())
  rigs.clear()
  cabin.reset()
  fx.reset()
  hurtUntil = 0
  cameraFloor = null
  cameraReach = 1
  range = targetRange = 32 + 5 * p.size
  roll = chaseYaw = kick = 0
  orbit = orbitGoal = w.duel ? 0.39 : 0.076
  off = w.duel ? -0.29 : -0.48
  onLadder = false
  view = me().seat === 'walk' ? walkingView : 'outside'
  sight = false
  look = me().look || 0
  pitch = 0
  document.getElementById('hud').hidden = false
  document.getElementById('hud').className = ''
  if (me().seat.startsWith('gun')) showSeat(me().seat)
  ui.open()
  save()
}
function captureLook() {
  if (
    !settings.freeLook ||
    paused ||
    choosing ||
    document.pointerLockElement ||
    !canvas.requestPointerLock
  )
    return
  canvas.requestPointerLock()?.catch(() => {})
}
function releaseLook() {
  if (document.pointerLockElement === canvas) document.exitPointerLock()
}
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) clearInput()
  else if (choosing || paused) releaseLook()
})
function clearInput() {
  jump = false
  keys.clear()
  if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
  pointer = null
  drag = fire = trigger = false
  orbitGoal = orbit
}
function send(msg) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(msg))
}
function receipt(id) {
  const item = goods.find((i) => i.id === id)
  ui.receipt(
    item
      ? item.name + ' purchased · −' + item.price + ' crowns'
      : 'Purchase declined. Check funds, range and crew role.',
  )
  if (item) fx.sound('craft')
}
function orderResult(order, ok, cancelled) {
  if (order === 'sit') {
    if (ok) fx.sound('servo')
    return
  }
  const messages = {
    take: 'Moved to your field pack.',
    stow: 'Returned to the lodge chest.',
    equip: 'Supplies issued from your pack.',
    buy: 'Workshop changes applied.',
    meal: 'Meal served · 20% faster for 60 seconds.',
    supply: 'Two spare magazines crafted · −6 metal',
    dispatch: cancelled
      ? 'Cargo returned. No reward claimed.'
      : 'Cargo aboard. Follow the compass to the village.',
  }
  if (!(order in messages)) return
  if (ok) fx.sound('craft')
  ui.receipt(ok ? messages[order] : 'Order declined. Check supplies, location and crew role.')
}
function act(a) {
  if (w.multiplayer) {
    send({ action: a })
    return
  }
  const done = doJob(w, me(), a)
  if (a[0] === 'trade') receipt(done ? a[1] : false)
  else orderResult(a[0], done, a[1] === -1)
  if (done) save()
  return done
}
function command(op, el) {
  if (study && op === 'export') return ui.toast('The valley study uses a temporary expedition.')
  if (op === 'export' && !w.drill && !w.multiplayer && p.hp) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([checkpoint(w)], { type: 'application/json' }))
    a.download = 'Stonepine-expedition.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    return
  }
  if (op === 'dispatch') return w.drill ? reset('leave') : choose(true)
  if (op === 'leave') return reset('leave')
  if (op === 'copy') {
    const code = w.lobby?.duelCode ?? room
    if (!navigator.clipboard) {
      el.textContent = code
      return
    }
    navigator.clipboard
      .writeText(code)
      .then(() => (el.textContent = 'Copied'))
      .catch(() => (el.textContent = code))
    return
  }
  if (op === 'launch' || op === 'ready') return send({ [op]: true })
  if (op === 'view') return switchView()
  if (op === 'walk') return walk()
  if (op === 'use') return use()
  if (op === 'repair') return act(['buy', 'repair'])
  if (op.startsWith('weapon ')) return chooseWeapon(Number(op.split(' ')[1]))
  const [a, b] = op.split(' ')
  act([a, Number(b)])
}
function reset(op) {
  if (study) return loadStudy()
  releaseLook()
  if (op === 'respawn') {
    send({ respawn: true })
    ui.toast('Redeploy after four seconds')
    return
  }
  const ws = socket
  socket = null
  ws?.close()
  pilot = 1
  room = ''
  roam = person(1, true)
  if (op === 'restart') return w.drill ? drill(p.size, w.drill.roof) : start(p.size)
  w = solo
  p = w.actors[0]
  choosing = true
  choose()
}
function connect(payload, endpoint) {
  if (socket) return
  let ws
  try {
    ws = new WebSocket(
      endpoint ?? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/arena',
    )
  } catch {
    return menu.fail('Could not connect. Use a secure wss:// server or local host.')
  }
  socket = ws
  motion.clear()
  ws.onopen = () => send({ ...payload, compact: true, orders: true })
  ws.onmessage = (e) => {
    if (ws !== socket) return
    const data = JSON.parse(e.data)
    if (data.stationError) return ui.toast('Station unavailable · Check distance and crew')
    if ('order' in data) return orderResult(data.order, data.ok, data.cancelled)
    if ('receipt' in data) return receipt(data.receipt)
    if (data.notice) return menu.fail(data.notice)
    if (data.error) {
      socket = null
      ws.close()
      menu.fail(data.error)
      return
    }
    if (data.id) {
      pilot = data.id
      room = data.code
      return
    }
    const player = data.lobby ? data.actors[0] : data.actors.find((a) => a.id === pilot)
    if (!player) return
    if (data.cooldowns) {
      data.chests = w.chests
      for (const [index, ready] of data.cooldowns) data.chests[index].ready = ready
    }
    const previous = me().seat
    w = data
    p = player
    if (w.lobby && !w.lobby.launched) {
      range = 26 + p.size * 5
      menu.lobby()
      return
    }
    motion.receive(w, performance.now())
    if (choosing || (p.hp && ui.panel === 'dead')) enter()
    else if (previous !== me().seat) showSeat(me().seat)
    handleEvents()
  }
  ws.onclose = () => {
    if (socket !== ws) return
    const inGame = !choosing
    socket = null
    if (w.multiplayer) reset('leave')
    menu.fail(
      inGame
        ? 'Connection lost. Solo progress is safe.'
        : 'Could not connect. Check the code or server.',
    )
  }
}
function switchView() {
  if (climbing(me())) return
  if (me().seat === 'walk') {
    view = settings.walkView = walkingView = view === 'person' ? 'eyes' : 'person'
    save()
  } else if (me().seat === 'helm') {
    if (view === 'outside') {
      look = off
      view = 'helm'
    } else {
      off = look
      view = 'outside'
    }
  } else return toggleSight()
  sight = false
  document.getElementById('hud').classList.remove('sight')
}
function station(seat) {
  if (seat !== 'walk' && w.crew?.some((u) => u !== me() && u.seat === seat))
    return ui.toast('Station occupied')
  const ok = act(['seat', seat])
  clearInput()
  if (!w.multiplayer) {
    if (!ok) return ui.toast('Approach the correct station first')
    showSeat(seat)
  }
}
function showSeat(seat) {
  look = 0
  pitch = 0
  clearInput()
  if (seat.startsWith('gun')) {
    view = 'outside'

    if (!sight) toggleSight()
    off = seat === 'gun1' ? Math.PI / 2 : seat === 'gun2' ? -Math.PI / 2 : 0
  } else {
    if (seat === 'walk' && aloft(me())) look = off
    view = seat === 'helm' ? 'helm' : walkingView
    sight = false
    document.getElementById('hud').classList.remove('sight')
  }
}
function walk() {
  if (climbing(me())) {
    act(['cancelClimb'])
    clearInput()
    return
  }
  if (me().seat === 'walk' && aloft(me())) return ui.toast('Return to the aft hatch · E to descend')
  if (me().seat === 'walk') station('helm')
  else station('walk')
}
function tradeHere() {
  if (marketNear(p)) return toggle('market')
  const target = markets.reduce((a, b) => (distance(p, a) < distance(p, b) ? a : b))
  return ui.toast(
    target.name + ' Market · ' + Math.round(distance(p, target)) + ' m · Press M for the map',
  )
}
function use() {
  if (me().seat === 'helm' && marketNear(p)) return tradeHere()
  const u = me()
  if (climbing(u)) return ui.toast('W climb · S descend · F cancel')
  if (u.seat !== 'walk') return walk()
  const target = nearby(u)
  if (!target) return ui.toast('Approach the wheel, a gun or a supply rack')
  if (target.id === 'ladder') {
    if (w.crew?.some(climbing)) return ui.toast('Ladder occupied')
    if (u.jumpY > 0) return ui.toast('Land before climbing')
    clearInput()
    act(['ladder'])
    fx.sound('servo')
    return
  }
  if (['magazine', 'pantry'].includes(target.id)) ui.open(target.id)
  else station(target.id)
}
function toggle(which) {
  if (['dead', 'won'].includes(ui.panel)) return
  if (which === 'settings' && ui.panel) ui.open()
  else ui.open(ui.panel === which ? '' : which)
}
function toggleSight() {
  track(w, null, false)
  if (me().seat === 'walk') return ui.toast('Take the helm or a gun first')
  if (me().seat === 'helm' && p.slot === 0 && ring(p))
    return ui.toast('Use the aft ladder to man the rotary')
  view = 'outside'
  sight = !sight
  gyro = me().seat.startsWith('gun')
  previousYaw = p.yaw
  const s = slotFor(p, me())
  off = !sight || s === 0 ? 0 : ((s === 1 ? 1 : -1) * Math.PI) / 2
  sightZoom = zoomGoal = 43
  sightPitch = -0.075
  kick = chaseYaw = roll = 0
  cameraFloor = null
  cameraReach = 1
  freeUntil = 0
  document.getElementById('hud').classList.toggle('sight', sight)
}
addEventListener('keydown', (e) => {
  if (e.code === 'F3' && !e.repeat) {
    e.preventDefault()
    monitor.toggle()
    return
  }
  if (choosing) return
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return
  if (!paused && e.code.startsWith('Arrow')) e.preventDefault()
  if (e.code === 'Tab' && !paused && !e.repeat) {
    e.preventDefault()
    if (document.pointerLockElement) releaseLook()
    else captureLook()
    return
  }
  if (e.code === 'Escape' && !e.repeat) {
    releaseLook()
    if (sight && !paused) toggleSight()
    else toggle('settings')
    return
  }
  if (e.target.tagName === 'INPUT') return
  if (e.code === 'Space') e.preventDefault()
  if (e.repeat) return
  fx.unlock()
  if (e.code === 'KeyY' && !paused && view === 'outside' && !sight && marketNear(p)) releaseLook()
  if (e.code === 'KeyT') return tradeHere()
  if (e.code === 'KeyB') return toggle('workshop')
  if (e.code === 'KeyJ' && !w.drill) return toggle('journal')
  if (e.code === 'KeyM') return toggle('map')
  if (paused) return
  keys.add(e.code)
  if (e.code === 'KeyG' && w.drill) return drill(p.size, w.drill.roof)
  if (e.code === 'KeyQ') {
    if (sight) {
      gyro = !gyro
      previousYaw = p.yaw
      ui.toast(gyro ? 'Gyro on · Hold world bearing' : 'Gyro off · Follow the helm')
    } else if (view === 'person') shoulder *= -1
    return
  }
  if (e.code === 'KeyZ') {
    off = look = 0
    pitch = 0
    orbitGoal = 0.14
    return
  }
  if (['KeyF', 'KeyV', 'KeyE', 'KeyC'].includes(e.code)) captureLook()
  if (e.code === 'KeyF') return walk()
  if (e.code === 'KeyV') return switchView()
  if (e.code === 'KeyE') return use()
  if (e.code === 'KeyI') return toggle('magazine')
  if (e.code === 'Digit4' || e.code === 'Digit5') {
    if (climbing(me())) return ui.toast('Finish climbing to use your pack')
    const item = me().pack?.[e.code === 'Digit4' ? 0 : 1]
    if (item === undefined) return ui.toast('Empty pocket · I opens the lodge chest')
    return act(['equip', item])
  }
  if (e.code === 'KeyP') return toggle('pantry')
  if (e.code === 'KeyH') document.getElementById('hud').hidden = !document.getElementById('hud').hidden
  if (e.code === 'Space') {
    if (me().seat === 'walk') jump = true
    else act(['sit'])
  }
  if (e.code === 'KeyC') toggleSight()
  if (e.code === 'KeyR') act(['reload'])
  if (/^Digit[123]$/.test(e.code)) chooseWeapon(Number(e.code.at(-1)) - 1)
})
function chooseWeapon(i) {
  if (aloft(me()) || climbing(me()) || (i === 0 && ring(p)))
    return ui.toast('Use E at the roof ring · F to dismount')
  if (me().seat !== 'helm') return station('gun' + i)
  if (w.crew?.some((u) => u.seat === 'gun' + i)) return ui.toast('Another gunner is using this mount')
  act(['slot', i])
  if (sight) {
    track(w, null, false)
    previousYaw = p.yaw
  }
  if (sight) off = i === 0 ? 0 : ((i === 1 ? 1 : -1) * Math.PI) / 2
}
addEventListener('keyup', (e) => keys.delete(e.code))
function loseFocus() {
  releaseLook()
  clearInput()
  save()
  if (w.multiplayer) send({ input: { go: 0, turn: 0 } })
}
addEventListener('blur', loseFocus)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus()
})
canvas.addEventListener('pointercancel', clearInput)
addEventListener('pagehide', save)
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  fx.unlock()
  if (choosing || paused) return
  pointer = e.pointerId
  if (!document.pointerLockElement) canvas.setPointerCapture(pointer)
  if (settings.freeLook && !document.pointerLockElement && view !== 'outside') captureLook()
  if (inspecting()) {
    if (e.button === 0) {
      point(e)
      const section = stallAtCursor()
      if (section >= 0) ui.shop(section)
    }
    return
  }
  if (view !== 'outside') {
    drag = e.button === 2 || !settings.freeLook
    return
  }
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
  if (inspecting()) {
    canvas.style.cursor = stallAtCursor() >= 0 ? 'pointer' : 'default'
    return
  }
  if (
    drag ||
    (settings.freeLook && (view !== 'outside' || sight || document.pointerLockElement === canvas))
  ) {
    const dy = e.movementY * (settings.invert ? -1 : 1)
    if (view !== 'outside') {
      look = wrap(look + e.movementX * 0.0033 * settings.sensitivity)
      pitch = clamp(pitch - dy * 0.0033 * settings.sensitivity, -1.39, 1.39)
      return
    }
    const sensitivity = sight
      ? (settings.aimSensitivity * Math.tan((sightZoom * Math.PI) / 360)) /
        Math.tan((55 * Math.PI) / 360)
      : settings.sensitivity
    off = wrap(off + e.movementX * 0.005 * sensitivity)
    freeUntil = performance.now() + 1600
    if (sight) sightPitch = clamp(sightPitch - dy * 0.004 * sensitivity, -1.12, 1.24)
    else orbitGoal = clamp(orbitGoal + dy * 0.004 * settings.sensitivity, -0.06, 0.91)
  }
}
addEventListener('pointerup', (e) => {
  if (e.button === 2 || view !== 'outside') drag = false
  if (e.button === 0) fire = false
})
canvas.onwheel = (e) => {
  if (choosing || paused || view !== 'outside') return
  if (sight) zoomGoal = clamp(zoomGoal + e.deltaY * 0.046, 24, 55)
  else targetRange = clamp(targetRange + e.deltaY * 0.024, 16, 72)
}
function stallAtCursor() {
  const m = inspecting()
  if (!m) return -1
  // Intersect the sign and counter plane in stall-local coordinates.
  ray.setFromCamera(cursor, camera)
  const start = ray.ray.origin
    .clone()
    .sub(V(m.x, m.y, m.z))
    .applyAxisAngle(V(0, 1, 0), -m.angle)
  const forward = ray.ray.direction.clone().applyAxisAngle(V(0, 1, 0), -m.angle)
  if (forward.z >= -0.001) return -1
  const hit = start.addScaledVector(forward, (2 - start.z) / forward.z)
  return hit.y < 0.69 || hit.y > 7.51 || Math.abs(hit.x) >= 9 ? -1 : Math.floor((hit.x + 9) / 6)
}
function inspecting() {
  return !choosing && !sight && view === 'outside' && keys.has('KeyY') && marketNear(p)
}
function placeCamera(dt, now) {
  camera.clearViewOffset()
  cabin.root.visible = false
  const m = inspecting()
  document.getElementById('hud').classList.toggle('at-stalls', !!m)
  canvas.style.cursor = m ? (stallAtCursor() >= 0 ? 'pointer' : 'default') : ''
  if (m) {
    camera.fov = Math.max(49, (Math.atan(10.7 / (15 * camera.aspect)) * 360) / Math.PI)
    camera.position.set(m.x + Math.sin(m.angle) * 17, m.y + 4.35, m.z + Math.cos(m.angle) * 17)
    camera.lookAt(m.x, m.y + 3.53, m.z)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return
  }
  if (view !== 'outside' && p.hp) {
    const u = me()
    if (onLadder !== climbing(u)) {
      onLadder = climbing(u)
      if (!onLadder) {
        look = 0
        pitch = 0
        clearInput()
      }
    }
    if (onLadder) {
      look = Math.PI * (1 - clamp((u.climb - 0.81) / 0.19))
      pitch = 0.26 * Math.sin(Math.PI * clamp(u.climb / 0.86)) + 0.06
    }
    dir = wrap(p.yaw + look)
    cabin.show(
      camera,
      p,
      w.crew ?? [me()],
      me(),
      view,
      look,
      pitch,
      w.time,
      dt,
      shoulder,
      settings.steady,
      settings.fov,
    )
    return
  }
  if (!settings.freeLook && !drag && !sight && now > freeUntil && (Math.abs(p.vel) > 0.1 || p.turn))
    off *= Math.exp(-dt * 2.6)
  const easing = 1 - Math.exp(-dt * 14)
  const follow =
    !settings.freeLook && !sight && !choosing && !drag && !settings.steady && now > freeUntil
  chaseYaw = follow ? chaseYaw + (-0.085 * p.turn - chaseYaw) * easing : 0
  roll = follow ? roll + (-0.012 * p.turn - roll) * easing : 0
  orbit = settings.steady ? orbitGoal : orbit + (orbitGoal - orbit) * easing
  if (sight && gyro) off = wrap(off + previousYaw - p.yaw)
  previousYaw = p.yaw
  dir = wrap(p.yaw + off + chaseYaw)
  const y = deck(p)
  if (sight) {
    const m = muzzle(p, slotFor(p, me()))
    sightZoom = settings.steady
      ? zoomGoal
      : sightZoom + (zoomGoal - sightZoom) * (1 - Math.exp(-dt * 18))
    camera.fov = sightZoom
    camera.position.set(m.x, m.y, m.z)
    camera.rotation.set(sightPitch, -dir, 0, 'YXZ')
    if (aloft(me()) && ring(p)) {
      camera.translateZ(0.56)
      camera.translateY(0.83)
    } else camera.position.y += 0.36
  } else {
    range += (targetRange - range) * (1 - Math.exp(-dt * 10))
    camera.fov = 52 + (choosing || settings.steady ? 0 : Math.min(3, Math.abs(p.vel) * 0.26))
    let h = y + (w.duel ? 3.2 : 1.48)
    const x = p.x - Math.sin(dir) * range * Math.cos(orbit),
      z = p.z + Math.cos(dir) * range * Math.cos(orbit)
    let camY = Math.max(height(x, z) + 2, h + range * Math.sin(orbit))
    // Preserve lens clearance on the edge of a market roof. Shorten the
    // boom before pitching the camera steeply over a distant obstruction.
    let fraction = 1
    const samples = Math.max(16, Math.ceil(range / 1.45))
    for (let i = 1; i <= samples; i++) {
      const f = i / samples
      if (f * range < 4) continue
      const tx = p.x + (x - p.x) * f,
        tz = p.z + (z - p.z) * f
      const base = height(tx, tz),
        building = blocked({ x: tx, z: tz, y: base }, 0.55)
      const minY = building ? building.top + 1 : base + 1.2
      if (building && minY > h + f * (camY - h) + 1 && range * f > 17) {
        fraction = Math.max(16 / range, f - 1.6 / range)
        break
      }
      camY = Math.max(camY, h + (minY - h) / f)
    }
    cameraReach = Math.min(fraction, cameraReach + (fraction - cameraReach) * (1 - Math.exp(-dt * 6)))
    camY = h + (camY - h) * cameraReach
    // Clear a roof immediately, then settle back without snapping down its far side.
    cameraFloor = Math.max(camY, camY + ((cameraFloor ?? camY) - camY) * Math.exp(-8 * dt))
    camera.position.set(p.x + (x - p.x) * cameraReach, cameraFloor, p.z + (z - p.z) * cameraReach)
    camera.lookAt(p.x, h, p.z)
    if (roll) camera.rotateZ(roll)
    if (choosing) {
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        -innerWidth * 0.166,
        innerHeight * 0.041,
        innerWidth,
        innerHeight,
      )
    }
  }
  camera.updateProjectionMatrix()
  // Damped recoil acts on the rendered pose only. The next firing ray is
  // rebuilt from clean controls, regardless of kick or incoming damage.
  impact = settings.steady ? 0 : impact * Math.exp(-dt * 14)
  kick = settings.steady ? 0 : kick * Math.exp(-dt * 17)
  if (dt === 0 && (impact > 0.001 || kick > 0.001)) {
    camera.rotateX((kick * 0.034 + impact * 0.018) * (sight ? sightZoom / 55 : 1))
    camera.rotateZ(impact * 0.03)
    camera.translateZ(kick * (sight ? 0.11 : 0.65))
  }
  camera.updateMatrixWorld()
}
const fireControl = document.createElement('div')
fireControl.id = 'fire-control'
document.getElementById('hud').append(fireControl)
const lead = document.createElement('div')
lead.id = 'lead'
lead.hidden = true
document.getElementById('hud').append(lead)
const track = sightTrack()
const bearingIndicator = document.createElement('div')
bearingIndicator.id = 'incoming'
bearingIndicator.hidden = true
document.getElementById('hud').append(bearingIndicator)
let hurtUntil = 0,
  hitFrom = 0
let hitUntil = 0
function input() {
  fireControl.hidden = true
  if (inspecting()) return { go: 0, turn: 0, fast: false, fire: false }
  const obj = {
    go:
      Number(keys.has('KeyW') || keys.has('ArrowUp')) -
      Number(keys.has('KeyS') || keys.has('ArrowDown')),
    turn:
      Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft')),
    brake: keys.has('KeyX'),
    jump: jump || keys.has('Space'),
    duck: keys.has('ControlLeft') || keys.has('ControlRight'),
    crab: keys.has('AltLeft'),
    third: view === 'person',
    strafe: drag,
    fast: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    fire: fire || trigger,
  }
  if (view !== 'outside') return { ...obj, fire: false, look }
  if (!sight && !obj.fire) return obj
  ray.setFromCamera(sight || document.pointerLockElement === canvas ? center : cursor, camera)
  const { origin: eye, direction } = ray.ray
  let limit = 510,
    victim = null
  for (const a of w.actors) {
    if (a === p || !a.hp || distance(a, eye) > limit + 12) continue
    const d = crossHull(eye, direction, a, deck(a), scale(a), limit)
    if (d < limit) {
      limit = d
      victim = a
    }
  }
  const cover = obstruction(eye, direction, limit)
  if (cover < limit) {
    limit = cover
    victim = null
  }
  const target = ray.ray.at(limit, V())
  const s = slotFor(p, me())
  const {
    origin,
    blockedArc,
    time: travel,
    reason,
    aim: desired,
    pitch: rise,
  } = firingSolution(p, s, target)
  const needsRoof = me().seat === 'helm' && s === 0 && ring(p)
  const occupied = needsRoof || (me().seat === 'helm' && w.crew?.some((u) => u.seat === 'gun' + s))
  const d = target.distanceTo(origin),
    gun = guns[p.weapons[s]]
  const coverAtGun = victim && travel <= 3.6 && !openArc(origin, target, travel, gun.gravity)
  let rangeText = Math.round(d) + ' m  ·  ' + travel.toFixed(2) + ' s'
  if (victim && !coverAtGun && !blockedArc)
    rangeText = parts[hitPart(victim, target)] + '  ·  ' + rangeText
  // Aim the guide at the middle of the moving lodge. Using the point under
  // the cursor would push the mark further away as the player aims ahead.
  const tracked = track(w, victim, sight && !occupied && !blockedArc && !coverAtGun)
  if (tracked && Math.abs(tracked.vel) > 0.35) {
    const center = { x: tracked.x, y: deck(tracked) + 1.6, z: tracked.z }
    const guide = intercept(origin, center, tracked, gun.speed, gun.gravity, true)
    if (
      guide &&
      !firingSolution(p, s, guide).blockedArc &&
      clearPath(eye, center) &&
      openArc(origin, guide, guide.time, gun.gravity)
    ) {
      const v = V(guide.x, guide.y, guide.z).project(camera)
      if (Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.85 && v.z >= 0 && v.z < 1) {
        lead.hidden = false
        lead.style.left = (v.x + 1) * 50 + '%'
        lead.style.top = (1 - v.y) * 50 + '%'
      }
    }
  }
  const traversing =
    s === 0 &&
    ring(p) &&
    Math.max(
      Math.abs(wrap(desired - p.yaw - (p.traverse?.yaw || 0))),
      Math.abs(rise - (p.traverse?.elevation || 0)),
    ) > 0.045
  const status = occupied
    ? needsRoof
      ? 'Climb to roof'
      : 'Gunner aboard'
    : blockedArc
      ? reason || 'Outside arc'
      : traversing
        ? 'Traversing'
        : coverAtGun
          ? 'Cover at muzzle'
          : p.reload[s]
            ? 'Reload ' + p.reload[s].toFixed(1) + ' s'
            : !p.ammo[s]
              ? 'Empty'
              : travel > 3.6
                ? 'Beyond range'
                : rangeText
  if (sight || blockedArc || occupied || coverAtGun || !p.ammo[s]) {
    const remaining = p.reload[s] / reloadTime(p, guns[p.weapons[s]])
    document
      .getElementById('reload-ring')
      .setAttribute('stroke-dasharray', (remaining ? 1 - remaining : 0) + ' 1')
    fireControl.hidden = false
    fireControl.className =
      traversing || blockedArc || occupied || coverAtGun || travel > 3.6 || !p.ammo[s]
        ? 'blocked'
        : victim
          ? 'targeted'
          : ''
    fireControl.textContent = (gyro && sight ? 'Gyro · ' : '') + mounts[s] + '   /   ' + status
  }
  return { ...obj, x: target.x, y: target.y, z: target.z }
}
function handleEvents() {
  for (const ev of w.events) {
    if (ev.type === 'fire') {
      if (ev.owner === p.id && ev.slot === slotFor(p, me())) kick = [1, 0.19, 0.65, 1.22][ev.kind]
      fx.blast(ev, p)
    }
    if (ev.type === 'burst') {
      if (ev.y <= 0 && height(ev.x, ev.z) < 0) {
        env.splash(ev, w.time)
        fx.spray(ev)
      } else fx.burst(ev, p)
    }
    if (ev.type === 'delivery' && ev.id === p.id) {
      ui.toast(
        ev.village +
          ' reached · +' +
          payout +
          ' crowns' +
          (ev.reward ? ' · ' + ev.reward + ' paint unlocked' : ''),
      )
      fx.sound('craft')
      save()
    }
    if (ev.type === 'loot' && ev.id === p.id) {
      ui.toast('+40 crowns　 +45 timber　 +32 metal　 +7 gears')
      fx.sound('craft')
    }
    if (ev.type === 'hit') {
      fx.fragments(ev)
      if (ev.id === p.id) {
        if (p.wear[ev.part] >= 100) ui.toast(parts[ev.part] + ' breached · Open pantry to repair')
        const attacker = w.actors.find((a) => a.id === ev.by)
        hitFrom = heading(p, attacker ?? ev)
        hurtUntil = performance.now() + 1300
        ui.hurt()
        impact = 0.42
      }
      if (ev.by === p.id) {
        hitUntil = performance.now() + 220
        ui.toast(
          ev.kill
            ? w.drill
              ? 'Target down · Resetting'
              : 'Rival destroyed · +100 crowns · +65 timber  +55 metal  +12 gears'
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
  // A chamfered treasure chest. It retains the gold diamond used by the map.
  box(0x613034, 0, 0.78, 0, 2.58, 1.5, 1.86, 0, 0, 0, 'wood')
  box(0xc75a22, 0, 1.57, 0, 2.69, 0.58, 1.92, 0, 0, 0, 'wood')
  box(0xf18826, 0, 1.89, 0, 2.54, 0.19, 1.54, 0, 0, 0, 'wood')
  for (const s of [-1, 1]) {
    box(0x284262, s * 0.97, 1, 0, 0.31, 2.02, 2.03)
    for (const h of [0.16, 1.31]) {
      box(0x232346, 0, h, s, 2.76, 0.25, 0.136)
      box(0xe29536, 0, h, s * 1.076, 2.77, 0.084, 0.048)
    }
    for (const f of [-1, 1]) {
      box(0xffbf54, s * 0.97, 1.89, f * 0.85, 0.354, 0.29, 0.38, 0, 0, 0, 'alloy')
      box(0xffbf54, s * 0.97, 0.45, f * 1.037, 0.13, 0.13, 0.045, 0, 0, 0.785, 'alloy')
    }
    box(0x232346, 0, 1.06, s * 1.088, 0.844, 0.844, 0.135, 0, 0, 0.785)
    box(0xf39c36, 0, 1.06, s * 1.174, 0.673, 0.673, 0.09, 0, 0, 0.785)
    box(0xffeb78, 0, 1.06, s * 1.232, 0.472, 0.472, 0.046, 0, 0, 0.785, 'glow')
  }
  return finish(new T.Group())
}
function pin(a, y, icon) {
  const pt = V(a.x, y, a.z).project(camera)
  if (pt.z > 1 || pt.z < 0 || Math.abs(pt.x) > 0.94 || Math.abs(pt.y) > 0.74) return ''
  const x = (pt.x + 1) * 50,
    h = (1 - pt.y) * 50
  if (!a.warning && !w.duel && !sight && Math.abs(x - 50) < 12 && h > 24 && h < 82) return ''
  const warning = a.bot && a.warning > 0
  return `<div class="${icon}${warning ? ' warned' : ''}" style="left:${x}%;top:${h}%;--v:${a.hp ? (100 * a.hp) / (a.bot ? 470 : hull(a)) : 0}%">${Math.floor(distance(a, p))} m<i></i></div>`
}
const chest = crate()
function stepEffect(foot, actor) {
  env.prints.strike(foot, actor, w.time, climate, settings.quality)
  if (actor !== p) return
  if (valley) return
  if (foot.y < 0) env.splash(foot, w.time)
  fx.step(foot)
}
function drawEntities(dt, time) {
  climate = choosing
    ? climateAt(time, { daytime: 'sunset', weather: 'snow' })
    : climateAt(time, settings, w.multiplayer)
  // Let solo pilots reproduce the selection screen without changing the online forecast.
  if (choosing || (!w.multiplayer && settings.daytime === 'sunset' && settings.weather === 'snow'))
    Object.assign(climate, { cloud: 0.26, mist: 0.12, snow: 0.34, frost: 0.92 })
  const inside = view !== 'outside' && !aloft(me()) && !climbing(me())
  fx.ambience(choosing ? null : climate, inside)
  env.update(p, time, settings, climate, camera, inside)
  if (view === 'outside' && !choosing && (aloft(me()) || w.crew?.some((u) => aloft(u) || climbing(u))))
    cabin.show(
      camera,
      p,
      w.crew ?? [me()],
      me(),
      view,
      look,
      pitch,
      time,
      dt,
      shoulder,
      true,
      settings.fov,
      sight,
    )
  env.skyLight(renderer, settings.quality, climate)
  weatherSurfaces(climate)
  billow(time, climate.wind)
  updateVillages(p, time, [115, 200, 320][settings.quality] * (sight ? 55 / sightZoom : 1))
  updateSettlements(p, climate.hour, time)
  updateMarkets(p, time, climate)
  let markers = ''
  for (const [id, rig] of rigs)
    if (
      (choosing && id !== p.id) ||
      !w.actors.some((a) => a.id === id && a.hp && distance(p, a) < 230) ||
      rig.enemy === (p.id === id) ||
      rig.size !== w.actors.find((a) => a.id === id)?.size
    ) {
      scene.remove(rig.root)
      rigs.delete(id)
    }
  for (const a of w.actors) {
    if (!a.hp || distance(p, a) >= 230) continue
    if (choosing && a !== p) continue
    const previous = rigs.get(a.id)
    const threshold = [85, 138, 210][settings.quality] * (sight ? 55 / sightZoom : 1)
    const far = a !== p && distance(a, p) > threshold + (previous?.distant ? -8 : 0)
    if (!previous || far !== previous.distant) {
      previous?.root.removeFromParent()
      const next = new Rig(scene, a !== p, a.size, far, env.model)
      if (previous) {
        next.phase = previous.phase
        previous.legs.forEach((leg, i) => {
          next.legs[i].pad.position.copy(leg.pad.position)
          for (const key of [
            'anchor',
            'start',
            'goal',
            'rest',
            'startPhase',
            'yaw',
            'startYaw',
            'goalYaw',
          ])
            next.legs[i][key] = leg[key]
        })
      }
      rigs.set(a.id, next)
    }
    const rig = rigs.get(a.id)
    rig.occupied = a === p && !choosing && (aloft(me()) || climbing(me()) || w.crew?.some(aloft))
    rig.update(a, w.time, dt, (foot) => stepEffect(foot, a))
    if (
      (a === p &&
        ((sight && !(aloft(me()) && ring(p))) ||
          inspecting() ||
          (view !== 'outside' && !aloft(me()) && !climbing(me())))) ||
      (choosing && a !== p)
    )
      rig.root.visible = false
    if (a !== p && !choosing) markers += pin(a, deck(a) + 8, 'hostile')
    if (w.time > (rig.puffAt || 0) && rig.root.visible) {
      rig.puffAt = w.time + 0.24
      fx.smoke(rig.body.localToWorld(V(-1.39, 7.3, 0.57)), a.hp < 200, climate.wind)
    }
  }
  env.contact(rigs.get(p.id), rigs, p)
  updateLanterns(rigs.get(p.id), climate)
  for (const mesh of boxes) if (mesh) mesh.visible = false
  for (const [i, c] of w.chests.entries()) {
    const d = distance(p, c)
    if (choosing || c.ready > w.time || d > 155) continue
    if (!boxes[i]) {
      boxes[i] = chest.clone()
      scene.add(boxes[i])
    }
    const mesh = boxes[i]
    mesh.visible = true
    mesh.position.set(c.x, height(c.x, c.z), c.z)
    if (d < 67) markers += pin(c, mesh.position.y + 3, 'salvage')
  }
  return inspecting() ? '' : markers
}

function loop(now) {
  if (!shouldRender(now, settings.cap)) {
    requestAnimationFrame(loop)
    return
  }
  const ms = now - last
  if (!paused && !document.hidden && started) {
    monitor.update(now, ms)
    if (settings.adaptive && !choosing) {
      const ratio = budget.sample(ms, settings.cap === 30 ? 0 : settings.quality)
      if (ratio !== factor) {
        factor = ratio
        resizeBuffer()
      }
    }
  }
  renderer.info.reset()
  const dt = clamp((now - last) / 1000, 0, 0.12)
  last = now
  if (choosing) {
    placeCamera(dt, now)
    drawEntities(dt, now * 0.001)
    fx.update(dt, w)
    present(p, climate, settings, 'launch', dt)
    if (!started) {
      started = true
      document.getElementById('loading').remove()
    }
    requestAnimationFrame(loop)
    return
  }
  if (paused && !w.multiplayer) {
    if (ui.panel === 'map') ui.update(dir, '')
    requestAnimationFrame(loop)
    return
  }
  if (w.multiplayer) motion.draw(w, now)
  placeCamera(dt, now)
  fireControl.hidden = lead.hidden = true
  document.getElementById('reticle').classList.toggle('confirmed', now < hitUntil)
  const cmd = paused ? { go: 0, turn: 0 } : input()
  if (w.multiplayer) {
    if (now - lastSend > 38 || trigger) {
      send({ input: cmd })
      jump = false
      lastSend = now
      trigger = false
    }
  } else {
    if (cmd.go || cmd.fire || cmd.turn) w.active = true
    const frames = Math.max(1, Math.ceil(dt * 60))
    for (let n = 0; n < frames; n++) step(w, { 1: crewInput(w, { 1: cmd }, dt / frames) }, dt / frames)
    trigger = jump = false
    handleEvents()
    if (now - lastSave > 3500) {
      lastSave = now
      save()
    }
  }
  if (p.hp && w.multiplayer && !w.lobby) finishAt = 0
  if (
    !p.hp ||
    (!study && !w.drill && (!w.multiplayer || w.lobby) && w.actors.slice(1).every((a) => !a.hp))
  ) {
    if (!finishAt) finishAt = now + 1100
    if (now > finishAt && !['dead', 'won'].includes(ui.panel)) ui.open(p.hp ? 'won' : 'dead')
  }
  if (!cmd.brake && Math.hypot(p.x, p.z) > radius - 6 && cmd.go) ui.toast('Valley boundary · Turn back')
  else if (p.sit && p.lift === 0 && cmd.go) ui.toast('Press Space to stand before driving')
  else if (!cmd.brake && !w.duel?.countdown && cmd.go && !p.vel && p.lift === 1 && me().seat === 'helm')
    ui.toast('Path blocked · Reverse and turn')
  placeCamera(0, now)
  bearingIndicator.hidden = now >= hurtUntil
  if (!bearingIndicator.hidden) {
    bearingIndicator.style.transform = 'translate(-50%,-50%) rotate(' + (hitFrom - dir) + 'rad)'
    bearingIndicator.style.opacity = clamp((hurtUntil - now) / 680)
  }
  const markers = drawEntities(dt, w.time)
  fx.update(dt, w)
  present(p, climate, settings, sight ? 'sight' : inspecting() ? 'market' : view, dt)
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
if (study) loadStudy()
T.DefaultLoadingManager.onLoad = () => {
  if (!started && (!valley || env.ready)) {
    last = performance.now()
    requestAnimationFrame(loop)
  }
}
T.DefaultLoadingManager.onError = (url) => console.warn('Could not load texture', url)
