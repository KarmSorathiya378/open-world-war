// Compare identical poses on production bundles using actual WebGL submissions.
// Gate frames and drain the GPU for reproducibility. This is not an FPS test.
import { chromium } from 'playwright-core'
import { expedition } from '../src/crew.js'
import { checkpoint, saveKey } from '../src/save.js'
import { graphics } from './graphics.mjs'
import { once } from 'node:events'
import { createGameServer } from '../server.js'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const server = createGameServer({ serveClient: true })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  ...graphics,
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(600000)
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text())
      console.error(msg.text().slice(0, 500))
    }
  })
  await page.addInitScript(
    (quality) => {
      localStorage.setItem('oww:settings', JSON.stringify({ quality, sound: false, adaptive: false }))
      const proto = WebGL2RenderingContext.prototype
      let tri = 0,
        draws = 0,
        largest = [],
        counter = 0
      for (const fn of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) {
        const original = proto[fn]
        proto[fn] = function (...args) {
          draws++
          if (args[0] === this.TRIANGLES) {
            const n =
              (args[fn.startsWith('drawElements') ? 1 : 2] *
                (fn.endsWith('Instanced') ? args.at(-1) : 1)) /
              3
            tri += n
            if (n > 30000) largest.push(n)
          }
          return original.apply(this, args)
        }
      }
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (callback) => {
        window.next = () =>
          new Promise((done, reject) =>
            raf((t) => {
              tri = draws = 0
              largest = []
              window.stamp = (window.stamp ?? t) + 80
              try {
                callback(window.stamp)
              } catch (err) {
                reject(err)
                return
              }
              const gl = document.querySelector('#world').getContext('webgl2')
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
              window.result = {
                draws,
                tri,
                largest: largest.sort((a, b) => b - a).slice(0, 8),
                width: gl.drawingBufferWidth,
                height: gl.drawingBufferHeight,
              }
              done(window.result)
            }),
          )
        if (!counter++) window.next()
        return counter
      }
    },
    Number(process.env.PROFILE_QUALITY || 0),
  )
  if (process.env.PROFILE_TARGET) {
    // A staged checkpoint keeps the crossing and flight time reproducible.
    const world = expedition()
    Object.assign(world.actors[1], { x: 0, z: -42, yaw: Math.PI / 2, vel: 8 })
    await page.addInitScript(
      ([key, data]) => localStorage.setItem(key, data),
      [saveKey, checkpoint(world)],
    )
  }
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  await page.waitForFunction(() => window.result, null, { polling: 100 })
  console.log('launch', await page.evaluate(() => window.result))
  const frame = async (name) => {
    const stats = await page.evaluate(() => window.next())
    assert.ok(stats.draws > 0)
    console.log(name, stats)
    if (process.env.CAPTURES)
      await page.screenshot({ path: resolve(process.env.CAPTURES, name + '.jpg'), quality: 94 })
  }
  if (process.env.PROFILE_TARGET) {
    await page.locator('[data-command="resume"]').evaluate((el) => el.click())
    await page.keyboard.press('c')
    await frame('crossing')
    assert.equal(await page.locator('#fire-control').getAttribute('class'), 'targeted')
    assert.ok(
      await page.locator('#lead').evaluate((el) => !el.hidden && parseFloat(el.style.left) > 50),
    )
    await page.mouse.click(640, 360)
    for (let i = 0; i < 3; i++) await page.evaluate(() => window.next())
    await frame('impact')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    const actors = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)).world.actors,
      saveKey,
    )
    assert.equal(actors[0].ammo[0], 4)
    assert.ok(actors[1].hp < 470)
    console.log('Crossing hit. Rival HP', actors[1].hp)
  } else {
    await page.locator('[data-command="start"]').evaluate((el) => el.click())
    await frame('chase')
    await page.keyboard.press('f')
    await page.keyboard.down('w')
    await frame('crew')
    await page.keyboard.up('w')
    await page.keyboard.press('f')
    await page.keyboard.press('c')
    await frame('sight')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
