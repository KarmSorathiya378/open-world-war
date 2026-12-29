import { packager } from '@electron/packager'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'

const platform = process.argv[2] || process.platform
if (!['win32', 'linux'].includes(platform)) throw Error('Use win32 or linux')
const { version, devDependencies } = JSON.parse(await readFile('package.json', 'utf8'))
// Each packager cleans its temp tree. Isolate simultaneous platform builds.
const work = await mkdtemp(resolve(tmpdir(), 'stonepine-'))
const dir = resolve(work, 'app')
try {
  await cp('dist', resolve(dir, 'dist'), {
    recursive: true,
    filter: (file) => !/(OpenWorldWar|Playbook)\.html$/.test(file),
  })
  await cp('desktop/main.cjs', resolve(dir, 'main.cjs'))
  await cp('desktop/crest.png', resolve(dir, 'crest.png'))
  await cp('CREDITS.md', resolve(dir, 'CREDITS.md'))
  await writeFile(
    resolve(dir, 'package.json'),
    JSON.stringify({
      name: 'openworldwar',
      productName: 'Open World War',
      version,
      main: 'main.cjs',
    }),
  )
  const builds = await packager({
    name: 'Open World War',
    executableName: 'OpenWorldWar',
    dir,
    icon: platform === 'win32' ? resolve('desktop/crest.ico') : undefined,
    platform,
    tmpdir: work,
    arch: 'x64',
    out: resolve(process.env.DESKTOP_OUT || 'release'),
    overwrite: true,
    asar: true,
    prune: false,
    electronVersion: devDependencies.electron,
    electronZipDir: process.env.ELECTRON_ZIP_DIR,
  })
  console.log(builds.join('\n'))
} finally {
  await rm(work, { recursive: true, force: true })
}
