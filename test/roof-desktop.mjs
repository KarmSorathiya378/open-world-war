import { resolve } from 'node:path'
import assert from 'node:assert/strict'

// Run in an isolated Electron profile. The HUD is the only source of navigation state.
export async function roofRoute(win, tick, tap, snap, rawSave) {
  const original = await rawSave()
  const text = (selector) => win.locator(selector).textContent()
  const key = (k) => win.keyboard.press(k)
  let frameNumber = 0
  const frames = process.env.ROOF_FRAMES
  const frame = async () => {
    if (process.env.TEST_GL === 'mesa') await tick()
    else await win.waitForTimeout(85)
    if (frames)
      await win.screenshot({
        path: resolve(frames, String(frameNumber++).padStart(3, '0') + '.jpg'),
        quality: 91,
      })
  }
  async function until(k, pattern, max = 32) {
    if (k) await win.keyboard.down(k)
    try {
      for (let i = 0; i < max; i++) {
        await frame()
        const label = await text('#prompts')
        if (pattern.test(label)) {
          console.log(k, label)
          return
        }
      }
      throw Error('Expected ' + pattern + ' after ' + k + ', saw ' + (await text('#prompts')))
    } finally {
      if (k) await win.keyboard.up(k)
    }
  }
  await tap('[data-command="roof"]')
  await tap('[data-command="drill"]')
  await frame()
  await snap('roof-start')
  await key('f')
  await frame()
  await snap('wheel')
  await key('v')
  await frame()
  await snap('shoulder')
  await key('q')
  await key('i')
  await tap('[data-command="take 1"]')
  await frame()
  await snap('roof-chest')
  await key('Escape')
  await until('s', /Open roof hatch/)
  await frame()
  await snap('aft')
  await key('e')
  await until(null, /W up/)
  await win.keyboard.down('w')
  for (let n = 0; n < 9; n++) await frame()
  await snap('climb')
  // Losing focus should release W without dropping the climber through the hatch.
  const halfway = await text('#prompts')
  assert.match(halfway, /W up.*[1-9][0-9]?%/)
  await win.evaluate(() => window.dispatchEvent(new Event('blur')))
  await frame()
  assert.equal(await text('#prompts'), halfway)
  await win.keyboard.up('w')
  await until('w', /Descend ladder|toward gun/, 48)
  await frame()
  await snap('roof')
  await until('w', /Mount crown/)
  await key('e')
  await until(null, /leave gun/)
  assert.match(await text('#title'), /Rotary/)
  await frame()
  await snap('roof-sight')
  const center = await win.evaluate(() => [innerWidth / 2, innerHeight / 2])
  await win.mouse.move(...center)
  await win.mouse.down()
  for (let n = 0; n < 4; n++) await frame()
  await win.mouse.up()
  const rounds = await text('#slots .active small')
  console.log('Roof ammo', rounds)
  assert.ok(Number.parseInt(rounds) < 60)
  await snap('burst')
  await key('f')
  await frame()
  await key('z')
  await until('s', /Descend ladder/)
  await key('e')
  await until(null, /W up/)
  await until('s', /Open roof hatch/, 55)
  await until('w', /aft to the ladder|Take the wheel/)
  await key('e')
  await until(null, /Leave wheel|leave wheel/)
  await snap('returned')
  await key('Escape')
  await tap('[data-do="leave"]')
  assert.equal(await rawSave(), original)
  await tap('[data-command="classic"]')
  console.log('Roof practice, field pack, firing, return to helm and save isolation passed')
}
