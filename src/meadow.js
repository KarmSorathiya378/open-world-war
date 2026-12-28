import * as T from 'three'
import { height, roadDistance, biomeAt, noise, rng, markets, ease } from './land.js'

const size = 24
const extent = 2
const attempts = 1400

// A world-space seed keeps the same tufts in place when a tile leaves and returns.
export function plantTile(i, j, place) {
  const r = rng(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 651)
  for (let n = 0; n < attempts; n++) {
    const x = (i + r()) * size,
      z = (j + r()) * size
    const d = roadDistance(x, z)
    if (d < 3.45 + r() * 1.42) continue
    const y = height(x, z)
    if (y < -0.37 || markets.some((m) => Math.abs(m.x - x) < 9 && Math.abs(m.z - z) < 9)) continue
    const patch = noise(x * 0.37, z * 0.37)
    const grove = noise(x / 12 + 3, z / 12)
    const angle = r() * Math.PI * 2
    if (y < 0.84) {
      if (patch > 0.38 && grove > 0.26) place('reeds', x, y, z, angle, 0.8 + r() * 0.83, grove)
      continue
    }
    const region = biomeAt(x, z)
    if (region.alpine + region.mesa > 0.22 && r() < 0.93 * (region.alpine + region.mesa)) continue
    const length =
      (1 + region.marsh * 0.51) * (0.17 + r() * 0.34) * (0.52 + patch) * (0.5 + 0.5 * ease(3.5, 6, d))
    place('grass', x, y, z, angle, length, grove, region)
    if (r() < 0.29 && patch > 0.51) place('flowers', x, y, z, angle, length + 0.08, patch)
  }
}

function clump(kind) {
  const r = rng(436)
  const positions = [],
    colors = []
  function vertex(x, y, z, light) {
    positions.push(x, y, z)
    colors.push(light, light, light)
  }
  const reed = kind === 'reeds'
  if (kind === 'flowers') {
    // Five cupped petals around a central floret, tilted toward the sky.
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4,
        x = 0.24 * Math.cos(a),
        z = 0.24 * Math.sin(a)
      vertex(0, 1, 0, 0.68)
      vertex(x - z * 0.43, 1.06 + z * 0.65, z + x * 0.43, 1.82)
      vertex(x + z * 0.43, 1.06 + z * 0.65, z - x * 0.43, 1.45)
    }
    vertex(-0.027, -0.12, 0, 0.18)
    vertex(0.027, -0.12, 0, 0.18)
    vertex(0, 1, 0, 0.36)
  } else {
    for (let i = 0; i < (reed ? 10 : 7); i++) {
      const angle = i * 2.4,
        dx = Math.cos(angle),
        dz = Math.sin(angle)
      const x = (r() - 0.5) * 0.52,
        z = (r() - 0.5) * 0.52
      const width = reed ? 0.034 : 0.08,
        lean = 0.12 + r() * (reed ? 0.2 : 0.54)
      const h = 0.49 + r() * 0.62
      vertex(x - width * dz, -0.19, z + width * dx, 0.14)
      vertex(x + width * dz, -0.19, z - width * dx, 0.24)
      vertex(x + dx * lean, h, z + dz * lean, 0.97 + r() * 0.43)
    }
    if (reed) {
      for (const s of [-1, 1]) {
        const x = s * 0.16
        vertex(x - 0.014, -0.17, 0, 0.2)
        vertex(x + 0.014, -0.17, 0, 0.3)
        vertex(x, 1.25, 0.14, 0.81)
        vertex(x - 0.038, 1.07, 0.12, 0.24)
        vertex(x + 0.038, 1.07, 0.12, 0.26)
        vertex(x, 1.32, 0.14, 0.49)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const normals = new Float32Array(positions.length)
  for (let j = 1; j < normals.length; j += 3) normals[j] = 1
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3))
  return geo
}

export function meadow(scene, wind, focus) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.uniforms.time = wind.time
    s.uniforms.windPower = wind.strength
    s.uniforms.frost = wind.frost
    s.uniforms.focus = { value: focus }
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal*=faceDirection;',
    )
    s.vertexShader =
      'uniform vec3 focus; uniform float time,windPower,frost;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
        vec3 base=instanceMatrix[3].xyz;
        float fade=1.-smoothstep(37.,48.,length(base.xz-focus.xz));
        float bend=sin(base.x*.37+base.z*.64+time*1.87)+.46*sin(base.z*1.6+time*3.);
        vec3 transformed=position;
        transformed.x+=(.16*bend*(.77+windPower*1.6)+windPower*.28)*max(position.y,0.);
        transformed.y*=1.-.65*frost;
        transformed*=fade;
      `,
      )
  }
  const group = new T.Group()
  scene.add(group)
  const meshes = { grass: clump('grass'), reeds: clump('reeds'), flowers: clump('flowers') }
  const matrix = new T.Matrix4()
  const palette = {
    grass: [0xb7ac6b, 0x597342],
    reeds: [0xbd9857, 0x586f49],
    flowers: [0xff9e07, 0xfff6de, 0xb667ff],
  }
  for (const key in palette) palette[key] = palette[key].map((c) => new T.Color(c))
  const tint = new T.Color(),
    ochre = new T.Color(0xff7621),
    jade = new T.Color(0x648450)
  const pool = new Map()
  function tile(i, j) {
    const key = i + ',' + j
    const span = 2 * extent + 1
    // Only one strip changes at a tile boundary. Reuse its GPU buffers.
    const slot = (((i % span) + span) % span) * span + (((j % span) + span) % span)
    let entry = pool.get(slot)
    if (entry?.key === key) return
    if (!entry) {
      entry = { parts: {} }
      pool.set(slot, entry)
      for (const kind in meshes) {
        const batch = new T.InstancedMesh(meshes[kind], mat, attempts)
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        batch.receiveShadow = true
        entry.parts[kind] = batch
        group.add(batch)
      }
    }
    entry.key = key
    const { parts } = entry
    for (const batch of Object.values(parts)) batch.count = 0
    plantTile(i, j, (kind, x, y, z, angle, h, patch, region) => {
      const batch = parts[kind]
      const width = kind === 'grass' ? 0.69 : h * 1.17
      matrix.makeRotationY(angle)
      matrix.scale(scale.set(width, h, width))
      matrix.setPosition(x, y, z)
      batch.setMatrixAt(batch.count, matrix)
      const colors = palette[kind]
      if (kind === 'flowers') tint.copy(colors[Math.floor(3 * noise(x / 4, z / 5))])
      else
        tint
          .copy(colors[0])
          .lerp(colors[1], patch)
          .multiplyScalar(0.74 + 0.41 * Math.sin(angle) ** 2)
      if (region)
        tint.lerp(ochre, region.grove * 0.55 + region.mesa * 0.9).lerp(jade, region.marsh * 0.74)
      batch.setColorAt(batch.count++, tint)
    })
    for (const batch of Object.values(parts)) {
      batch.visible = !!batch.count
      if (!batch.visible) continue
      batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = true
      batch.computeBoundingSphere()
      batch.boundingSphere.radius += 0.6
    }
  }
  const scale = new T.Vector3()
  let lastX, lastZ
  return (p, quality) => {
    group.visible = quality > 0
    if (!group.visible) return
    const x = Math.floor(p.x / size),
      z = Math.floor(p.z / size)
    if (x === lastX && z === lastZ) return
    lastX = x
    lastZ = z
    for (let i = x - extent; i <= x + extent; i++)
      for (let j = z - extent; j <= z + extent; j++) tile(i, j)
  }
}
