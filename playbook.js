// Export the source briefs and plan as one searchable file for offline use.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const encode = (path) => readFileSync(path).toString('base64')
const sections = [...read('docs/PROMPTS.md').matchAll(/^#{2,3} (.+)\n\n```prompt\n([\s\S]+?)\n```/gm)]
const content = sections.map(([, title, body]) => ({ title, body }))
if (content.length !== 40) throw Error('Check prompt headings and code fences')
content.splice(2, 0, { title: 'Production plan', body: read('docs/PRODUCTION.md').trim() })
const fonts = ['cinzel', 'barlow']
  .map((name, i) => {
    const file = name + '-latin-' + (i ? 500 : 600) + '-normal.woff2'
    return (
      '@font-face{font-family:' +
      name +
      ';src:url(data:font/woff2;base64,' +
      encode('node_modules/@fontsource/' + name + '/files/' + file) +
      ')}'
    )
  })
  .join('')
const credits = ['Cinzel', 'Barlow'].map((name) => read('public/licenses/' + name + '.txt')).join('\n')
const images = ['route-0', 'route-2', 'route-4', 'route-6'].map(
  (id) => 'data:image/jpeg;base64,' + encode('public/' + id + '.jpg'),
)
const html = read('docs/playbook.html')
  .replace('/* fonts */', () => fonts)
  .replace(
    '/* library */',
    () =>
      'const entries=' +
      JSON.stringify(content).replaceAll('<', '\\u003c') +
      ';const photos=' +
      JSON.stringify(images),
  )
  .replace('<!-- licenses -->', () => '<!--' + credits + '-->')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/Playbook.html', html)
console.log('Built the offline production playbook with ' + sections.length + ' prompts.')
