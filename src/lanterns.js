import * as T from 'three'

// Four small halos and two broad lights follow the local lodge. Keep the
// number of lights constant as night falls to avoid recompiling materials.
export function lanterns(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#fff')
  gradient.addColorStop(0.19, 'rgba(255,255,255,.5)')
  gradient.addColorStop(0.52, 'rgba(255,255,255,.12)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const halo = new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas),
    color: 0xff9d3e,
    depthWrite: false,
    blending: T.AdditiveBlending,
    transparent: true,
    toneMapped: false,
  })
  const lamps = new T.Group()
  const sides = [-1, 1]
  for (const x of sides)
    for (const z of sides) {
      const sprite = new T.Sprite(halo)
      sprite.position.set(x * 3.28, 1.55, z * 3.18)
      sprite.scale.setScalar(2.46)
      lamps.add(sprite)
    }
  const lights = sides.map(() => {
    const light = new T.PointLight(0xff9a47, 0, 10)
    scene.add(light)
    return light
  })
  return (rig, climate) => {
    const active = rig?.root.visible && rig.trim[1].visible
    if (active && lamps.parent !== rig.body) rig.body.add(lamps)
    lamps.visible = !!active
    const night = 1 - climate.day + 0.28 * climate.dusk + 0.23 * climate.cloud
    halo.opacity = 0.14 + 0.67 * night
    lights.forEach((light, i) => {
      light.intensity = active ? 23 * night : 0
      if (active) rig.body.localToWorld(light.position.set(sides[i] * 3.87, 2.15, 2.69))
    })
  }
}
