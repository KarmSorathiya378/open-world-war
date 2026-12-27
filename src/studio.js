import * as T from 'three'
import { Rig } from './rig.js'
import { scale, deck } from './game.js'

// Use the actual painted rig without touching the play scene, camera or player.
// Only draw when the preview changes, including while solo simulation is paused.
export function paintStudio(renderer) {
  let rig, target, lastKey, image
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  const sunlight = new T.DirectionalLight(0xffe4bc, 2.5)
  sunlight.position.set(-6, 14, -10)
  const rim = new T.DirectionalLight(0x8deaff, 2.1)
  rim.position.set(7, 3, 8)
  scene.add(sunlight, rim, new T.HemisphereLight(0xfffaff, 0x978ddd, 1.8))

  return (canvas, p, paint, angle) => {
    const { width, height } = canvas
    const ctx = canvas.getContext('2d')
    const key = JSON.stringify([
      p.size,
      paint,
      angle,
      p.armor,
      p.wear.map((v) => Math.floor(v / 50)),
      p.weapons,
      p.decor,
      p.fittings,
    ])
    if (key !== lastKey) {
      target ??= new T.WebGLRenderTarget(width, height, { samples: 4, colorSpace: T.SRGBColorSpace })
      if (rig?.size !== p.size) {
        rig?.root.removeFromParent()
        rig = new Rig(scene, false, p.size)
      }
      const sample = {
        ...p,
        x: 0,
        z: 0,
        yaw: 0,
        turn: 0,
        vel: 0,
        lift: 1,
        paint,
        bearings: [],
        delays: [0, 0, 0],
      }
      rig.update(sample, 0, 0)
      const y = deck(sample) + 1.5
      const half = 8.1 + (scale(p) - 1) * 4
      camera.left = (-half * width) / height
      camera.right = -camera.left
      camera.top = half
      camera.bottom = -half
      camera.position.set(22 * Math.sin(angle), y + 10, -22 * Math.cos(angle))
      camera.lookAt(0, y, 0)
      camera.updateProjectionMatrix()
      const previous = renderer.getRenderTarget()
      const alpha = renderer.getClearAlpha()
      try {
        renderer.setRenderTarget(target)
        renderer.setClearAlpha(0)
        renderer.render(scene, camera)
        image ??= ctx.createImageData(width, height)
        renderer.readRenderTargetPixels(target, 0, 0, width, height, new Uint8Array(image.data.buffer))
        lastKey = key
      } finally {
        renderer.setRenderTarget(previous)
        renderer.setClearAlpha(alpha)
      }
    }
    ctx.putImageData(image, 0, 0)
  }
}
