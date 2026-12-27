import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sceneryBatches } from './woodland.js'
import { rng } from './land.js'

// Bake each desert silhouette once and reuse the mesh across the plateau.
function painted(geo, tint) {
  const mesh = geo.index ? geo.toNonIndexed() : geo
  const rgb = new T.Color(tint)
  const colors = new T.BufferAttribute(new Float32Array(mesh.attributes.position.count * 3), 3)
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
  return mesh.setAttribute('color', colors)
}

function saguaro() {
  const green = 0x437353
  const parts = [painted(new T.CylinderGeometry(0.052, 0.066, 1.1, 10).translate(0, 0.45, 0), green)]
  function crown(x, y, r) {
    parts.push(painted(new T.IcosahedronGeometry(r, 1).translate(x, y, 0), 0x70944a))
    for (const s of [-1, 1])
      parts.push(painted(new T.IcosahedronGeometry(0.018).translate(x + s * 0.021, y + r, 0), 0xf2592f))
  }
  crown(0, 1, 0.053)
  for (const s of [-1, 1]) {
    const y = s > 0 ? 0.26 : 0.51
    const line = new T.CatmullRomCurve3(
      [
        [0, y],
        [0.14, y + 0.02],
        [0.23, y + 0.11],
        [0.24, y + 0.34],
      ].map(([x, h]) => new T.Vector3(s * x, h, 0)),
    )
    parts.push(painted(new T.TubeGeometry(line, 7, 0.041, 7, false), green))
    crown(0.24 * s, y + 0.34, 0.042)
  }
  return mergeGeometries(parts)
}

function stack() {
  // Sandstone ledges alternate with undercut beds and a resistant capstone.
  const random = rng(77)
  const profile = [
    [-0.52, 0.44],
    [0.17, 0.36],
    [0.26, 0.25],
    [0.32, 0.26],
    [0.36, 0.2],
    [0.58, 0.18],
    [0.63, 0.155],
    [0.72, 0.17],
    [0.75, 0.135],
    [0.83, 0.13],
    [0.85, 0.21],
    [0.96, 0.21],
    [1, 0.15],
    [1.01, 0],
  ]
  const strata = [
    0x983f27, 0xdf7841, 0x92321e, 0xe9a264, 0xb44427, 0xde8a57, 0xba4c27, 0xffbf7b, 0xb45339, 0x823522,
    0xe3814c, 0xffad64, 0xf2af78,
  ]
  const lobes = Array.from({ length: 11 }, () => 0.86 + random() * 0.31)
  const rings = profile.map(([y, r]) =>
    lobes.map((l, i) => {
      const a = (i * 2 * Math.PI) / lobes.length,
        w = l * r * (0.96 + random() * 0.08)
      return [Math.sin(a) * w + 0.054 * y, y + random() * 0.012, Math.cos(a) * w]
    }),
  )
  const pieces = []
  for (let j = 0; j < rings.length - 1; j++) {
    const points = [],
      uv = []
    for (let i = 0; i < lobes.length; i++) {
      const next = (i + 1) % lobes.length
      for (const [x, y] of [
        [i, j],
        [next, j],
        [i, j + 1],
        [next, j],
        [next, j + 1],
        [i, j + 1],
      ]) {
        points.push(...rings[y][x])
        uv.push((x === 0 && i !== 0 ? lobes.length : x) * 0.41, rings[y][x][1] * 5)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    pieces.push(painted(geo, strata[j]))
  }
  return mergeGeometries(pieces)
}

export function badlands(scene, pillars, cacti, stone, shade) {
  const random = rng(119)
  for (const cliff of [true, false]) {
    const list = cliff ? pillars : cacti
    const mat = new T.MeshLambertMaterial({ vertexColors: true, map: cliff ? stone : null })
    const group = new T.InstancedMesh(cliff ? stack() : saguaro(), mat, list.length)
    const dummy = new T.Object3D()
    list.forEach(([x, y, z, h], i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.y = random() * Math.PI * 2
      dummy.scale.set(h * (cliff ? 0.79 + random() : 1), h, h)
      dummy.updateMatrix()
      group.setMatrixAt(i, dummy.matrix)
      group.setColorAt(
        i,
        new T.Color(0xffffff).multiplyScalar((cliff ? 4.4 : 1) * (0.7 + 0.56 * random())),
      )
      shade(x, z, h * (cliff ? 0.65 : 0.43), 0.61)
    })
    sceneryBatches(scene, group)
  }
}
