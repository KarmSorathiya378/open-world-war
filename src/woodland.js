import { driftField } from './winter.js'
import * as T from 'three'
import { rng, noise, biomeAt } from './land.js'

// Sculpture in local tree coordinates. A little of each face normal stays
// visible through the round shading. Crown undersides are cooler than the tips.
export function treeShape(kind, seed = 1, distant = false) {
  const r = rng(501 + seed)
  const positions = [],
    colors = [],
    normals = []
  function triangle(a, b, c, tint) {
    const flat = new T.Vector3()
      .subVectors(b.p, a.p)
      .cross(new T.Vector3().subVectors(c.p, a.p))
      .normalize()
    for (const { p, n, shade } of [a, b, c]) {
      positions.push(p.x, p.y, p.z)
      const normal = n.clone().lerp(flat, 0.28).normalize()
      normals.push(normal.x, normal.y, normal.z)
      colors.push(tint.r * shade, tint.g * (0.18 + 0.82 * shade), tint.b * (0.58 + 0.42 * shade))
    }
  }
  function point(x, y, z, n, shade) {
    return { p: new T.Vector3(x, y, z), n, shade }
  }
  // Tapered bent trunks, forked limbs, and deep roots to meet sloping terrain.
  function limb(x, y, z, u, v, w, radius) {
    const ring = (x, y, z, rad, light) =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3,
          dx = Math.cos(a),
          dz = Math.sin(a)
        return point(
          x + dx * rad,
          y,
          z + dz * rad,
          new T.Vector3(dx, 0.25, dz),
          light * (i % 2 ? 0.72 : 1),
        )
      })
    const low = ring(x, y, z, radius, 0.72),
      high = ring(u, v, w, radius * 0.44, 1.45)
    const bark = new T.Color(0x5f4836)
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      triangle(low[i], high[i], high[j], bark)
      triangle(low[i], high[j], low[j], bark)
    }
  }
  if (kind === 'trunk') {
    limb(0, -0.13, 0, 0.026, 0.41, 0, 0.049)
    if (!distant)
      for (let j = 0; j < 3; j++)
        limb(0.019, 0.23 + 0.05 * j, 0, 0.22 * Math.cos(j * 2.4), 0.64, 0.22 * Math.sin(j * 2.4), 0.018)
  } else if (kind === 'pine') {
    limb(0, -0.11, 0, 0, 0.65, 0, 0.041)
    const levels = distant ? 3 : 5,
      count = distant ? 8 : 16
    for (let tier = 0; tier < levels; tier++) {
      const t = tier / (levels - 1),
        height = 0.15 + t * 0.572,
        reach = (0.254 - 0.142 * t) * (0.9 + 0.17 * r())
      const angle = r() * 6
      const tip = point(
        0.016 * t,
        height + (distant ? 0.36 : 0.295),
        -0.015 * t,
        new T.Vector3(0, 1, 0),
        1.52 + t * 0.8,
      )
      const base = point(0, height + 0.043, 0, new T.Vector3(0, -1, 0), 0.16)
      const skirt = Array.from({ length: count }, (_, i) => {
        const a = angle + (i * 2 * Math.PI) / count,
          dx = Math.cos(a),
          dz = Math.sin(a)
        const radius = reach * (i % 2 ? 0.78 : 1) * (0.94 + r() * 0.21)
        return point(
          dx * radius,
          height + (i % 2 ? 0.052 : -0.01) + 0.031 * r(),
          dz * radius,
          new T.Vector3(dx, 0.7, dz).normalize(),
          (0.32 + t * 0.53 + r() * 0.33) * (i % 2 ? 0.67 : 1),
        )
      })
      const tint = new T.Color(0xffffff)
      for (let i = 0; i < count; i++) {
        const a = skirt[i],
          b = skirt[(i + 1) % count]
        triangle(a, tip, b, tint)
        triangle(b, base, a, tint)
      }
    }
  } else {
    const bush = kind === 'bush'
    // Six overlapping masses plus small tufts around the silhouette.
    const geo = distant || bush ? new T.IcosahedronGeometry(1, 0) : new T.DodecahedronGeometry(1, 0)
    const pos = geo.attributes.position
    for (let j = 0; j < 6; j++) {
      if (distant && (j === 1 || j === 3 || j === 4)) continue
      const top = j === 5
      const angle = j * 2.4
      const x = top ? 0 : 0.213 * Math.sin(angle),
        z = top ? 0 : 0.213 * Math.cos(angle)
      const y = top ? 0.799 : 0.515 + j * 0.055
      const radius = distant ? 0.297 : top ? 0.278 : 0.184 + r() * 0.077
      const tint = new T.Color(0xffffff).multiplyScalar(0.74 + 0.092 * j)
      function leaf(dx, dy, dz, size = 1) {
        const n = new T.Vector3(dx, dy + 0.65, dz).normalize()
        const h = y + dy * radius * 0.91 * size
        return point(
          (x + dx * radius * size) * 1.03,
          bush ? (h - 0.32) * 1.2 : h,
          z + dz * radius * size,
          n,
          0.38 + 0.91 * (h - 0.31) + 0.65 * Math.max(0, dy),
        )
      }
      geo.rotateY(angle)
      for (let i = 0; i < pos.count; i += 3) {
        const at = (k) => leaf(pos.getX(k), pos.getY(k), pos.getZ(k))
        triangle(at(i), at(i + 1), at(i + 2), tint)
      }
      for (let k = 0; k < (distant ? 0 : 16); k++) {
        const a = r() * 6.28,
          dy = r() * 1.38 - 0.55,
          rr = Math.sqrt(1 - dy * dy)
        const dx = rr * Math.sin(a),
          dz = rr * Math.cos(a)
        const p = leaf(dx, dy, dz, 1.032)
        const l = leaf(dx - dz * 0.24, dy - 0.161, dz + dx * 0.22, 0.891),
          q = leaf(dx + dz * 0.24, dy - 0.161, dz - dx * 0.22, 0.891)
        triangle(l, q, p, tint.clone().multiplyScalar(1.37))
      }
    }
    geo.dispose()
  }
  const geo = new T.BufferGeometry()
  for (const [key, values] of Object.entries({ position: positions, normal: normals, color: colors }))
    geo.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  return geo
}
// Wrap small clusters of brush strokes over the foliage. Local coordinates
// travel with the branches when wind bends them.
function leafPattern() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d'),
    r = rng(102)
  ctx.fillStyle = '#888'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 540; i++) {
    const x = r() * 256,
      y = r() * 256,
      tone = 35 + r() * 198
    ctx.fillStyle = 'rgba(' + tone + ',' + tone + ',' + tone + ',.68)'
    for (let j = 0; j < 4; j++) {
      const a = r() * 0.99 - 0.43,
        w = 4 + r() * 8
      const u = x + r() * 23 - 11,
        v = y + r() * 14 - 7
      for (const dx of [0, u > 128 ? -256 : 256])
        for (const dy of [0, v > 128 ? -256 : 256]) {
          ctx.beginPath()
          ctx.ellipse(u + dx, v + dy, w, w * 0.39, a + j * 0.37, 0, Math.PI * 2)
          ctx.fill()
        }
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

export function woodland(scene, trees, shrubs, pines, shade, wind, focus) {
  const random = rng(857),
    dummy = new T.Object3D()
  const leaves = new T.MeshLambertMaterial({ vertexColors: true })
  const pattern = leafPattern()
  leaves.onBeforeCompile = (s) => {
    windAndClearance(s, wind, focus)
    s.uniforms.pattern = { value: pattern }
    s.vertexShader =
      'varying vec3 barkPos;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n barkPos=position;')
    s.fragmentShader =
      'uniform sampler2D pattern; varying vec3 barkPos;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec3 p=barkPos*1.93;
        float dapple=texture2D(pattern,p.xy+vec2(.51,.23)*p.z).r
                    +texture2D(pattern,p.zy+vec2(.7,-.43)*p.x).r-1.;
        // Break up the flat faces of the canopy and cool the interior leaves.
        float leaf=smoothstep(.1,.75,barkPos.y);
        float crown=clamp(dot(normalize(vNormal),viewMatrix[1].xyz)*.31+.68,0.,1.);
        diffuseColor.rgb*=mix(vec3(.65,.72,.86),vec3(1.14,1.09,.98),crown*leaf);
        diffuseColor.rgb*=1.+dapple*vec3(1.08,.98,.8);
        diffuseColor.rgb+=vec3(.003,.006,.008)+vec3(.023,.018,.003)*smoothstep(.2,.56,dapple);
      `,
      )
  }
  for (const list of [trees, shrubs, ...pines]) {
    const shrub = list === shrubs
    const pine = pines.includes(list)
    const mesh = new T.InstancedMesh(
      treeShape(shrub ? 'bush' : pine ? 'pine' : 'oak', pines.indexOf(list) + 2),
      leaves,
      list.length,
    )
    const trunks = list === trees ? new T.InstancedMesh(treeShape('trunk'), leaves, list.length) : null
    list.forEach(([x, y, z, h], i) => {
      const gold = noise(x / 72 + 2, z / 69 + 8) + random() * 0.24
      const tint = pine
        ? new T.Color(0x243e33).lerp(new T.Color(0x54704a), random() ** 2)
        : shrub
          ? new T.Color(0x405537).lerp(new T.Color(0x99a256), random())
          : new T.Color(0x4d7139).lerp(new T.Color(0xe1b65e), Math.min(0.84, gold ** 7 * 0.37))
      const { grove, marsh, mesa } = biomeAt(x, z)
      tint
        .lerp(new T.Color(gold > 0.62 ? 0xae5528 : 0xd48832), grove * 0.98)
        .lerp(new T.Color(0x47785b), marsh * 0.85)
        .lerp(new T.Color(0xa7a459), mesa * 0.93)
      dummy.position.set(x, y - (shrub ? 0.07 : 0), z)
      dummy.rotation.set(0, random() * 6.28, 0)
      const width = h * (shrub ? 1.33 : pine ? 0.72 + random() * 0.38 : 0.85 + random() * 0.43)
      dummy.scale.set(width, h, width)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, tint.multiplyScalar(0.88 + random() * 0.38))
      if (trunks) trunks.setMatrixAt(i, dummy.matrix)
      shade(x, z, shrub ? h * 2.1 : 3 + h * 0.52, shrub ? 0.38 : 0.67)
    })
    sceneryBatches(
      scene,
      mesh,
      treeShape(shrub ? 'bush' : pine ? 'pine' : 'oak', pines.indexOf(list) + 2, true),
    )
    if (trunks) sceneryBatches(scene, trunks, treeShape('trunk', 1, true))
  }
}

// Give Three.js a separate bounding sphere per grove. A single valley-wide
// instance buffer also submits every distant tree to the 84 m shadow pass.
export function sceneryBatches(scene, source, distant) {
  const cells = new Map()
  const matrix = new T.Matrix4()
  const color = new T.Color()
  for (let i = 0; i < source.count; i++) {
    source.getMatrixAt(i, matrix)
    const col = Math.round(matrix.elements[12] / 200)
    const row = Math.round(matrix.elements[14] / 200)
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
    if (distant) batch.userData.lod = { near: source.geometry, far: distant }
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
    driftField +
    'varying vec2 depositUV; varying float rime; uniform float frost;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float cap=drift(depositUV);
      float snowDust=smoothstep(.032,.14,diffuseColor.g)*smoothstep(.29,.67,cap+.12)*max(frost,rime);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.76,.9),snowDust);
    `,
    )
  shader.vertexShader =
    'varying vec2 depositUV; varying float rime; uniform vec3 deckPosition; uniform float windTime,windPower;\n' +
    shader.vertexShader
      .replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      depositUV=(instanceMatrix*vec4(position,1.)).xz*.29+position.y*4.;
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
      if(amount>-.15 && amount<.94 && distance(base.xz,sight.xz)<h*.49+1.6 && base.y+h>sight.y-3.)
        gl_Position=vec4(2.,2.,2.,1.);
    `,
      )
}
