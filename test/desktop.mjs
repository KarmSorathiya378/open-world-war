import { roofRoute } from './roof-desktop.mjs'
import { once } from 'node:events'
import { createGameServer } from '../server.js'
import { _electron as electron } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
const profile = await mkdtemp(resolve(tmpdir(), 'oww-test-'))
const app = await electron.launch({
  executablePath: process.env.DESKTOP_EXE,
  args: [
    ...(process.env.DESKTOP_EXE ? [] : ['.']),
    '--user-data-dir=' + profile,
    ...(process.env.TEST_GL === 'mesa'
      ? [
          '--disable-backgrounding-occluded-windows',
          '--no-sandbox',
          '--ignore-gpu-blocklist',
          '--use-gl=angle',
          '--use-angle=gl',
          '--disable-gpu-watchdog',
        ]
      : []),
  ],
  timeout: 90000,
})
const arena = createGameServer()
try {
  const win = await app.firstWindow()
  const errors = []
  win.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.log(msg.text().slice(0, 800))
      errors.push(msg.text())
    }
  })
  win.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  win.setDefaultTimeout(500000)
  console.log('Desktop window', win.url())
  // Gate simulation ticks on the software renderer. Do not queue frames during screenshots.
  if (process.env.TEST_GL === 'mesa') {
    await win.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (callback) => {
        if (!window.startedTick) {
          window.startedTick = true
          return raf(callback)
        }
        window.nextTick = () =>
          new Promise((done, reject) =>
            raf((t) => {
              try {
                window.testTime = (window.testTime ?? t) + 120
                callback(window.testTime)
                done()
              } catch (err) {
                reject(err)
              }
            }),
          )
        return 1
      }
    })
  }
  const tick = () => win.evaluate(() => window.nextTick?.())
  const snap = async (name) => {
    console.log('Capturing', name)
    if (process.env.CAPTURES)
      await win.screenshot({ path: resolve(process.env.CAPTURES, name + '.jpg'), quality: 94 })
  }
  const tap = (selector) => win.locator(selector).evaluate((el) => el.click())
  await win.waitForFunction(() => !document.querySelector('#loading'), null, { polling: 150 })
  assert.equal(await win.evaluate(() => typeof window.require), 'undefined')
  assert.equal(win.url(), 'stonepine://app/index.html')
  await snap('launch')
  arena.listen(0, '127.0.0.1')
  await once(arena, 'listening')
  await tap('[data-command="mode duo"]')
  await win.locator('#arena-address').evaluate((input, address) => {
    input.value = address
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, 'ws://127.0.0.1:' + arena.address().port)
  await tap('[data-command="connect create"]')
  await win.waitForFunction(
    () =>
      document.querySelector('.crewcode') ||
      document.querySelector('#connection').textContent.startsWith('Could not'),
    null,
    { polling: 100, timeout: 30000 },
  )
  assert.match(await win.locator('#dispatch').innerText(), /Assemble crew/i)
  await tap('[data-command="leave"]')
  await tap('[data-command="mode solo"]')
  console.log('Packaged client created and left a live Duo room')
  const rawSave = () => win.evaluate(() => localStorage.getItem('oww:solo:2'))
  if (process.env.ROOF_TEST) await roofRoute(win, tick, tap, snap, rawSave)
  const original = await rawSave()
  await tap('[data-command="drill"]')
  await tick()
  assert.equal(await win.locator('#fire-control').getAttribute('class'), 'targeted')
  const hint = await win.locator('#practice-hint').boundingBox()
  const weapon = await win.locator('#title').boundingBox()
  assert.ok(hint && weapon && hint.y + hint.height <= weapon.y, 'Range controls obscure the gun name')
  await snap('range')
  await win.keyboard.press('q')
  await tick()
  assert.match(await win.locator('#fire-control').textContent(), /gyro/i)
  await win.keyboard.press('g')
  await win.keyboard.press('Escape')
  await win.keyboard.press('Escape')
  await tap('[data-do="leave"]')
  assert.equal(await rawSave(), original)
  console.log('Range, gyro, reset and save isolation passed')
  await tap('[data-command="start"]')
  await tick()
  await win.waitForFunction(() => document.querySelector('#title')?.innerText.length > 0, null, {
    polling: 100,
  })
  await snap('chase')
  await win.keyboard.press('i')
  await snap('chest')
  await tap('[data-command="take 0"]')
  const save = () => win.evaluate(() => JSON.parse(localStorage.getItem('oww:solo:2')).world)
  assert.deepEqual((await save()).crew[0].pack, [0])
  await tap('[data-command="stow 0"]')
  assert.deepEqual((await save()).crew[0].pack, [])
  await win.keyboard.press('Escape')
  await win.keyboard.press('c')
  await tick()
  await win.waitForFunction(() => !document.getElementById('fire-control').hidden, null, {
    polling: 100,
  })
  await snap('sight')
  assert.match(await win.locator('#fire-control').textContent(), /Crown.*\d+ m.*\d\.\d+ s/i)
  await win.keyboard.press('F3')
  assert.equal(await win.locator('#perf').evaluate((el) => el.hidden), false)
  await win.keyboard.press('F3')
  assert.equal(await win.locator('#perf').evaluate((el) => el.hidden), true)
  const { x, y } = await win.evaluate(() => ({ x: innerWidth / 2, y: innerHeight / 2 }))
  await win.mouse.click(x, y)
  await tick()
  await win.keyboard.press('Escape')
  await win.keyboard.press('Escape')
  assert.equal((await save()).actors[0].ammo[0], 4)
  await snap('settings')
  for (const cap of [60, 30, 0]) {
    await tap('[data-do="cap"]')
    assert.equal(await win.evaluate(() => JSON.parse(localStorage.getItem('oww:settings')).cap), cap)
  }
  const adaptive = () => win.evaluate(() => JSON.parse(localStorage.getItem('oww:settings')).adaptive)
  for (const value of [false, true]) {
    await tap('[data-do="adaptive"]')
    assert.equal(await adaptive(), value)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Desktop launch, isolated renderer, solo checkpoint, chest, sight, firing, telemetry and render settings passed.',
  )
} finally {
  arena.close()
  await app.close()
  await rm(profile, { recursive: true, force: true })
}
