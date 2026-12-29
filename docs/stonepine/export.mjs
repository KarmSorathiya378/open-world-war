// Bundle the unmodified desktop captures into one portable offline comparison.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const destination = resolve(process.argv[2] || 'release/Stonepine-Review.html')
let page = await readFile(new URL('index.html', import.meta.url), 'utf8')
for (const pass of ['before', 'first', 'after']) {
  for (const view of ['exterior', 'cabin', 'on-foot']) {
    const path = pass + '/' + view + '.png'
    const encoded = await readFile(new URL(path, import.meta.url), 'base64')
    if (!page.includes(path)) throw new Error('Missing slide ' + path)
    page = page.replace(path, 'data:image/png;base64,' + encoded)
  }
}
await mkdir(dirname(destination), { recursive: true })
await writeFile(destination, page)
console.log(destination)
