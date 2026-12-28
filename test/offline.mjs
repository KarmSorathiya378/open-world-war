// Start offline on the north road. Cross the delivery line with real browser
// input, then check the persisted result on a fresh document.
import { graphics } from './graphics.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { expedition } from '../src/crew.js'
import { saveKey, checkpoint, settingsKey } from '../src/save.js'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  ...graphics,
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
  page.setDefaultTimeout(150000)
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  // A managed desktop may block file URLs. Fulfill only the two main
  // documents from disk with network access disabled. Reject all subrequests.
  const url = (name) => 'http://localhost/' + name + '.html'
  await page.route('**/*', (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.isNavigationRequest() && ['/Playbook.html', '/OpenWorldWar.html'].includes(path))
      return route.fulfill({ path: resolve('dist' + path), contentType: 'text/html; charset=utf-8' })
    errors.push(request.url().slice(0, 120))
    return route.abort()
  })
  const snap = async (name) => {
    if (process.env.CAPTURES)
      await page.screenshot({ path: resolve(process.env.CAPTURES, name + '.jpg'), quality: 93 })
  }
  await page.goto(url('Playbook'))
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.locator('nav button').count(), 41)
  await snap('playbook')
  await page.fill('#search', 'steering and braking')
  await page.locator('nav button').click()
  assert.match(await page.locator('article').innerText(), /Hold X/)
  await page.click('#copy')
  await page.waitForFunction(
    () => document.querySelector('#status').textContent.includes('Copied'),
    null,
    { timeout: 5000 },
  )
  console.log('Offline library, search and copy passed')
  const w = expedition()
  Object.assign(w.actors[0], { z: -1010.9, job: 0 })
  await page.addInitScript(
    ({ raw, saveKey, settingsKey }) => {
      if (localStorage.getItem(saveKey) === null) {
        localStorage.setItem(saveKey, raw)
        localStorage.setItem(settingsKey, JSON.stringify({ quality: 0, sound: false }))
      }
      const raf = window.requestAnimationFrame.bind(window)
      let time
      window.requestAnimationFrame = (callback) => {
        if (!window.first) {
          window.first = true
          return raf(callback)
        }
        window.tick = () =>
          new Promise((resolve) =>
            raf((t) => {
              time = (time ?? t) + 120
              callback(time)
              resolve()
            }),
          )
        return 1
      }
    },
    { raw: checkpoint(w), saveKey, settingsKey },
  )
  const frame = () => page.evaluate(() => window.tick())
  const tap = (selector) => page.locator(selector).evaluate((el) => el.click())
  const saved = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)).world.actors[0], saveKey)
  const resume = async () => {
    await page.goto(url('OpenWorldWar') + '?t=' + Date.now())
    await page.waitForFunction(() => !document.querySelector('#loading'), null, { polling: 100 })
    await tap('[data-command="resume"]')
    await frame()
  }
  const fits = async (selector) => {
    const fit = await page
      .locator(selector)
      .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])
    assert.deepEqual(fit, [0, 0], selector + ' overflowed by ' + fit + ' px')
  }
  await resume()
  assert.equal((await saved()).job, 0)
  await page.keyboard.down('ArrowUp')
  await frame()
  await page.keyboard.up('ArrowUp')
  assert.equal((await saved()).job, -1)
  assert.equal((await saved()).crowns, 360)
  await page.keyboard.down('x')
  await frame()
  await page.keyboard.up('x')
  assert.match(await page.locator('#state').textContent(), /Braking/)
  await snap('delivered')
  await page.keyboard.press('j')
  await tap('[data-do="route 0"]')
  await fits('.journal')
  assert.match(await page.locator('.journey').textContent(), /1 \/ 8/)
  await page.keyboard.press('b')
  await tap('[data-do="tab 4"]')
  await tap('[data-do="select 4"]')
  await tap('[data-do="buy paint 4"]')
  await fits('.painting')
  await snap('glacier')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await tap('[data-do="steady"]')
  await tap('[data-do="sensitivity 1.5"]')
  await snap('settings')
  await fits('.settings')
  for (const [width, height] of [
    [960, 600],
    [1366, 768],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await fits('.settings')
    const resumeButton = await page.locator('.settings > .primary').boundingBox()
    assert.ok(resumeButton && resumeButton.y + resumeButton.height <= height)
    if (width === 960) await snap('compact-settings')
  }
  assert.deepEqual(
    await page.evaluate((key) => {
      const s = JSON.parse(localStorage.getItem(key))
      return [s.steady, s.sensitivity]
    }, settingsKey),
    [true, 1.5],
  )
  await page.keyboard.press('Escape')
  console.log('Offline movement, delivery, reward, paint and 1280 x 720 panels passed')
  await resume()
  const restored = await saved()
  assert.equal(restored.paint, 4)
  assert.deepEqual(restored.delivered, [0])
  assert.equal(restored.crowns, 360)
  await page.keyboard.press('f')
  await frame()
  await page.keyboard.press('i')
  await tap('[data-command="take 1"]')
  await tap('[data-command="take 4"]')
  for (const [width, height] of [
    [960, 600],
    [1366, 768],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await fits('.magazine')
    const stand = await page.locator('#pilot-stand').boundingBox()
    assert.ok(stand && stand.width > 160 && stand.height > 200)
    if (width === 960) await snap('compact-locker')
  }
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 960, height: 600 })
  await frame()
  const bounds = await Promise.all(
    ['#pilot-status', '#prompts', '#field-belt'].map((selector) =>
      page.locator(selector).boundingBox(),
    ),
  )
  const [pilot, prompt, pack] = bounds
  assert.ok(pilot.x + pilot.width < prompt.x && prompt.x + prompt.width < pack.x)
  assert.ok(pack.x + pack.width <= 960)
  await snap('compact-pilot')
  await page.keyboard.press('v')
  assert.equal(
    await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).walkView, settingsKey),
    'eyes',
  )
  console.log('Field pack, small-screen walking controls and camera preference passed')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
    window.dispatchEvent(new Event('blur'))
  })
  assert.equal(await page.locator('#storage-warning').isVisible(), true)
  assert.deepEqual(errors, [])
  console.log('Checkpoint resumed without a duplicate payout. Blocked storage showed a warning.')
} finally {
  await browser.close()
}
