import { pathfinder } from './valley-assets.js'
import * as T from 'three'
import { mechanic } from './mechanic.js'
import { Rig } from './rig.js'
import { scale, deck } from './game.js'

// Use the actual painted rig without touching the play scene, camera or player.
// Only draw when the preview changes, including while solo simulation is paused.
export function paintStudio(renderer) {
  let rig
  const draw = still(renderer)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  const sunlight = new T.DirectionalLight(0xffe4bc, 2.5)
  sunlight.position.set(-6, 14, -10)
  const rim = new T.DirectionalLight(0x8deaff, 2.1)
  rim.position.set(7, 3, 8)
  scene.add(sunlight, rim, new T.HemisphereLight(0xfffaff, 0x978ddd, 1.8))

  return (canvas, p, paint, angle) => {
    const { width, height } = canvas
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
    draw(canvas, scene, camera, key, () => {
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
    })
  }
}

// The pack uses the same uniform and skeleton as this crew member in play.
// Draw a new still only on rotation or when changing crew.
export function pilotStudio(renderer) {
  const draw = still(renderer)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-0.61, 0.61, 1.04, -1.04, 0.1, 12)
  const sun = new T.DirectionalLight(0xffebd5, 3.25)
  sun.position.set(3, 4, -4)
  const edge = new T.DirectionalLight(0xffd694, 4.15)
  edge.position.set(-3, 3, 2)
  scene.add(sun, edge, new T.HemisphereLight(0xe9f7ff, 0xb8b6bb, 1.84))
  camera.position.set(0, 1.47, -5)
  camera.lookAt(0, 0.95, 0)
  let current, model
  return (canvas, id, angle) => {
    draw(canvas, scene, camera, [id, angle].join('/'), () => {
      if (current !== id) {
        if (model) {
          model.body.removeFromParent()
          model.mesh.skeleton.dispose()
          if (!model.mixer) model.mesh.geometry.dispose()
        }
        current = id
        model = import.meta.env?.MODE === 'valley' ? pathfinder() : mechanic(id)
        model.chest.rotation.y = 0.075
        model.head.rotation.y = -0.28
        for (const { arm, elbow, wrist, fingers, s, leg, knee, sole } of model.limbs) {
          arm.rotation.set(-0.15, 0, s * 0.12)
          elbow.rotation.x = s < 0 ? 0.44 : 0.25
          wrist.rotation.z = -s * 0.085
          for (const finger of fingers) finger.rotation.z = -s * 0.54
          leg.rotation.set(s * 0.083 + 0.06, -s * 0.17, s * 0.065)
          knee.rotation.x = -0.12
          sole.rotation.x = 0.06 - s * 0.083
        }
        scene.add(model.body)
      }
      model.body.rotation.y = angle
    })
  }
}

function still(renderer) {
  let target, lastKey, image
  return (canvas, scene, camera, key, update) => {
    const { width, height } = canvas
    const ctx = canvas.getContext('2d')
    if (key !== lastKey) {
      update()
      target ??= new T.WebGLRenderTarget(width, height, { samples: 4, colorSpace: T.SRGBColorSpace })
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
