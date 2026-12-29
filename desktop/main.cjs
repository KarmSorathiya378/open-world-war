const { app, BrowserWindow, Menu, net, protocol, session } = require('electron')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')

// A stable save origin across installs. No HTTP listener or renderer access to Node.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'stonepine',
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
])
app.setName('Open World War')
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    const allow = (wc, name) =>
      ['clipboard-sanitized-write', 'pointerLock'].includes(name) &&
      wc?.getURL() === 'stonepine://app/index.html'
    session.defaultSession.setPermissionCheckHandler(allow)
    session.defaultSession.setPermissionRequestHandler((wc, name, reply) => reply(allow(wc, name)))
    protocol.handle('stonepine', async ({ url }) => {
      const { host, pathname } = new URL(url)
      if (
        host !== 'app' ||
        !/^\/(index\.html|[\w-]+\.(?:jpg|glb)|assets\/[\w.-]+\.(?:js|css|woff2))$/.test(pathname)
      )
        return new Response(null, { status: 404 })
      const file = await net.fetch(pathToFileURL(join(app.getAppPath(), 'dist', pathname)).href)
      if (pathname.endsWith('.glb'))
        return new Response(file.body, { headers: { 'content-type': 'model/gltf-binary' } })
      if (pathname !== '/index.html') return file
      const headers = new Headers(file.headers)
      headers.set(
        'Content-Security-Policy',
        "default-src 'self'; connect-src 'self' wss: ws: blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-src 'none'",
      )
      return new Response(file.body, { headers })
    })
    const win = new BrowserWindow({
      icon: join(__dirname, 'crest.png'),
      width: process.argv.includes('--art-check') ? 1280 : 1440,
      height: process.argv.includes('--art-check') ? 720 : 900,
      minWidth: 960,
      minHeight: 600,
      useContentSize: true,
      backgroundColor: '#091635',
      show: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    })
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (event) => event.preventDefault())
    win.webContents.on('before-input-event', (event, key) => {
      if (
        key.type === 'keyDown' &&
        !key.isAutoRepeat &&
        (key.key === 'F11' || (key.alt && key.key === 'Enter'))
      ) {
        event.preventDefault()
        win.setFullScreen(!win.isFullScreen())
      }
    })
    win.once('ready-to-show', () => win.show())
    await win.loadURL('stonepine://app/index.html')
  })
  app.on('window-all-closed', () => app.quit())
}
