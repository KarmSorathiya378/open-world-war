import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng, noise, biomeAt } from './land.js'

// One small cutout of a leafy branch, reused at different angles around the crown.
function branchMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const c = canvas.getContext('2d')
  const r = rng(3524)
  function twig(x, y, angle, len, depth) {
    const u = x + len * Math.sin(angle),
      v = y - len * Math.cos(angle)
    c.lineWidth = 0.7 + depth ** 2 * 0.25
    c.strokeStyle = '#746655'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
    if (depth) {
      for (let i = -1; i <= 1; i++)
        twig(u, v, angle * 0.86 + i * (0.38 + 0.8 * r()), len * (0.53 + 0.29 * r()), depth - 1)
      return
    }
    const brightness = 110 + r() * 75 + (270 - v) * 0.24
    for (let j = 0; j < 32; j++) {
      const a = r() * Math.PI * 2,
        d = 24 * Math.sqrt(r())
      const l = brightness * (0.61 + r() * 0.54)
      c.fillStyle = `rgb(${l},${l},${0.88 * l})`
      c.beginPath()
      c.ellipse(
        u + Math.cos(a) * d,
        v + Math.sin(a) * d,
        3 + r() * 3,
        1.9 + r() * 1.6,
        a + r(),
        0,
        Math.PI * 2,
      )
      c.fill()
    }
  }
  twig(192, 384, 0, 93, 4)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Branches radiate around a tapered trunk. Upward facing normals soften the seams
// between overlapping leaf cards. The roots stay fixed as the tips bend.
function crown(shrub) {
  const leaves = []
  for (let i = 0; i < (shrub ? 8 : 17); i++) {
    const t = i / 16,
      a = i * 2.4
    const length = shrub ? 0.82 : 0.52 - 0.18 * t
    const card = new T.PlaneGeometry(length * 1.12, length)
      .translate(0, length * 0.5, 0)
      .rotateX(shrub ? 0.92 : 0.78 - 0.61 * t)
      .rotateY(a)
      .translate(0, shrub ? 0 : 0.21 + t * 0.49, 0)
    const normals = card.attributes.normal
    for (let j = 0; j < 4; j++) normals.setXYZ(j, 0.4 * Math.sin(a), 1, 0.4 * Math.cos(a))
    leaves.push(card)
  }
  return mergeGeometries(leaves)
}

function aspenBark() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 512
  const c = canvas.getContext('2d')
  const r = rng(902)
  c.fillStyle = '#b5ad97'
  c.fillRect(0, 0, 128, 512)
  for (let i = 0; i < 2300; i++) {
    const y = r() * 512
    c.fillStyle = r() < 0.43 ? '#ebe2d4' : '#392722'
    c.globalAlpha = 0.17 + r() * 0.7
    c.fillRect(r() * 128, y, 1 + 18 * r() ** 3, 1 + 4 * r() ** 3)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function woodland(scene, trees, shrubs, shade, wind, focus) {
  const random = rng(857)
  const dummy = new T.Object3D()
  const map = branchMap()
  const leaves = new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: 0.36 })
  leaves.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal*=faceDirection;',
    )
    windAndClearance(s, wind, focus)
  }
  const bark = new T.MeshLambertMaterial({ map: aspenBark() })
  bark.onBeforeCompile = (s) => windAndClearance(s, wind, focus)
  for (const list of [trees, shrubs]) {
    const shrub = list === shrubs
    const mesh = new T.InstancedMesh(crown(shrub), leaves, list.length)
    const trunks = shrub
      ? null
      : new T.InstancedMesh(
          new T.CylinderGeometry(0.004, 0.018, 0.89, 6, 4).translate(0, 0.35, 0),
          bark,
          list.length,
        )
    list.forEach(([x, y, z, h], i) => {
      const gold = noise(x / 72 + 2, z / 69 + 8) + random() * 0.24
      const tint = shrub
        ? new T.Color(0x54692e).lerp(new T.Color(0xb2ad48), random())
        : new T.Color(0x83ad4b).lerp(new T.Color(0xffb62c), Math.min(1, gold ** 3))
      const { grove, marsh, mesa } = biomeAt(x, z)
      tint
        .lerp(new T.Color(gold > 0.62 ? 0xd44c1b : 0xff9a1a), grove * 0.92)
        .lerp(new T.Color(0x428453), marsh * 0.9)
        .lerp(new T.Color(0x8b8d4f), mesa * 0.92)
      dummy.position.set(x, y - (shrub ? 0.07 : 0), z)
      dummy.rotation.set(0, random() * 6.28, 0)
      dummy.scale.set(shrub ? h * 1.35 : h, h, shrub ? h * 1.35 : h)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, tint.multiplyScalar(1.18 + random() * 0.57))
      if (trunks) trunks.setMatrixAt(i, dummy.matrix)
      shade(x, z, shrub ? h * 2.1 : 3 + h * 0.44, shrub ? 0.38 : 0.64)
    })
    sceneryBatches(scene, mesh)
    if (trunks) sceneryBatches(scene, trunks)
  }
}

