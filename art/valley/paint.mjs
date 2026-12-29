// Rasterize the editable brushwork into the UV map using the project's Chromium.
import { chromium } from 'playwright-core'
import { readFile, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
try {
  const page = await browser.newPage()
  for (const name of ['cedar']) {
    const source = await readFile(new URL(name + '.svg', import.meta.url), 'base64')
    const url = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = 'data:image/svg+xml;base64,' + src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext('2d').drawImage(image, 0, 0)
      return canvas.toDataURL()
    }, source)
    await writeFile(new URL(name + '.png', import.meta.url), Buffer.from(url.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
}
