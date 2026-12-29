// Test the actual desktop app with native keyboard input, a clean profile and a fixed viewport.
// FPS uses the normal game loop. Do not take screenshots or synthesize time during a sample.
import { _electron as electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
const output = resolve(process.env.CAPTURES || 'release/valley-review')
await mkdir(output, { recursive: true })
const profile = await mkdtemp(resolve(tmpdir(), 'stonepine-review-'))
const app = await electron.launch({
  executablePath: process.env.DESKTOP_EXE,
  args: [
    ...(process.env.DESKTOP_EXE ? [] : ['.']),
    '--art-check',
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
  timeout: 100000,
})
try {
  const win = await app.firstWindow()
  const errors = []
  win.on('pageerror', (err) => {
    errors.push(err.message)
    console.log(err.message, err.stack?.slice(0, 420))
  })
  win.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 1550))
    }
  })
  win.setDefaultTimeout(260000)
  await win.waitForFunction(() => !document.querySelector('#loading'), null, { polling: 150 })
  const info = await win.evaluate(() => {
    const gl = document.querySelector('#world').getContext('webgl2')
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      views: {},
    }
  })
  console.log(info)
  assert.deepEqual(info.buffer, [1280, 720])
  const key = (k) => win.keyboard.press(k)
  const waitFrames = (n) =>
    win.evaluate(
      (n) =>
        new Promise((resolve) => {
          function next() {
            if (--n === 0) resolve()
            else requestAnimationFrame(next)
          }
          requestAnimationFrame(next)
        }),
      n,
    )
  async function capture(name) {
    await waitFrames(3)
    await win.screenshot({ path: resolve(output, name + '.png') })
    console.log('Captured', name)
    const count = Number(process.env.FRAMES ?? 12)
    if (!count) return
    const ms = await win.evaluate(
      (count) =>
        new Promise((resolve) => {
          let start = 0
          const samples = []
          function record() {
            const now = performance.now()
            if (start) samples.push(now - start)
            start = now
            if (samples.length >= count) resolve(samples)
            else requestAnimationFrame(record)
          }
          requestAnimationFrame(record)
        }),
      count,
    )
    info.views[name] = { fps: (1000 * count) / ms.reduce((a, b) => a + b, 0), ms }
    console.log(name, info.views[name].fps)
  }
  await capture('exterior')
  await key('v')
  await key('z')
  await capture('cabin')
  await key('f')
  await capture('on-foot')
  assert.match(await win.locator('#pilot-action').textContent(), /Standing/)
  await writeFile(resolve(output, 'measurement.json'), JSON.stringify(info, null, 2))
  if (process.env.WALK) {
    await key('h')
    await win.keyboard.down('s')
    await win.waitForFunction(() =>
      document.querySelector('#prompts').textContent.includes('Open roof hatch'),
    )
    await win.keyboard.up('s')
    await waitFrames(2)
    await win.screenshot({ path: resolve(output, 'aft.png') })
    assert.match(await win.locator('#prompts').textContent(), /Open roof hatch/)
  }
  assert.equal(await win.evaluate(() => localStorage.length), 0)
  assert.deepEqual(errors, [])
} finally {
  await app.close()
  await rm(profile, { recursive: true, force: true })
}
