import * as T from 'three'
import { maps } from './environment.js'
import { kit } from './rig.js'
import { height, millSites, cottages } from './land.js'

const oak = 0x773c27,
  trim = 0x452337,
  brass = 0xf39c36,
  sides = [-1, 1]

function cottage(roof, shutters, plaster, distant = false) {
  const { box, cyl, finish } = kit(distant)
  box(plaster, 0, 0.89, 0, 5.83, 4.94, 6.59)
  box(0x633e2a, 0, 0.29, 0, 6, 0.46, 6.73)
  box(trim, 0, 3.17, 0, 6.28, 0.25, 6.86)
  box(0x765447, 1.72, 4.57, -1.71, 0.73, 3.02, 0.81)
  box(trim, 1.72, 6.05, -1.71, 0.93, 0.18, 0.98)
  for (const s of sides) {
    box(roof, s * 1.7, 4.36, 0, 4.13, 0.19, 7.67, 0, 0, -s * 0.56, 'roof')
    box(oak, s * 2.94, 1.8, 0, 0.19, 3.3, 0.21)
    const z = s * 3.36
    for (let j = 0; j < 9; j++) box(0x966339, 0, 3.42 + j * 0.215, z, 5.94 - j * 0.66, 0.216, 0.16)
    box(trim, 0, 4.15, z + s * 0.1, 0.18, 1.85, 0.17)
    box(trim, 0, 1.47, z, 1.37, 2.64, 0.11)
    box(0x966339, 0, 1.45, z + s * 0.08, 1.11, 2.44, 0.12)
    box(oak, 0, 2.88, z + s * 0.25, 1.73, 0.16, 0.83, -s * 0.27)
    for (const y of [0.36, 2.41]) box(oak, 0, y, z + s * 0.15, 1.15, 0.14, 0.066)
    cyl(brass, 0.39, 1.27, z + s * 0.18, 0.12, 0.17, 'z')
    for (const a of sides) {
      const x = a * 1.82
      box(trim, a * 1.7, 4.34, s * 3.84, 4.16, 0.22, 0.14, 0, 0, -a * 0.56)
      box(oak, a * 2.91, 1.72, z, 0.22, 3.63, 0.22)
      box(oak, x, 1.78, z, 1.31, 1.48, 0.18)
      box(0xffdd93, x, 1.78, z + s * 0.109, 1.1, 1.25, 0.05, 0, 0, 0, 'glow')
      box(trim, x, 1.78, z + s * 0.16, 0.07, 1.41, 0.08)
      box(trim, x, 1.78, z + s * 0.16, 1.28, 0.07, 0.08)
      box(oak, x, 0.99, z + s * 0.15, 1.66, 0.12, 0.46)
      box(shutters, x + a * 0.78, 1.78, z + s * 0.1, 0.31, 1.39, 0.083, 0, 0, 0, 'wood')
      box(oak, s * 2.95, 1.78, a * 1.61, 0.18, 1.54, 1.29)
      box(0xffd986, s * 3.05, 1.78, a * 1.61, 0.078, 1.28, 1.04, 0, 0, 0, 'glow')
      box(trim, s * 3.12, 1.78, a * 1.61, 0.08, 1.27, 0.084)
    }
  }
  cyl(trim, 0, 5.46, 0, 0.24, 7.87, 'z', 'wood')
  return finish(new T.Group())
}

function tower(distant = false) {
  const group = new T.Group()
  const { box, cyl, finish } = kit(distant)
  function shell(radius, base, h, y, map, normalMap, color) {
    const geo = new T.CylinderGeometry(radius, base, h, 20)
    const uv = geo.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 4, uv.getY(j) * h * 0.26)
    const part = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color,
        map,
        normalMap,
        roughness: 0.81,
        envMapIntensity: 0.38,
      }),
    )
    part.position.y = y
    part.castShadow = part.receiveShadow = true
    group.add(part)
  }
  shell(3, 3.78, 6, 0.57, maps.stone, maps.rockNormal, 0xfff2d4)
  shell(2.12, 3.02, 6.5, 6.76, null, null, 0xe2cca1)
  shell(0.12, 2.83, 3.75, 11.88, maps.roof, maps.slateNormal, 0xffaa79)
  for (const [y, d] of [
    [0.6, 7.11],
    [3.52, 6.34],
    [6.35, 5.63],
    [9.91, 5.72],
  ])
    cyl(trim, 0, y, 0, d, 0.24, 'y', 'wood')
  cyl(brass, 0, 13.91, 0, 0.14, 1.48)
  box(brass, 0.51, 14.27, 0, 0.91, 0.36, 0.074)
  box(oak, 0, 1.43, 3.46, 1.81, 2.86, 0.23)
  box(0x966339, 0, 1.42, 3.61, 1.48, 2.61, 0.18)
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6,
      x = Math.sin(a),
      z = Math.cos(a)
    box(oak, x * 2.58, 6.71, z * 2.58, 0.18, 6.62, 0.18, -0.138, a)
    box(oak, x * 2.75, 9.63, z * 2.75, 0.16, 0.76, 0.18, -0.83, a)
    if (j % 3 === 0) {
      box(trim, x * 2.81, 4.93, z * 2.81, 1.11, 1.64, 0.23, -0.138, a)
      box(0xffda85, x * 2.96, 4.93, z * 2.96, 0.85, 1.38, 0.068, -0.138, a, 0, 'glow')
      box(trim, x * 3.02, 4.91, z * 3.02, 0.082, 1.56, 0.072, -0.138, a)
      box(trim, x * 3.02, 4.91, z * 3.02, 1, 0.083, 0.072, 0, a)
    }
  }
  cyl(trim, 0, 8.71, 2.81, 1.19, 1.57, 'z', 'wood')
  return finish(group)
}