// Give Three.js a separate bounding sphere per grove. A single valley-wide
// instance buffer also submits every distant tree to the 84 m shadow pass.
export function sceneryBatches(scene, source) {
  const cells = new Map()
  const matrix = new T.Matrix4()
  const color = new T.Color()
  for (let i = 0; i < source.count; i++) {
    source.getMatrixAt(i, matrix)
    const col = Math.round(matrix.elements[12] / 400)
    const row = Math.round(matrix.elements[14] / 400)
    const key = col + ',' + row
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(i)
  }
  for (const ids of cells.values()) {
    const batch = new T.InstancedMesh(source.geometry, source.material, ids.length)
    ids.forEach((id, i) => {
      source.getMatrixAt(id, matrix)
      batch.setMatrixAt(i, matrix)
      if (source.instanceColor) {
        source.getColorAt(id, color)
        batch.setColorAt(i, color)
      }
    })
    batch.castShadow = batch.receiveShadow = true
    batch.computeBoundingSphere()
    batch.boundingSphere.radius += 1 // allow for wind displacement
    batch.userData.grove = true
    scene.add(batch)
  }
}

export function windAndClearance(shader, wind, focus) {
  shader.uniforms.deckPosition = focus
  shader.uniforms.windTime = wind.time
  shader.uniforms.windPower = wind.strength
  shader.uniforms.frost = wind.frost
  shader.fragmentShader =
    'varying float rime; uniform float frost;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float snowDust=smoothstep(.015,.19,diffuseColor.g)*.79*max(frost,rime);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.76,.9),snowDust);
    `,
    )
  shader.vertexShader =
    'varying float rime; uniform vec3 deckPosition; uniform float windTime,windPower;\n' +
    shader.vertexShader
      .replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      rime=smoothstep(380.,710.,-base.z)*smoothstep(-164.,164.,-base.z-abs(base.x));
      float gust=sin(base.z*.17+base.x*.31+windTime*1.4);
      float flutter=sin(position.y*7.+base.x+windTime*2.1);
      transformed.x+=max(position.y,0.)*position.y*((.014*gust+.006*flutter)*(.74+windPower*2.)+.021*windPower);
    `,
      )
      .replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      vec3 axis=deckPosition-cameraPosition;
      float amount=dot(base.xz-cameraPosition.xz,axis.xz)/max(1.,dot(axis.xz,axis.xz));
      vec3 sight=cameraPosition+axis*amount;
      float h=length(instanceMatrix[1].xyz);
      if(amount>-.15 && amount<.94 && distance(base.xz,sight.xz)<h*.33+1.6 && base.y+h>sight.y-3.)
        gl_Position=vec4(2.,2.,2.,1.);
    `,
      )
}
