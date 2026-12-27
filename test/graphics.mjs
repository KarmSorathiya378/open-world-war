// CI may use a local Mesa X11 display instead of headless SwiftShader.
export const graphics =
  process.env.TEST_GL === 'mesa'
    ? {
        headless: false,
        args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-watchdog'],
      }
    : {
        args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
      }