function sails(distant = false) {
  const { box, cyl, finish } = kit(distant)
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a)
    function plank(color, x, y, z, w, h, d) {
      box(color, x * c - y * s, y * c + x * s, z, w, h, d, 0, 0, a)
    }
    plank(oak, 0, 3.64, 0, 0.22, 7.5, 0.21)
    plank(trim, 1.49, 4.66, 0, 0.095, 5.24, 0.095)
    for (let n = 0; n < 12; n++) {
      const y = 2.12 + n * 0.46
      plank(oak, 0.72, y, 0, 1.76, 0.077, 0.12)
      if (n < 10)
        plank(n === 9 || n === 1 ? 0xa94e2e : 0xffefc1, 0.77, y + 0.23, -0.043, 1.31, 0.442, 0.04)
    }
  }
  cyl(oak, 0, 0, 0, 1.23, 0.68, 'z', 'wood')
  cyl(brass, 0, 0, 0.34, 0.89, 0.22, 'z')
  cyl(trim, 0, 0, 0.5, 0.51, 0.19, 'z')
  return finish(new T.Group())
}

// Build each design once. Distant groups are culled as a whole, including their shadow casters.
export function villages(scene, shade) {
  function templates(far) {
    const homes = [
      cottage(0x8d3d28, 0x53665f, 0xe2bc89, far),
      cottage(0x405968, 0x8e452e, 0xe7d7b6, far),
      cottage(0x627361, 0x775434, 0xf2cd95, far),
    ]
    return { homes, mill: tower(far), blades: sails(far) }
  }
  const { homes, mill, blades } = templates(false),
    far = templates(true)
  const sites = []
  for (const [i, [x, z]] of millSites.entries()) {
    const y = height(x, z)
    if (y < 0.5) continue
    const site = new T.Group(),
      base = mill.clone(),
      rotor = blades.clone()
    site.position.set(x, y, z)
    site.add(base)
    base.rotation.y = Math.sin(i * 17) * 0.51
    rotor.position.set(0, 8.71, 3.84)
    base.add(rotor)
    shade(x, z, 8, 0.71)
    for (const [j, [dx, dz]] of cottages.entries()) {
      const h = height(x + dx, z + dz)
      if (h < 0.4) continue
      const home = homes[(j + i) % homes.length].clone()
      home.userData.palette = (j + i) % homes.length
      home.position.set(dx, h - y, dz)
      home.rotation.y = -0.5 * Math.PI * ((i + j) % 3)
      site.add(home)
      shade(x + dx, z + dz, 7, 0.73)
    }
    scene.add(site)
    const simple = far.mill.clone(),
      fan = far.blades.clone()
    fan.position.copy(rotor.position)
    simple.add(fan)
    const close = site.children.slice()
    const distant = close.map((obj, j) => {
      const model = j === 0 ? simple : far.homes[obj.userData.palette].clone()
      model.position.copy(obj.position)
      model.rotation.copy(obj.rotation)
      return model
    })
    sites.push({ site, close, distant, rotor, fan, far: false })
  }
  return (p, time, detail = 180) => {
    for (const [i, state] of sites.entries()) {
      const { site, rotor, fan } = state
      const d = Math.hypot(site.position.x - p.x, site.position.z - p.z)
      site.visible = d < 550
      if (!site.visible) continue
      const distant = d > detail - (state.far ? 14 : 0)
      if (state.far !== distant) {
        state.far = distant
        site.clear().add(...(distant ? state.distant : state.close))
      }
      rotor.rotation.z = fan.rotation.z = time * (0.32 + 0.05 * Math.sin(i)) + i * 1.19
    }
  }
}
