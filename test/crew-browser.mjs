// Run two isolated desktop clients against the built application and the real arena server.
import WebSocket from 'ws'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { once } from 'node:events'
import { createGameServer } from '../server.js'

const server = createGameServer()
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
})
const errors = []
const url = 'http://127.0.0.1:' + server.address().port + '/'
const tap = (p, cmd) => p.locator('[data-command="' + cmd + '"]').evaluate((el) => el.click())
const frame = (p) => p.evaluate(() => window.draw())
const wait = (p, fn) => p.waitForFunction(fn, undefined, { polling: 100 })
const snap = async (p, name) => {
  if (process.env.CAPTURES)
    await p.screenshot({ path: resolve(process.env.CAPTURES, name + '.jpg'), quality: 93 })
}
async function open(low = false) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(120000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  await p.addInitScript((low) => {
    if (low)
      localStorage.setItem(
        'oww:settings',
        JSON.stringify({ quality: 0, daytime: 'night', weather: 'snow' }),
      )
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => {
      if (!window.started) {
        window.started = true
        return raf(fn)
      }
      window.draw = () =>
        new Promise((done) =>
          raf((t) => {
            fn(t)
            done()
          }),
        )
      return 1
    }
  }, low)
  await p.goto(url)
  await wait(p, () => !document.querySelector('#loading'))
  await tap(p, 'mode team')
  return p
}
async function checkDuel(a, b) {
  const others = []
  const pilot = async (crew) => {
    const s = new WebSocket(url.replace('http:', 'ws:') + 'arena')
    others.push(s)
    const connected = once(s, 'open')
    s.on('message', (message) => {
      const m = JSON.parse(message)
      if (m.lobby) s.state = m
    })
    s.post = (m) => s.send(JSON.stringify(m))
    await connected
    s.post({ crew: { size: 0, mode: 'duo', ...crew } })
    while (!s.state) await once(s, 'message')
    return s
  }
  try {
    await tap(a, 'duels')
    await snap(a, 'challenge')
    await tap(a, 'host')
    await wait(a, () => document.querySelector('.crewcode b')?.textContent.length === 7)
    const duelCode = await a.locator('.crewcode b').textContent()
    const c = await pilot({ operation: 'create' }),
      d = await pilot({ operation: 'join', code: c.state.lobby.code })
    d.post({ ready: true })
    while (!c.state.crew[1]?.ready) await once(c, 'message')
    c.post({ challenge: duelCode })
    await wait(a, () => document.getElementById('dispatch').hidden)
    await wait(b, () => document.getElementById('dispatch').hidden)
    while (c.state.duel?.countdown !== 0) await once(c, 'message')
    await frame(a)
    assert.match(await a.locator('#rival').innerText(), /Kestrel/i)
    await snap(a, 'duel')
    c.close()
    d.close()
    await a.waitForTimeout(300)
    await frame(a)
    await a.waitForTimeout(1300)
    await frame(a)
    assert.match(await a.locator('#overlay h1').innerText(), /Duel won/i)
    await a.locator('#overlay [data-do="leave"]').evaluate((el) => el.click())
    await wait(a, () => !document.getElementById('dispatch').hidden)
    console.log('Two crews launched a duel, saw the rival hull and recorded a win on disconnect')
  } finally {
    for (const c of others) c.terminate()
  }
}
try {
  const a = await open()
  await tap(a, 'size 2')
  await frame(a)
  await tap(a, 'connect create')
  await wait(a, () => document.querySelector('.crewcode b')?.textContent.length === 6)
  const code = await a.locator('.crewcode b').textContent()
  console.log('Created a four-person lobby')
  const b = await open(true)
  console.log('Member at selection')
  await tap(b, 'role member')
  await b.locator('#invite').evaluate((input) => input.focus())
  await b.keyboard.type(code)
  await tap(b, 'connect join')
  await wait(b, () => !!document.querySelector('[data-command="ready"]'))
  await frame(b)
  assert.equal(await b.locator('.class-caption h2').textContent(), 'Ironcrest')
  console.log('Member joined the lobby')
  await tap(b, 'ready')
  await wait(a, () => document.querySelector('[data-command="launch"]')?.disabled === false)
  console.log('Member ready')
  await snap(a, 'lobby')
  if (process.argv.includes('--duel')) await checkDuel(a, b)
  else {
    await tap(a, 'launch')
    for (const p of [a, b]) {
      await wait(p, () => document.getElementById('dispatch').hidden === true)
      await frame(p)
    }
    assert.match(await a.locator('#mode').innerText(), /Leader/i)
    assert.match(await b.locator('#mode').innerText(), /Member/i)
    for (const p of [a, b]) {
      assert.match(await p.locator('#conditions').textContent(), /^15:\d\d · Clear$/)
    }
    await b.keyboard.press('Escape')
    assert.match(await b.locator('.panel.settings').innerText(), /Shared across the room/)
    assert.equal(await b.locator('.climate').count(), 0)
    await b.keyboard.press('Escape')
    assert.match(await b.locator('#station-walk').innerText(), /Take wheel/i)
    console.log('Both clients boarded the same house')
    await a.keyboard.press('t')
    await a.locator('[data-do="trade frame"]').evaluate((el) => el.click())
    await wait(a, () =>
      document.querySelector('.bazaar footer.bought')?.textContent.includes('purchased'),
    )
    await a.keyboard.press('Escape')
    await a.waitForTimeout(350)
    await frame(b)
    assert.match(await b.locator('#hp').textContent(), /1950/)
    console.log('Leader bought a frame, member received the upgraded hull')
    await a.keyboard.press('j')
    await a.locator('[data-do="dispatch 0"]').evaluate((el) => el.click())
    await wait(a, () => document.querySelector('.order-status')?.textContent.includes('Cargo aboard'))
    await a.keyboard.press('Escape')
    await a.keyboard.press('b')
    const captainClick = (cmd) => a.locator('[data-do="' + cmd + '"]').evaluate((el) => el.click())
    await captainClick('tab 4')
    await captainClick('select 1')
    await captainClick('buy paint 1')
    await wait(a, () => document.querySelector('.order-status')?.textContent.includes('applied'))
    await a.keyboard.press('Escape')
    await b.waitForTimeout(350)
    await frame(b)
    assert.match(await b.locator('#waypoint').innerText(), /Snowbell/)
    await b.keyboard.press('b')
    await b.locator('[data-do="tab 4"]').evaluate((el) => el.click())
    assert.equal(await b.locator('[data-do="buy paint 1"]').isDisabled(), true)
    assert.match(await b.locator('#turntable').getAttribute('aria-label'), /Marigold/)
    await b.keyboard.press('Escape')
    console.log('Member received the captain’s paint and delivery. Refitting stayed leader-only.')
    await b.keyboard.press('2')
    await wait(b, () => document.getElementById('hud').classList.contains('sight'))
    await frame(b)
    assert.match(await b.locator('#title').innerText(), /Rotary gun/i)
    await b.keyboard.press('p')
    await tap(b, 'meal')
    await b.keyboard.press('Escape')
    await a.keyboard.press('p')
    await a.waitForTimeout(250)
    await frame(a)
    assert.match(await a.locator('.pantry').innerText(), /Energized/i)
    await a.keyboard.press('Escape')
    await a.close()
    await wait(b, () => !document.getElementById('hud').classList.contains('sight'))
    await frame(b)
    assert.match(await b.locator('#mode').innerText(), /Leader/i)
    assert.match(await b.locator('#station-view').innerText(), /Chase view/i)
    assert.deepEqual(errors, [])
    console.log('Gunner entered the sight, shared a meal and inherited the wheel on disconnect')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
