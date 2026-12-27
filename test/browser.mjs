// Run after npm run portable. Use an installed desktop Chromium or CHROMIUM_PATH.
import { graphics } from './graphics.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
const html = readFileSync('dist/OpenWorldWar.html')
const server = createServer((req, res) => {
  if (req.url !== '/') {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html' })
  res.end(html)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  ...graphics,
})
async function checkClient() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.setDefaultTimeout(process.env.TEST_GL === 'mesa' ? 600000 : 150000)
  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.error(error.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text().slice(0, 400))
      console.error(errors.at(-1))
    }
  })
  // Gate animation frames for reproducibility on CPU-only CI. WebGL draws are real.
  if (process.env.HIGH_GRAPHICS)
    await page.addInitScript(() => localStorage.setItem('oww:settings', JSON.stringify({ quality: 2 })))
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => {
      if (!window.frameSeen) {
        window.frameSeen = true
        return raf(callback)
      }
      window.nextFrame = () =>
        new Promise((resolve) =>
          raf((time) => {
            window.sim = (window.sim ?? time) + 120
            callback(window.sim)
            resolve()
          }),
        )
      return 1
    }
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  await page.waitForFunction(() => !document.querySelector('#loading'), undefined, { polling: 100 })
  await page.evaluate(() => document.fonts.ready)
  const snap = async (name) => {
    console.log('Checking', name)
    if (process.env.CAPTURES)
      await page.screenshot({ path: resolve(process.env.CAPTURES, name + '.jpg'), quality: 93 })
  }
  const frame = () => page.evaluate(() => window.nextFrame())
  const tap = (selector) => page.locator(selector).evaluate((el) => el.click())
  if (process.env.CHECK_LAUNCH) {
    assert.equal(await page.locator('.class-list button').count(), 3)
    await snap('selection')
    assert.deepEqual(errors, [])
    console.log('Launch scene rendered')
    return
  }
  // Let the compositor finish the first WebGL frame before capturing the deck.
  if (process.env.CAPTURES) await frame()
  await snap('selection')
  for (const [size, name] of [
    [1, 'Hearthwood'],
    [2, 'Ironcrest'],
    [0, 'Kestrel'],
  ]) {
    await tap('[data-command="size ' + size + '"]')
    assert.equal(await page.locator('.class-caption h2').textContent(), name)
    assert.equal(await page.locator('.class-list .chosen strong').textContent(), name)
    if (process.env.CAPTURES && size) {
      await frame()
      await snap(name.toLowerCase())
    }
  }
  assert.equal(await page.locator('.class-list button').count(), 3)
  await tap('[data-command="start"]')
  await frame()
  assert.equal(await page.locator('#title').textContent(), 'Siege cannon')
  assert.match(await page.locator('#state').textContent(), /Standing/i)
  const conditions = () => page.locator('#conditions').textContent()
  assert.match(await conditions(), /^15:0\d · Clear$/)
  console.log('Portable world rendered')
  if (process.env.CAPTURES)
    await page.screenshot({ path: resolve(process.env.CAPTURES, 'game.jpg'), quality: 95 })
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('oww:solo:2')).world.actors[0])
  await page.keyboard.press('j')
  assert.equal(await page.locator('.route-list button').count(), 8)
  for (let i = 7; i >= 0; i--) {
    await tap('[data-do="route ' + i + '"]')
    await page.locator('.postcard img').evaluate((el) => el.decode())
  }
  await snap('journal')
  await tap('[data-do="dispatch 0"]')
  assert.equal((await saved()).job, 0)
  await page.keyboard.press('Escape')
  await frame()
  assert.match(await page.locator('#waypoint').innerText(), /Snowbell/)
  await page.keyboard.press('b')
  await tap('[data-do="tab 4"]')
  const preview = () => page.locator('#turntable').evaluate((el) => el.toDataURL())
  const initial = await preview()
  assert.ok(initial.length > 35000)
  await tap('[data-do="select 4"]')
  assert.equal(await page.locator('[data-do="buy paint 4"]').count(), 0)
  await tap('[data-do="select 2"]')
  assert.notEqual(await preview(), initial)
  assert.equal((await saved()).paint, 0)
  await snap('paint')
  const beforeRotate = await preview()
  await tap('[data-do="rotate 1"]')
  assert.notEqual(await preview(), beforeRotate)
  await tap('[data-do="buy paint 2"]')
  assert.equal((await saved()).paint, 2)
  await tap('[data-do="select 0"]')
  await tap('[data-do="buy paint 0"]')
  await tap('[data-do="tab 0"]')
  await page.keyboard.press('Escape')
  console.log('Journal, eight village images, route tracking, preview rotation and paint passed')
  if (process.env.HIGH_GRAPHICS) {
    await page.keyboard.press('h')
    const setSky = async (day, weather, expected, capture) => {
      await page.keyboard.press('Escape')
      await tap('[data-do="daytime ' + day + '"]')
      await tap('[data-do="weather ' + weather + '"]')
      assert.equal(await page.locator('.climate [aria-pressed="true"]').count(), 2)
      assert.deepEqual(
        await page.evaluate(() => {
          const { daytime, weather } = JSON.parse(localStorage.getItem('oww:settings'))
          return [daytime, weather]
        }),
        [day, weather],
      )
      await page.keyboard.press('Escape')
      await frame()
      assert.equal(await conditions(), expected)
      await snap(capture)
    }
    await setSky('sunset', 'clear', '16:54 · Clear', 'high')
    await setSky('night', 'clear', '00:00 · Clear', 'night')
    await setSky('day', 'storm', '14:00 · Storm', 'storm')
    await setSky('day', 'snow', '14:00 · Snow', 'snow')
    await setSky('dawn', 'fog', '07:00 · Fog', 'fog')
    await page.keyboard.press('Escape')
    await tap('[data-do="quality 0"]')
    await page.keyboard.press('Escape')
    await setSky('day', 'rain', '14:00 · Rain', 'low-rain')
    const width = () => page.locator('#world').evaluate((canvas) => canvas.width)
    assert.ok((await width()) < 1440)
    await page.keyboard.press('Escape')
    await tap('[data-do="quality 2"]')
    await tap('[data-do="daytime cycle"]')
    await tap('[data-do="weather auto"]')
    await page.keyboard.press('Escape')
    await page.keyboard.press('h')
    await frame()
    assert.equal(await width(), 1440)
    assert.match(await conditions(), /^15:0\d · Clear$/)
  }
  await page.keyboard.down('y')
  await frame()
  await snap('outpost')
  await page.mouse.click(720, 415)
  assert.equal(await page.locator('.bazaar h2').textContent(), 'Otto Vale')
  await page.keyboard.up('y')
  await page.keyboard.press('Escape')
  await frame()
  await page.keyboard.press('t')
  await tap('[data-do="seller 0"]')
  await page.locator('.portrait img').evaluate((el) => el.decode())
  await snap('market')
  for (const merchant of [1, 2, 0]) await tap('[data-do="seller ' + merchant + '"]')
  await tap('[data-do="trade garden"]')
  assert.match(await page.locator('.bazaar .wallet').innerText(), /175/)
  await page.keyboard.press('Escape')
  await frame()
  await snap('garden')
  await page.keyboard.press('v')
  await frame()
  await snap('helm')
  await page.keyboard.press('f')
  await frame()
  await snap('inside')
  await page.keyboard.press('p')
  await tap('[data-command="meal"]')
  await page.keyboard.press('Escape')
  await page.keyboard.press('i')
  await tap('[data-command="supply 0"]')
  await page.keyboard.press('Escape')
  await page.keyboard.press('f')
  await page.keyboard.press('v')
  await frame()
  await page.keyboard.press('b')
  assert.equal(await page.locator('.workshop').count(), 1)
  console.log('Workshop opened')
  if (process.env.CAPTURES)
    await page.screenshot({ path: resolve(process.env.CAPTURES, 'workshop.jpg'), quality: 94 })
  const click = (selector) => page.locator(selector).evaluate((button) => button.click())
  await click('[data-do="buy armor 0 2"]')
  assert.match(await page.locator('.wallet').innerText(), /115/)
  await click('[data-do="tab 1"]')
  await click('[data-do="buy mount 0 2"]')
  await click('[data-do="tab 3"]')
  await click('[data-do="buy decor 0"]')
  await page.keyboard.press('Escape')
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem('oww:solo:2')).world.actors[0])
  assert.deepEqual(p.fittings, ['garden'])
  assert.equal(p.crowns, 175)
  assert.equal(p.food, 3)
  assert.equal(p.reserve[0], 25)
  assert.equal(p.armor[0], 2)
  assert.equal(p.weapons[0], 2)
  assert.equal(p.decor[0], false)
  await page.keyboard.press('Space')
  await page.evaluate(() => window.nextFrame())
  await page.waitForFunction(
    () => document.querySelector('#state').innerText.toLowerCase().includes('fold'),
    undefined,
    { polling: 100 },
  )
  await page.keyboard.press('m')
  assert.ok(await page.locator('#bigmap').count())
  await frame()
  assert.equal(await page.locator('.atlas button').count(), 8)
  await tap('[data-do="waypoint 2"]')
  assert.equal(await page.locator('[data-do="waypoint 2"]').getAttribute('aria-pressed'), 'true')
  await snap('atlas')
  await page.keyboard.press('Escape')
  await frame()
  assert.match(await page.locator('#waypoint').innerText(), /Kilnrock/)
  await page.keyboard.press('m')
  await frame()
  const rect = await page.locator('#bigmap').boundingBox()
  const { villages } = await import('../src/routes.js')
  const { radius } = await import('../src/land.js')
  const { x, z } = villages[2]
  await page.mouse.click(
    rect.x + rect.width * (0.5 + x / (2 * radius + 92)),
    rect.y + rect.height * (0.5 + z / (2 * radius + 92)),
  )
  assert.equal(await page.locator('.atlas [aria-pressed=true]').count(), 0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('c')
  assert.equal(await page.locator('#hud').getAttribute('class'), 'sight')
  assert.deepEqual(errors, [])
  console.log('Armor, weapon swapping, decoration changes, save, folding, map and sight passed')
}
try {
  await checkClient()
} finally {
  server.close()
  await browser.close()
}
