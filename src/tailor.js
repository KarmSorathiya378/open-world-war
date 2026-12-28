import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ease } from './land.js'

// Coordinates are metres in the rest pose. Every garment uses the same skeleton.
// Surface coordinates stay in bind space so the fabric follows the moving limbs.
const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.68 })
cloth.onBeforeCompile = (shader) => {
  const varying = 'varying vec3 weave; varying vec2 finish;\n'
  shader.vertexShader =
    varying +
    'attribute vec2 surface;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n weave = position; finish = surface;',
    )
  shader.fragmentShader =
    varying +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 stitch = weave * vec3(690.,730.,510.);
      float warp = sin(stitch.x + stitch.z) * sin(stitch.y+stitch.z*.25);
      float wool = 1.-smoothstep(1.6,4.2,length(fwidth(stitch)));
      float wear = sin(weave.y*57.+sin(weave.x*36.))*sin((weave.z+weave.x)*71.);
      diffuseColor.rgb *= 1. + finish.x*(.16*warp*wool + .059*wear);
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor = finish.x;',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\n metalnessFactor = finish.y;',
      )
}
const ball = new T.SphereGeometry(1, 14, 10)
const tube = new T.CylinderGeometry(1, 1, 1, 18)
const bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.14)
const box = new T.BoxGeometry()
const tint = new T.Color()
const local = new T.Object3D()
const point = new T.Vector3(),
  normal = new T.Vector3(),
  normalMatrix = new T.Matrix3()

// Bake differently finished pieces into a single indexed surface. A joint band
// shares the two adjacent bones instead of leaving gaps between rigid segments.
export function tailor() {
  const xyz = [],
    normals = [],
    colors = [],
    surfaces = [],
    indices = [],
    weights = [],
    triangles = []
  const bones = []
  function bone(name, parent, x = 0, y = 0, z = 0) {
    const b = new T.Bone()
    b.name = name
    b.position.set(x, y, z)
    b.userData.index = bones.length
    bones.push(b)
    if (parent) parent.add(b)
    return b
  }
  const band = (a, b, y, r) => ({ a, b, y, r })
  function piece(anchor, geometry, color, at, size, angles, finish = 0.82, occlusion = 1) {
    const start = xyz.length / 3
    local.position.set(...at)
    local.rotation.set(...(angles || [0, 0, 0]))
    local.scale.set(...size)
    local.updateMatrix()
    normalMatrix.getNormalMatrix(local.matrix)
    const { position, normal: ns, shade } = geometry.attributes
    const a = (anchor.a || anchor).userData.index,
      b = (anchor.b || anchor).userData.index
    tint.set(color)
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(local.matrix)
      normal.fromBufferAttribute(ns, i).applyMatrix3(normalMatrix).normalize()
      const influence = a === b ? 0 : ease(anchor.y + anchor.r, anchor.y - anchor.r, point.y)
      const value = (shade ? shade.getX(i) : 1) * occlusion * (0.91 + normal.y * 0.09)
      colors.push(tint.r * value, tint.g * value, tint.b * value)
      surfaces.push(finish, finish < 0.4 ? 0.82 : finish < 0.57 ? 0.12 : 0)
      xyz.push(point.x, point.y, point.z)
      normals.push(normal.x, normal.y, normal.z)
      indices.push(a, b, 0, 0)
      weights.push(1 - influence, influence, 0, 0)
    }
    if (geometry.index) for (const i of geometry.index.array) triangles.push(start + i)
    else for (let i = 0; i < position.count; i++) triangles.push(start + i)
  }
  function panel(b, c, at, size, angles, finish, soft = true) {
    piece(b, soft ? bevel : box, c, at, size, angles, finish)
  }
  function oval(b, c, at, size, angles, finish) {
    piece(b, ball, c, at, size, angles, finish)
  }
  function cylinder(b, c, at, size, angles, finish) {
    piece(b, tube, c, at, size, angles, finish)
  }
  function cord(b, c, points, r, finish = 0.68, segments = 6) {
    const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const g = new T.TubeGeometry(line, (points.length - 1) * 2, r, segments, false)
    piece(b, g, c, [0, 0, 0], [1, 1, 1], null, finish)
    g.dispose()
  }
  // Horizontal cuts are specified from the hem up as y, half width, depth,
  // centre x and z, wrinkle amplitude and ambient occlusion.
  function cut(b, c, rows, finish = 0.82, count = 24, shape = 1) {
    const pos = [],
      ao = [],
      faces = []
    const curve = (x) => Math.sign(x) * Math.abs(x) ** shape
    for (let j = 0; j < rows.length; j++) {
      const [y, w, d, x = 0, z = 0, fold = 0, shade = 1] = rows[j]
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * Math.PI) / count
        const rib = Math.sin(a * 5 + 7 * y) + 0.37 * Math.cos(9 * a - 18 * y)
        const stretch = 1 + fold * rib
        pos.push(
          x + w * curve(Math.sin(a)) * stretch,
          y + fold * 0.24 * Math.sin(a * 2.0 + 5.8 * y),
          z + d * curve(Math.cos(a)) * stretch,
        )
        ao.push(shade * (1 + fold * rib * 2.2))
        const base = j * count,
          k = base + i,
          n = base + ((i + 1) % count)
        if (j) faces.push(k - count, n - count, k, n - count, n, k)
      }
    }
    const g = new T.BufferGeometry()
    g.setIndex(faces)
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('shade', new T.Float32BufferAttribute(ao, 1))
    g.computeVertexNormals()
    piece(b, g, c, [0, 0, 0], [1, 1, 1], null, finish)
    g.dispose()
  }
  function bind(body) {
    const g = new T.BufferGeometry()
    for (const [key, data, n] of [
      ['position', xyz, 3],
      ['normal', normals, 3],
      ['color', colors, 3],
      ['skinWeight', weights, 4],
      ['surface', surfaces, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(data, n))
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
    g.setIndex(triangles)
    const mesh = new T.SkinnedMesh(g, cloth)
    mesh.name = 'Stonepine field mechanic'
    body.add(bones[0], mesh)
    body.updateMatrixWorld(true)
    mesh.bind(new T.Skeleton(bones))
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  return { bone, band, cut, panel, oval, cylinder, cord, bind }
}
