import { readFileSync as read, writeFileSync as write, readdirSync as list } from 'node:fs'
import { join } from 'node:path'
// Package the Vite output for file:// play at a competition kiosk.
const dir = 'dist/assets'
const find = (extension) => list(dir).find((n) => n.endsWith(extension))
const data = (file, mime) => 'data:' + mime + ';base64,' + read(file).toString('base64')
const css = read(join(dir, find('.css')), 'utf8').replace(
  /url\(\.\/([\w.-]+\.woff2)\)/g,
  (_, file) => 'url(' + data(join(dir, file), 'font/woff2') + ')',
)
const maps = {}
for (const file of list('dist').filter((f) => f.endsWith('.jpg')))
  maps[file.slice(0, -4)] = data(join('dist', file), 'image/jpeg')
const js = read(join(dir, find('.js')), 'utf8').replace(/<\/script/gi, '<\\/script')
const credits = list('public/licenses')
  .map((f) => f + '\n' + read(join('public/licenses', f), 'utf8'))
  .join('\n\n')
const html = read('dist/index.html', 'utf8')
  .replace(/<script type="module".*?<\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () =>
      '<script>window.OWW_MAPS=' +
      JSON.stringify(maps) +
      '</script><script type="module">' +
      js +
      '</script><!--\n' +
      credits +
      '\n--></body>',
  )
write('dist/OpenWorldWar.html', html)
