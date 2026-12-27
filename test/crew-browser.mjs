// Run two isolated desktop clients against the built application and the real arena server.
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
    if (low) localStorage.setItem('oww:settings', JSON.stringify({ quality: 0 }))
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
  await tap(a, 'launch')
  for (const p of [a, b]) {
    await wait(p, () => document.getElementById('dispatch').hidden === true)
    await frame(p)
  }
  assert.match(await a.locator('#mode').innerText(), /Leader/i)
  assert.match(await b.locator('#mode').innerText(), /Member/i)
  assert.match(await b.locator('#station-walk').innerText(), /Take wheel/i)
  console.log('Both clients boarded the same house')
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
} finally {
  await browser.close()
  server.close()
}
