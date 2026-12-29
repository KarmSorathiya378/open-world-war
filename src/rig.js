import { hatch, crownZ, roofY, ring } from './deck.js'
import * as T from 'three'
import { driftField } from './winter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { paints } from './dispatch.js'
import { pennant } from './pennant.js'
import { maps, V } from './environment.js'
import { height, offset, ease, mix, clamp, wrap } from './land.js'
import { slots, deck, materials, scale, classes, guns, muzzle } from './game.js'

const metal = 0x475155,
  black = 0x242b30,
  edge = 0x84918e,
  brass = 0xac7946,
  gold = 0xd3af71,
  beam = 0x62442d,
  trim = 0x3d2e27,
  cream = 0xe1c798,
  silver = 0xb1bdbb
const boxGeo = new T.BoxGeometry(),
  bevelGeo = new RoundedBoxGeometry(1, 1, 1, 1, 0.052),
  tubeGeo = new T.CylinderGeometry(0.5, 0.5, 1, 18),
  ballGeo = new T.IcosahedronGeometry(0.5, 1)
// The walker and market kits share materials, including the roofs and exposed metal.
const daylight = { value: 1 },
  wet = { value: 0 },
  frost = { value: 0 }
export function weatherSurfaces(climate) {
  daylight.value = (0.34 + 0.66 * climate.day) * (1 - 0.38 * climate.cloud)
  wet.value = climate.wet
  frost.value = climate.frost
}

// The surface scan sets broad value changes. Grain follows each local panel.
function surface(map, normalMap, amount, roughness, metalness, grain) {
  const material = new T.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new T.Vector2(amount * 0.47, amount * 0.47),
    vertexColors: true,
    roughness,
    metalness,
    envMapIntensity: metalness > 0.4 ? 1.6 : 0.46,
  })
  if (metalness > 0.4) material.roughnessMap = maps.rough
  material.onBeforeCompile = (s) => {
    edgeLight(s)
    Object.assign(s.uniforms, { wet, frost })
    s.fragmentShader =
      driftField +
      'uniform float wet, frost;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec3 scan=texture2D(map,vMapUv,.25).rgb;
    float luma=dot(scan,vec3(.299,.587,.114));
    float value=clamp(${grain}+luma*${metalness > 0.4 ? '8.3' : '3.85'},.42,1.62);
    float brush=.32+.61*value+.12*smoothstep(.96,1.13,value);
    ${
      map === maps.wood
        ? `
    float line=vMapUv.y*38.+.75*sin(vMapUv.x*9.+sin(11.*vMapUv.y))+.48*sin(vMapUv.x*4.);
    float knots=sin(line+1.62*sin(line*.57+vMapUv.x*5.));
    brush+=(.108*smoothstep(.64,.94,knots)-.14*smoothstep(.74,.98,-knots))*(1.-smoothstep(.18,1.1,fwidth(line)));
    `
        : ''
    }
    vec3 grainTint=clamp(scan/max(luma,.035),vec3(.69),vec3(1.31));
    diffuseColor.rgb*=brush*mix(vec3(1.),grainTint,.52);
    diffuseColor.rgb*=mix(.82,1.08,smoothstep(.07,.29,luma));
    `,
        )
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float upFacing=inverseTransformDirection(normalize(vNormal),viewMatrix).y;
      float collected=smoothstep(.34,.91,upFacing+.42*luma)*frost*smoothstep(.24,.67,drift(vMapUv*3.2));
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-wet*.19),vec3(.73,.84,.95)*(.75+luma),collected);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor*(1.-.46*wet),.88,collected);
    `,
        )
  }
  material.customProgramCacheKey = () => String(grain)
  return material
}
// Lift deep shadows toward indigo. The narrow colored rim follows the
// surface normal in view space and is attenuated before distance fog.
function edgeLight(shader) {
  shader.uniforms.daylight = daylight
  shader.fragmentShader =
    'uniform float daylight;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float grazing = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float skyward = inverseTransformDirection(normal,viewMatrix).y*.5+.5;
      vec3 rim = mix(vec3(.085,.198,.45),vec3(.98,.72,.31),skyward);
      float lightness=dot(outgoingLight,vec3(.24,.65,.11));
      vec3 bounce=vec3(.008,.012,.031)*(1.-smoothstep(.035,.32,lightness));
      outgoingLight+=(bounce+rim*(.022*smoothstep(.35,.82,grazing)+.067*smoothstep(.78,.97,grazing)))*daylight;
      #include <opaque_fragment>
      `,
    )
}
const mats = {
  base: new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.09,
    envMapIntensity: 0.48,
  }),
  glass: new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.16,
    metalness: 0.34,
    envMapIntensity: 1.6,
    emissive: 0xff942c,
    emissiveIntensity: 0.58,
  }),
  rubber: new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
    envMapIntensity: 0.06,
  }),
  alloy: surface(maps.plate, maps.plateNormal, 0.68, 0.54, 0.62, 0.76),
  wood: surface(maps.wood, maps.oakNormal, 0.91, 0.81, 0.04, 0.39),
  roof: surface(maps.roof, maps.slateNormal, 0.78, 0.54, 0.18, 0.45),
  glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
}
mats.base.onBeforeCompile = edgeLight
mats.glow.defines = { USE_UV: '' }
mats.glow.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <color_fragment>',
    `
 #include <color_fragment>
 float border=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));
 vec3 amber=mix(vec3(1.,.31,.12),vec3(1.41,1.36,1.17),smoothstep(.0,.42,border));
 diffuseColor.rgb*=amber*(.72+.41*vUv.y);
 `,
  )
}
const metals = new Set([
  metal,
  0x282d33,
  0xae7840,
  0xd1b57a,
  black,
  edge,
  brass,
  gold,
  silver,
  0x303941,
  0xd09345,
  0xffbf54,
  0x667278,
  0x475058,
  0x1c2524,
  0x884b27,
  0xab6e35,
])
const timberColors = new Set([
  beam,
  0x64432c,
  0x3d2e27,
  trim,
  0x543221,
  0x351f18,
  0x966339,
  0xa77747,
  0xb6612e,
  0xc57234,
  0x8d4d2a,
  0x773b21,
  0x412317,
  0x74432c,
  0x653a28,
  0x925426,
  0x472e18,
  0xa75c2a,
  0x844b26,
])
const tmp = new T.Object3D()
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
// Bake joints and panels separately. Each rigid assembly draws once per surface.
const farTube = new T.CylinderGeometry(0.5, 0.5, 1, 6)
const farBall = new T.IcosahedronGeometry(0.5, 0)
export function kit(distant = false) {
  const batches = {}
  function add(geo, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, key = 'base') {
    // Keep the same silhouette, flag and articulated joints. Drop fittings
    // smaller than a pixel and share the painted surfaces at distance.
    if (distant) {
      if (Math.max(w, h, d) < 0.34 || w * h * d < 0.006) return
      if (geo === tubeGeo) geo = farTube
      if (geo === ballGeo) geo = farBall
      if (!['glass', 'glow'].includes(key)) key = 'base'
    }
    if (!distant && key === 'base' && geo === boxGeo) {
      if (metals.has(tint)) key = 'alloy'
      else if (timberColors.has(tint)) key = 'wood'
    }
    const isBox = geo === boxGeo
    if (!distant && isBox && Math.min(w, h, d) > 0.195 && Math.max(w, h, d) < 4 && key !== 'glow')
      geo = bevelGeo
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    tmp.rotation.set(rx, ry, rz, 'YXZ')
    tmp.updateMatrix()
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    // UV scale follows local dimensions so long beams keep a consistent grain.
    if (isBox && ['wood', 'alloy', 'roof'].includes(key)) {
      const uv = g.attributes.uv,
        n = g.attributes.normal
      for (let i = 0; i < uv.count; i++) {
        const ax = Math.abs(n.getX(i)) > 0.6 ? d : w,
          ay = Math.abs(n.getY(i)) > 0.6 ? d : h
        const vertical = key === 'wood' && ay > ax
        const unit = key === 'alloy' ? 1.65 : key === 'roof' ? 3.35 : 2.4
        const u = (uv.getX(i) * ax) / unit,
          v = (uv.getY(i) * ay) / unit
        uv.setXY(i, (vertical ? v : u) + x * 0.47 + y * 0.91, (vertical ? -u : v) + y * 0.41 + z * 0.39)
      }
    }
    g.applyMatrix4(tmp.matrix)
    const c = new T.Color(tint),
      arr = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = c.r
      arr[i + 1] = c.g
      arr[i + 2] = c.b
    }
    g.setAttribute('color', new T.BufferAttribute(arr, 3))
    ;(batches[key] ??= []).push(g)
  }
  function box(...a) {
    add(boxGeo, ...a)
  }
  function cyl(c, x, y, z, d, h, axis = 'y', k = 'alloy') {
    add(
      tubeGeo,
      c,
      x,
      y,
      z,
      d,
      h,
      d,
      axis === 'z' ? Math.PI / 2 : 0,
      0,
      axis === 'x' ? Math.PI / 2 : 0,
      k,
    )
  }
  function ball(c, x, y, z, w, h = w, d = w) {
    add(ballGeo, c, x, y, z, w, h, d)
  }
  function finish(parent) {
    for (const [key, b] of Object.entries(batches)) {
      const m = new T.Mesh(mergeGeometries(b), mats[key])
      m.castShadow = m.receiveShadow = key !== 'glow'
      parent.add(m)
    }
    return parent
  }
  return { box, ball, cyl, finish }
}
const both = [-1, 1]
const prototypes = new Map()
function prefab(key, build) {
  if (!prototypes.has(key)) {
    const g = new T.Group()
    g.userData.distant = key.startsWith('distant:')
    build(g)
    prototypes.set(key, g)
  }
  return prototypes.get(key).clone()
}
function timber(g, paint, size) {
  const { box, cyl, ball, finish } = kit(g.userData.distant)
  // Riveted undercarriage and continuous balcony
  box(black, 0, -0.52, 0, 4.85, 0.8, 4.85)
  box(metal, 0, -0.19, 0, 6.85, 0.51, 6.54)
  box(edge, 0, -0.32, 0, 6.99, 0.09, 6.68)
  box(beam, 0, 0.06, 0, 6.85, 0.16, 6.52)
  for (let j = -12; j <= 12; j++) box(j % 2 ? 0x966339 : 0xa77747, j * 0.274, 0.16, 0, 0.264, 0.12, 6.6)
  for (const s of both) {
    for (let i = -5; i <= 5; i++) {
      box(metal, i * 0.6, -0.16, 3.33 * s, 0.48, 0.31, 0.1)
      cyl(silver, i * 0.6, -0.13, s * 3.4, 0.07, 0.04, 'z')
      cyl(brass, s * 3.49, -0.16, i * 0.56, 0.09, 0.07, 'x')
    }
    for (const f of both) {
      box(trim, s * 2.22, 1.81, f * 2.31, 0.28, 3.55, 0.27)
      box(beam, s * 2.23, 3.46, f * 2.35, 0.38, 0.31, 0.33)
      box(metal, s * 2.26, 0.52, f * 2.37, 0.38, 0.65, 0.36)
      for (let i = 0; i < 3; i++) cyl(brass, s * 2.26, 0.39 + 0.17 * i, f * 2.575, 0.07, 0.06, 'z')
    }
    // A clipped hip roof leaves a level gun deck between the two shingled wings.
    for (let j = 0; j < 6; j++)
      box(j % 2 ? 0xad512b : 0xc57234, 0, 3.49 + j * 0.16, s * 2.32, 4.65 - j * 0.29, 0.158, 0.13)
    box(beam, 0, 3.45, s * 2.41, 5.26, 0.22, 0.22)
    for (const side of both) {
      box(trim, side * 1.25, 3.92, s * 2.45, 0.16, 1.12, 0.13, 0, 0, -side * 0.77)
      box(brass, side * 1.92, 3.9, s * 2.58, 1.61, 0.1, 0.22, 0, 0, -side * 0.73)
    }
    // Compass rose
    cyl(trim, 0, 3.91, s * 2.59, 1.18, 0.16, 'z')
    cyl(brass, 0, 3.91, s * 2.7, 1.02, 0.12, 'z')
    cyl(black, 0, 3.91, s * 2.78, 0.84, 0.09, 'z')
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4
      box(
        n % 2 ? cream : gold,
        Math.sin(a) * 0.24,
        3.91 + Math.cos(a) * 0.24,
        s * 2.84,
        0.09,
        n % 2 ? 0.2 : 0.33,
        0.06,
        0,
        0,
        -a,
      )
    }
    cyl(cream, 0, 3.91, s * 2.88, 0.24, 0.04, 'z', 'glow')
    box(paint, s * 2.16, 3.86, 0, 1.62, 0.18, 5.3, 0, 0, -s * 0.723, 'roof')
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 10; k++) {
        const color = new T.Color(paint).multiplyScalar(1.36 - j * 0.12 + 0.12 * Math.sin(25 * k + j))
        box(
          color,
          s * (1.74 + j * 0.3),
          4.37 - j * 0.26,
          (k - 4.5) * 0.54,
          0.47,
          0.115,
          0.53,
          0,
          0,
          -s * 0.6,
          'roof',
        )
      }
    for (const f of both) {
      box(paint, s * 2.17, 3.92, f * 2.742, 1.8, 0.235, 0.14, 0, 0, -s * 0.716, 'wood')
      box(gold, s * 2.22, 4.04, f * 2.83, 1.87, 0.065, 0.086, 0, 0, -s * 0.716)
      box(brass, s * 2.84, 3.44, f * 2.9, 0.63, 0.245, 0.265, 0, 0, s * 0.42)
      ball(gold, s * 3.131, 3.59, f * 2.904, 0.27)
      box(paint, s * 1.97, 0.74, f * 3.236, 0.683, 0.942, 0.067, 0, 0, 0, 'wood')
      box(paint, s * 1.97, 0.275, f * 3.238, 0.482, 0.482, 0.078, 0, 0, 0.785, 'wood')
      box(gold, s * 1.97, 0.68, f * 3.307, 0.349, 0.349, 0.07, 0, 0, 0.785)
      box(black, s * 1.97, 0.68, f * 3.352, 0.172, 0.172, 0.054, 0, 0, 0.785)
    }
    box(beam, s * 2.71, 3.28, 0, 0.19, 0.24, 5.83)
    box(brass, s * 2.79, 3.3, 0, 0.06, 0.09, 5.86)
    // Copper rain pipes, end caps and collars.
    cyl(0x9f552c, s * 2.769, 3.236, 0, 0.157, 5.924, 'z')
    for (const f of both) {
      cyl(brass, s * 2.765, 3.236, f * 2.924, 0.214, 0.113, 'z')
      cyl(0x9f552c, s * 2.451, 1.739, f * 2.325, 0.131, 2.94)
      for (const y of [0.343, 1.42, 2.945]) cyl(brass, s * 2.451, y, f * 2.325, 0.188, 0.099)
      box(brass, s * 2.574, 3.138, f * 2.325, 0.366, 0.127, 0.134, 0, 0, s * 0.42)
    }
    // Wooden balustrades
    for (let j = -4; j <= 4; j++) {
      const x = j * 0.76
      if (j !== 0) box(beam, x, 0.75, s * 3.18, 0.115, 1.1, 0.115)
      if (Math.abs(j) > 1) box(metal, x - 0.32, 0.69, s * 3.18, 0.054, 0.94, 0.054)
      box(beam, s * 3.3, 0.74, x, 0.11, 1.12, 0.11)
    }
    for (const a of both) {
      box(beam, a * 2, 1.28, s * 3.18, 2.53, 0.15, 0.17)
      box(gold, a * 2, 1.36, s * 3.18, 2.54, 0.087, 0.195)
      box(metal, a * 2, 0.62, s * 3.18, 2.49, 0.09, 0.09)
    }
    box(beam, s * 3.3, 1.28, 0, 0.17, 0.16, 6.52)
    box(gold, s * 3.3, 1.38, 0, 0.194, 0.082, 6.49)
    // Exterior air bottles, straps and pipework
    for (let j = 0; j < 2; j++) {
      const z = 1.48 + j * 0.46
      cyl(j ? 0x984432 : edge, s * 2.77, 1.06, z, 0.415, 1.55)
      for (const v of [0.44, 1.58, 1.83]) cyl(brass, s * 2.77, v, z, 0.46, 0.104)
      cyl(metal, s * 2.77, 1.98, z, 0.15, 0.28)
    }
  }
  // Four pieces surround a genuine cutout. Deck planks stop at the opening.
  const fore = hatch.z - hatch.halfZ,
    aft = hatch.z + hatch.halfZ
  for (let n = -5; n <= 5; n++) {
    const x = 0.29 * n,
      c = n % 2 ? 0xb57946 : 0x965334
    const plank = (start, end) =>
      box(c, x, roofY - 0.076, (start + end) / 2, 0.286, 0.152, end - start, 0, 0, 0, 'wood')
    if (Math.abs(n) < 2) {
      plank(-2.64, fore)
      plank(aft, 2.64)
    } else plank(-2.64, 2.64)
  }
  for (const s of both) {
    box(brass, s * 1.6, roofY - 0.06, 0, 0.08, 0.21, 5.36)
    box(trim, 0, roofY - 0.07, s * 2.62, 3.22, 0.22, 0.11)
    box(brass, 0, roofY + 0.01, s * 2.66, 3.29, 0.065, 0.09)
    for (let i = -2; i <= 2; i++) {
      const z = 1.27 * i
      cyl(metal, 1.56 * s, roofY + 0.39, z, 0.089, 0.82)
      cyl(gold, 1.56 * s, roofY + 0.78, z, 0.135, 0.09)
      if (i % 2 === 0) cyl(metal, i * 0.54, roofY + 0.39, s * 2.54, 0.078, 0.82)
    }
    for (const y of [0.36, 0.76]) {
      cyl(y > 0.5 ? brass : metal, 1.56 * s, roofY + y, 0, 0.065, 5.14, 'z')
      cyl(y > 0.5 ? brass : metal, 0, roofY + y, s * 2.54, 0.065, 3.14, 'x')
    }
    box(gold, s * 0.57, roofY + 0.025, hatch.z, 0.052, 0.06, 1.22)
    box(brass, 0, roofY + 0.025, hatch.z + s * hatch.halfZ, 1.19, 0.06, 0.05)
    for (let n = 0; n < 5; n++)
      box(black, s * 0.57, roofY + 0.06, hatch.z + 0.225 * (n - 2), 0.053, 0.015, 0.105)
  }
  for (const [y, d, h, color] of [
    [0.08, 1.49, 0.17, black],
    [0.18, 1.36, 0.07, brass],
    [0.49, 0.76, 0.6, metal],
    [0.74, 0.93, 0.11, brass],
  ])
    cyl(color, 0, roofY + y, crownZ, d, h)
  // Curved copper steam lines, trim, and pressure tanks under the deck.
  for (const s of both) {
    cyl(0x67452b, s * 1.42, -0.68, 0, 1.04, 5.65, 'z')
    for (let j = -2; j <= 2; j++) cyl(brass, s * 1.42, -0.68, 1.21 * j, 1.09, 0.11, 'z')
    for (const f of both) {
      cyl(metal, s * 1.42, -0.68, f * 2.89, 0.96, 0.17, 'z')
      cyl(brass, s * 1.42, -0.68, f * 3, 0.71, 0.13, 'z')
      cyl(black, s * 1.42, -0.68, f * 3.1, 0.46, 0.12, 'z')
      for (let n = 0; n < 8; n++)
        cyl(
          gold,
          s * 1.42 + 0.4 * Math.sin(0.785 * n),
          -0.68 + 0.4 * Math.cos(0.785 * n),
          f * 3,
          0.058,
          0.12,
          'z',
        )
    }
    for (let j = -4; j <= 4; j++) box(brass, s * 2.65, 3.09, j * 0.62, 0.13, 0.36, 0.16, 0, 0, -s * 0.6)
    for (let j = -1; j <= 1; j++)
      box(0xffc775, s * 2.32, 3.63, j * 0.42, 0.05, 0.26, 0.3, 0, 0, 0, 'glow')
    if (size >= 1) {
      cyl(metal, s * 2.19, 4.39, -1.72, 0.45, 2.2)
      for (let j = 0; j < 3; j++) cyl(brass, s * 2.19, 5.42 - 0.23 * j, -1.72, 0.53, 0.1)
    }
    if (size === 2) {
      cyl(0x38465a, s * 2.9, 1.34, 2.64, 0.83, 2.6)
      for (let j = 0; j < 5; j++) cyl(brass, s * 2.9, 0.34 + 0.56 * j, 2.64, 0.89, 0.095)
    }
  }
  // Chimney and flared rain cap
  box(metal, -1.39, 4.51, 0.57, 0.95, 0.18, 0.94)
  box(0xc7502a, -1.39, 5.55, 0.57, 0.66, 2.4, 0.68)
  for (let i = 0; i < 9; i++) box(0x62332b, -1.39, 4.72 + i * 0.245, 0.57, 0.69, 0.046, 0.7)
  box(black, -1.39, 6.75, 0.57, 0.88, 0.18, 0.9)
  cyl(metal, -1.39, 7, 0.57, 0.61, 0.46)
  cyl(brass, -1.39, 7.19, 0.57, 0.81, 0.22)
  finish(g)
}
function side(g, i, mat, wear) {
  const damaged = wear === 2
  const end = i % 2 === 0
  const { box, cyl, finish } = kit(g.userData.distant)
  const width = end ? 4.44 : 4.7,
    face = materials[mat],
    tint = new T.Color(face.color)
  if (wear) tint.multiplyScalar(damaged ? 0.33 : 0.64)
  if (mat < 2) {
    box(trim, 0, 1.81, -0.045, width, 3.25, 0.096)
    for (let j = 0; j < 14; j++) {
      const charred = wear && (j === 3 || j === 8 || (damaged && j % 3 === 0))
      const length = charred && damaged ? width * 0.68 : width
      const x = (width - length) * 0.5 * (j % 2 ? 1 : -1)
      box(
        tint.clone().multiplyScalar(charred ? 0.23 : 0.66 + (j % 3) * 0.07),
        x,
        0.3 + j * 0.232,
        0.038,
        length,
        0.224,
        0.14,
        0,
        0,
        charred ? 0.012 : 0,
        'wood',
      )
    }
  } else {
    box(black, 0, 1.8, 0, width, 3.21, 0.16)
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 4; k++) {
        const x = ((j - 2) * width) / 5,
          y = 0.64 + 0.79 * k
        const bent = wear && (j + k) % 4 === 0
        if (!bent || !damaged)
          box(
            tint,
            x,
            y,
            0.05,
            width / 5 - 0.026,
            0.765,
            0.17,
            bent ? 0.18 : 0,
            bent ? -0.095 : 0,
            0,
            'alloy',
          )
        else continue
        for (const f of both) cyl(edge, x + 0.31 * f, y + 0.27, 0.15, 0.065, 0.07, 'z')
      }
  }
  if (end) {
    box(trim, 0, 1.47, 0.155, 1.31, 2.6, 0.19)
    for (let j = -2; j <= 2; j++) box(0x8d4d2a, 0.213 * j, 1.42, 0.267, 0.205, 2.35, 0.09)
    for (const h of [0.54, 1.34, 2.43]) box(beam, 0, h, 0.33, 1.04, 0.125, 0.083)
    cyl(gold, 0.35, 1.19, 0.41, 0.146, 0.13, 'z')
    box(0xffac47, 0, 1.96, 0.321, 0.68, 0.62, 0.076, 0, 0, 0, 'glow')
    box(trim, 0, 1.96, 0.367, 0.052, 0.68, 0.07)
  }
  for (const s of both) {
    const x = s * (end ? 1.45 : 1.15),
      w = end ? 0.89 : 1.35
    box(trim, x, 2, 0.17, w + 0.22, 1.6, 0.21)
    const shattered = damaged || (wear && s === 1)
    box(
      shattered ? 0x241f20 : 0xffcb71,
      x,
      2,
      0.285,
      w,
      1.35,
      0.06,
      0,
      0,
      0,
      shattered ? 'base' : 'glass',
    )
    if (shattered)
      for (let k = 0; k < 6; k++)
        box(
          0x78888a,
          x + Math.sin(k * 34) * 0.35,
          1.4 + 0.12 * Math.cos(k * 19),
          0.32,
          0.1,
          0.35,
          0.02,
          0,
          0,
          k * 1.7,
          'alloy',
        )
    for (const h of [1.32, 2.06, 2.67]) box(beam, x, h, 0.34, w + 0.08, 0.07, 0.07)
    box(beam, x, 2, 0.34, 0.077, 1.39, 0.07)
    box(cream, x, 1.26, 0.29, w + 0.27, 0.09, 0.34)
    box(beam, x, 2.83, 0.32, w + 0.31, 0.12, 0.38)
    box(brass, x, 2.89, 0.475, w + 0.32, 0.036, 0.086)
    if (!shattered)
      for (const f of both) {
        const px = x + f * (w * 0.5 + 0.183)
        box(trim, px, 2, 0.268, 0.228, 1.411, 0.107)
        for (let n = 0; n < 9; n++)
          box(0x965534, px, 1.413 + 0.144 * n, 0.335, 0.187, 0.128, 0.072, -0.34, 0, 0, 'wood')
        for (const y of [1.426, 2.565]) box(black, px, y, 0.375, 0.241, 0.05, 0.031)
        box(beam, x + f * w * 0.365, 2.032, 0.327, 0.03, 1.302, 0.061)
      }
  }
  if (damaged)
    for (let k = 0; k < 7; k++)
      box(black, Math.cos(k), 0.7 + k * 0.32, 0.42, 0.092, 0.63, 0.035, 0, 0, Math.sin(k))
  finish(g)
}
function dress(g, i, enemy) {
  const { box, cyl, ball, finish } = kit(g.userData.distant)
  for (const s of both) {
    if (i === 0)
      for (const f of both) {
        const x = s * 1.5,
          z = f * 2.94
        box(0xab4629, x, 1.21, z, 1.16, 0.33, 0.4)
        box(0xd47743, x, 1.37, z, 1.26, 0.09, 0.48)
        for (let j = 0; j < 13; j++) {
          const dx = x + Math.cos(j * 5) * 0.52,
            dz = z + Math.sin(j * 2) * 0.16
          ball(0x609633, dx, 1.46 + 0.08 * Math.sin(j), dz, 0.31, 0.22, 0.3)
          ball([0xff5145, 0xffdf31, 0xffeac0][j % 3], dx, 1.58 + 0.11 * Math.sin(j), dz, 0.165)
        }
      }
    if (i === 1)
      for (const f of both) {
        const x = s * 3.28,
          z = f * 3.18
        box(black, x, 1.52, z, 0.29, 0.38, 0.29)
        box(0xffbd41, x, 1.55, z, 0.31, 0.29, 0.31, 0, 0, 0, 'glow')
        box(brass, x, 1.78, z, 0.39, 0.11, 0.39)
        cyl(brass, x, 1.88, z, 0.12, 0.15)
      }
    if (i === 3) {
      box(beam, 2.78, 1.04, s * 2.66, 0.79, 1.62, 0.74)
      for (let j = 0; j < 6; j++) box(0xa75c2a, 2.78, 0.37 + 0.27 * j, s * 2.66, 0.85, 0.2, 0.81)
      for (const f of both) box(metal, 2.78 + 0.27 * f, 1.09, s * 2.66, 0.09, 1.71, 0.84)
    }
  }
  if (i === 2) {
    cyl(brass, 1.43, 5.97, 1.68, 0.096, 3.62)
    ball(gold, 1.43, 7.86, 1.68, 0.21)
    pennant(g, enemy ? 0xdc2046 : 0xff8a11, 1.43, 7.16, 1.68, 2.71)
  }
  finish(g)
}
// Gear is attached to the sprung body and follows the house through every fold.
function fitting(g, id) {
  const { box, ball, cyl, finish } = kit(g.userData.distant)
  if (id === 'frame')
    for (const s of both) {
      box(brass, 0, -0.361, s * 3.358, 6.99, 0.139, 0.15)
      box(brass, s * 3.46, -0.36, 0, 0.154, 0.14, 6.62)
      for (const m of both) {
        const x = 2.83 * m
        box(metal, x, -0.036, s * 3.372, 0.41, 0.73, 0.186)
        box(brass, x, 0.48, s * 3.375, 0.153, 1.79, 0.175, 0, 0, -m * 0.48)
        box(brass, x - 0.707 * m, 0.47, s * 3.375, 0.153, 1.79, 0.175, 0, 0, m * 0.48)
        for (const h of [-0.22, 0.09])
          for (const k of both) cyl(gold, x + k * 0.122, h, s * 3.477, 0.082, 0.05, 'z')
        box(brass, s * 3.482, 0.42, m * 2.64, 0.155, 1.91, 0.156, 0.46 * m)
        box(brass, s * 3.482, 0.42, m * 1.88, 0.155, 1.91, 0.156, -0.46 * m)
      }
    }
  if (id === 'winch') {
    cyl(black, 0, -0.556, 3.276, 0.57, 1.456, 'x')
    for (let j = -6; j <= 6; j++) cyl(0xb78144, j * 0.083, -0.56, 3.276, 0.61, 0.064, 'x')
    for (const s of both) {
      box(metal, 0.694 * s, -0.316, 3.235, 0.157, 0.84, 0.424)
      cyl(brass, 0.615 * s, -0.555, 3.277, 0.718, 0.131, 'x')
      cyl(edge, 0.819 * s, -0.555, 3.277, 0.325, 0.237, 'x')
    }
    box(black, 0, -0.712, 3.597, 0.107, 0.38, 0.092)
    box(brass, 0.075, -0.899, 3.597, 0.254, 0.104, 0.111)
    box(brass, 0.217, -0.819, 3.597, 0.097, 0.233, 0.109, 0, 0, -0.37)
  }
  if (id === 'garden')
    for (const s of both)
      for (const f of both) {
        const x = s * 2.302,
          z = f * 2.903
        cyl(brass, x, 2.295, z, 0.494, 0.252)
        cyl(beam, x, 2.154, z, 0.326, 0.104)
        cyl(gold, x, 2.427, z, 0.564, 0.055)
        for (const k of both) box(black, x + k * 0.137, 2.861, z, 0.027, 0.919, 0.027, 0, 0, k * 0.26)
        for (let j = 0; j < 14; j++) {
          const a = j * 2.4,
            u = x + 0.255 * Math.sin(a),
            v = z + 0.26 * Math.cos(a)
          const h = 2.53 + 0.091 * Math.cos(j * 2)
          ball(j % 2 ? 0x4e8237 : 0x83a839, u, h, v, 0.265, 0.225, 0.263)
          if (j % 3 === 0) {
            for (let n = 0; n < 6; n++) {
              ball(
                n % 2 ? 0x416836 : 0x678e36,
                u + 0.109 * Math.sin(a + n * 0.2),
                h - 0.115 * n,
                v + 0.113 * Math.cos(a + n * 0.2),
                0.124,
                0.181,
                0.126,
              )
            }
          }
          const blossom = j % 2 ? 0xfe608d : 0xffc059
          for (let n = 0; n < 4; n++)
            ball(
              blossom,
              u + 0.059 * Math.sin(n * 1.57),
              h + 0.086 + 0.06 * Math.cos(n * 1.57),
              v + 0.071 * f,
              0.105,
            )
          ball(cream, u, h + 0.086, v + 0.102 * f, 0.069)
        }
      }
  finish(g)
}
function lid(g) {
  const { box, cyl, finish } = kit(g.userData.distant)
  box(metal, -0.56, 0, 0, 1.115, 0.094, 1.14)
  for (const s of both) {
    box(brass, -0.56, 0.052, s * 0.46, 1.1, 0.04, 0.067)
    cyl(gold, 0, 0, s * 0.397, 0.13, 0.22, 'z')
    box(edge, -0.56, -0.056, s * 0.42, 1.09, 0.031, 0.075)
    box(gold, -0.87, 0.09, s * 0.13, 0.07, 0.16, 0.06)
  }
  cyl(brass, -0.87, 0.16, 0, 0.07, 0.34, 'z')
  for (let j = -2; j <= 2; j++) box(black, -0.46 + j * 0.12, 0.05, 0, 0.048, 0.024, 0.53)
  finish(g)
}
function weapon(g, kind) {
  const { box, cyl, finish } = kit(g.userData.distant)
  cyl(black, 0, -0.36, 0, 1.27, 0.25)
  cyl(brass, 0, -0.21, 0, 1.13, 0.096)
  box(metal, 0, 0.08, 0.07, 1.13, 0.82, 1.37)
  box(edge, 0, 0.49, 0, 0.97, 0.062, 1.26)
  for (const s of both) cyl(brass, s * 0.55, 0.08, 0, 0.53, 0.21, 'x')
  for (const s of both) {
    cyl(black, s * 0.681, 0.08, 0, 0.381, 0.08, 'x')
    cyl(brass, s * 0.731, 0.08, 0, 0.168, 0.056, 'x')
    for (let j = -2; j <= 2; j++) box(edge, 0.566 * s, 0.169, j * 0.173, 0.051, 0.362, 0.069, -0.299)
    box(brass, s * 0.47, 0.557, 0.016, 0.047, 0.083, 1.182)
    for (let j = -2; j <= 2; j++) cyl(silver, s * 0.349, 0.539, j * 0.216, 0.055, 0.072)
  }
  if (kind === 1) {
    const rotor = group(g, 0, 0.1, -0.57),
      k = kit(g.userData.distant)
    rotor.name = 'rotor'
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        x = 0.186 * Math.cos(a),
        y = 0.186 * Math.sin(a)
      k.cyl(edge, x, y, -0.805, 0.119, 1.62, 'z')
      k.cyl(black, x, y, -1.64, 0.128, 0.09, 'z')
      k.cyl(silver, x, y, -1.535, 0.137, 0.065, 'z')
    }
    for (const z of [-0.3, -0.79, -1.39]) k.cyl(z === -0.79 ? brass : metal, 0, 0, z, 0.572, 0.14, 'z')
    k.finish(rotor)
    box(black, -0.74, 0.1, 0.06, 0.37, 0.68, 0.94)
    for (let n = 0; n < 8; n++) cyl(gold, -0.77, 0.49, 0.4 - n * 0.097, 0.08, 0.26, 'x')
    for (const s of both) cyl(beam, s * 0.29, 0.11, 0.77, 0.094, 0.37)
  } else if (kind === 2) {
    box(black, 0, 0.12, -0.09, 1.46, 0.93, 1.85)
    for (let x = -1; x <= 1; x++)
      for (const y of both) {
        cyl(edge, x * 0.45, 0.13 + y * 0.21, -1.03, 0.415, 0.15, 'z')
        cyl(0x962e1d, x * 0.45, 0.13 + y * 0.21, -1.14, 0.29, 0.16, 'z')
      }
  } else {
    const d = kind === 1 ? 0.38 : 0.56
    for (const a of kind === 3 ? both : [0]) {
      const x = a * 0.26,
        diam = kind === 3 ? 0.32 : d
      cyl(metal, x, 0.1, -1.63, diam, 2.91, 'z')
      for (let k = 0; k < 7; k++)
        cyl(k % 2 ? black : brass, x, 0.1, -1.19 - k * 0.085, diam * 1.08, 0.037, 'z')
      for (const z of [-0.74, -1.1, -2.7, -3])
        cyl(z === -1.1 ? brass : edge, x, 0.1, z, diam * 1.22, 0.18, 'z')
      cyl(black, x, 0.1, -3.12, diam * 0.72, 0.11, 'z')
    }
  }
  finish(g)
}

function limb(g, lower) {
  const { box, cyl, finish } = kit(g.userData.distant)
  // The long axis spans one unit and stretches between its two bearings.
  box(black, 0, 0, 0, 0.57, 0.94, 0.69)
  box(metal, 0, -0.02, 0, 0.74, 0.7, 0.81)
  for (const s of both) {
    box(lower ? 0x1189a7 : 0xd87522, 0, -0.06, s * 0.41, 0.56, 0.52, 0.08)
    box(edge, s * 0.36, 0, 0, 0.17, 0.84, 0.63)
    cyl(silver, 0, 0.1, s * 0.59, 0.14, 0.73)
    cyl(brass, 0, -0.17, s * 0.59, 0.23, 0.31)
    cyl(black, 0, -0.014, s * 0.59, 0.25, 0.055)
    for (const t of both) box(brass, 0, t * 0.31, 0, 0.87, 0.043, 0.92)
  }
  if (lower)
    for (let j = 0; j < 3; j++) box(gold, 0, -0.17 + j * 0.108, 0.47, 0.56, 0.037, 0.04, 0, 0, -0.09)
  finish(g)
}
function joint(g) {
  const { cyl, finish } = kit(g.userData.distant)
  cyl(black, 0, 0, 0, 1.25, 1.25, 'z')
  for (const s of both) {
    cyl(edge, 0, 0, s * 0.63, 1.14, 0.13, 'z')
    cyl(0xab6e35, 0, 0, s * 0.719, 0.83, 0.12, 'z')
    cyl(metal, 0, 0, s * 0.804, 0.62, 0.13, 'z')
    cyl(gold, 0, 0, s * 0.88, 0.38, 0.09, 'z')
    cyl(0x86faff, 0, 0, s * 0.95, 0.22, 0.065, 'z', 'glow')
    for (let j = 0; j < 8; j++)
      cyl(silver, 0.49 * Math.cos(j * 0.785), 0.49 * Math.sin(j * 0.785), s * 0.741, 0.087, 0.109, 'z')
  }
  finish(g)
}
function pad(g) {
  const { box, cyl, finish } = kit(g.userData.distant)
  box(black, 0, 0.19, 0, 1.46, 0.38, 1.87, 0, 0, 0, 'rubber')
  box(metal, 0, 0.45, 0, 1.32, 0.26, 1.62)
  cyl(edge, 0, 0.68, 0, 1.19, 0.38)
  cyl(brass, 0, 0.78, 0, 1.22, 0.1)
  for (let j = -2; j <= 2; j++) box(edge, 0, 0.2, j * 0.39, 1.56, 0.25, 0.21)
  finish(g)
}
// A plated sleeve and sliding chrome rod meet between the shoulder
// and the lower link. Keep the barrel length fixed until fully compressed.
function actuator(g, rod) {
  const { cyl, finish } = kit()
  if (rod) {
    cyl(silver, 0, 0, 0, 0.126, 1)
    cyl(metal, 0, 0.46, 0, 0.21, 0.08)
  } else {
    cyl(black, 0, 0, 0, 0.248, 1)
    cyl(brass, 0, -0.045, 0, 0.263, 0.65)
    for (const y of [-0.4, 0.34, 0.44]) cyl(edge, 0, y, 0, 0.284, 0.064)
  }
  finish(g)
}
const up = V(0, 1, 0)
function link(node, start, end) {
  node.position.copy(start).lerp(end, 0.5)
  node.scale.y = start.distanceTo(end)
  node.quaternion.setFromUnitVectors(up, end.clone().sub(start).normalize())
}
export class Rig {
  constructor(scene, enemy, size = 0, distant = false, model) {
    this.distant = distant
    this.part = (key, build) => model?.(key) ?? prefab((distant ? 'distant:' : '') + key, build)
    this.breech = model?.('breech')
    this.root = group(scene)
    this.body = group(this.root)
    this.enemy = enemy
    this.size = size
    this.body.scale.set(classes[size].scale, 1, classes[size].scale)
    this.lid = this.part('roof-lid', lid)
    this.lid.position.set(hatch.halfX, roofY + 0.064, hatch.z)
    this.body.add(this.lid)
    this.repaint(0)
    this.phase = 0
    this.legs = []
    this.faces = []
    this.turrets = []
    this.trim = []
    this.gear = new Map()
    for (let j = 0; j < 4; j++) {
      this.trim.push(this.part('decor' + j + enemy, (g) => dress(g, j, enemy)))
      this.body.add(this.trim[j])
    }
    for (const s of both)
      for (const f of both) {
        const k = {
          s,
          f,
          hip: this.part('joint', joint),
          knee: this.part('joint', joint),
          a: this.part('upper', (g) => limb(g, false)),
          b: this.part('lower', (g) => limb(g, true)),
          pad: this.part('pad', pad),
        }
        if (!distant) {
          k.sleeve = this.part('sleeve', (g) => actuator(g, false))
          k.rod = this.part('rod', (g) => actuator(g, true))
          this.root.add(k.sleeve, k.rod)
        }
        this.legs.push(k)
        this.root.add(k.hip, k.knee, k.a, k.b, k.pad)
      }
  }
  repaint(id) {
    const color = paints[id]?.color ?? (this.enemy ? 0x744534 : classes[this.size].roof)
    if (color === this.color) return
    this.color = color
    this.house?.removeFromParent()
    this.house = this.part('house-' + this.size + '-' + color, (g) => timber(g, color, this.size))
    this.body.add(this.house)
  }
  update(p, t, dt, stomp) {
    this.repaint(p.paint)
    this.root.visible = !!p.hp
    if (!p.hp) return
    const lift = ease(0, 1, p.lift),
      speed = Math.hypot(p.vel, p.sideSpeed || 0),
      pace = Math.min(1, speed * 0.3 + Math.abs(p.turn))
    const cadence = speed * 0.18 + Math.abs(p.turn) * 0.92
    const nextStrike = Math.min(0.66, 0.71 / Math.max(0.01, cadence))
    this.phase += dt * cadence
    const lean = 1 - Math.exp(-dt * 6)
    // Estimate the support plane from independent fore/aft and lateral spans.
    const slope = (dx, dz) => {
      const a = offset(p, dx, dz),
        b = offset(p, -dx, -dz)
      return Math.atan2(height(a.x, a.z) - height(b.x, b.z), 2 * Math.hypot(dx, dz))
    }
    this.bank = mix(this.bank ?? 0, slope(3 * scale(p), 0) * 0.37 * lift, lean)
    this.rake = mix(this.rake ?? 0, slope(0, -3 * scale(p)) * 0.37 * lift, lean)
    this.inertia = mix(this.inertia ?? p.vel, p.vel, lean)
    const bob = Math.sin(this.phase * 4 * Math.PI) * 0.083 * pace + 0.026 * Math.sin(t * 2) * lift
    this.body.position.set(p.x, deck(p) + bob, p.z)
    this.body.rotation.set(
      this.rake + (this.inertia - p.vel) * 0.007 + 0.017 * pace * Math.sin(this.phase * 2 * Math.PI),
      -p.yaw,
      this.bank - p.turn * 0.033,
      'YXZ',
    )
    // Keep the deck and its occupants in the same reference frame.
    if (this.occupied || ring(p) || p.hatch > 0 || p.roofCrew?.length) {
      this.body.position.y = deck(p)
      this.body.rotation.set(0, -p.yaw, 0, 'YXZ')
    }
    this.lid.rotation.z = -(p.hatch || 0) * Math.PI * 0.52
    for (const key of ['frame', 'winch', 'garden']) {
      const installed = !!p.fittings?.includes(key)
      if (installed && !this.gear.has(key)) {
        const node = this.part('fitting:' + key, (g) => fitting(g, key))
        this.gear.set(key, node)
        this.body.add(node)
      }
      if (this.gear.has(key)) this.gear.get(key).visible = installed
    }
    this.body.updateMatrixWorld()
    for (let j = 0; j < 4; j++) {
      const wear = p.wear[j] >= 100 ? 2 : p.wear[j] >= 50 ? 1 : 0
      const key = 'panel' + [j, p.armor[j], wear].join('-')
      if (this.faces[j]?.name !== key) {
        if (this.faces[j]) this.body.remove(this.faces[j])
        const face = this.part(key, (g) => side(g, j, p.armor[j], wear))
        face.name = key
        face.rotation.y = Math.PI - (j * Math.PI) / 2
        face.position.set(
          Math.sin(face.rotation.y) * (j % 2 ? 2.2 : 2.31),
          0,
          Math.cos(face.rotation.y) * 2.31,
        )
        this.body.add(face)
        this.faces[j] = face
      }
      this.trim[j].visible = p.decor[j]
    }
    for (let i = 0; i < 3; i++) {
      const id = p.weapons[i],
        key = 'gun' + id
      if (this.turrets[i]?.name !== key) {
        this.turrets[i]?.removeFromParent()
        const gun = this.part(key, (g) => weapon(g, id))
        gun.name = key
        if (i === 2 && this.breech) gun.add(this.breech)
        const [x, z, y] = slots[i]
        gun.position.set(x, y + 0.15, z)
        gun.userData.rotor = gun.getObjectByName('rotor')
        this.turrets[i] = gun
        if (i === 0 && ring(p)) this.root.add(gun)
        else this.body.add(gun)
      }
      const rotor = this.turrets[i].userData.rotor
      if (rotor) {
        rotor.userData.rpm = mix(
          rotor.userData.rpm || 0,
          p.delays[i] > 0 ? 32 : 0,
          1 - Math.exp(-dt * 11),
        )
        rotor.rotation.z += dt * rotor.userData.rpm
      }
      // Recoil travels along the local bore and settles before the next shot.
      const elapsed = guns[id].cycle - p.delays[i] / (p.bot ? 2.3 : 1)
      const recoil =
        Math.max(0, 1 - elapsed / Math.min(0.32, guns[id].cycle)) ** 2 * (id === 1 ? 0.08 : 0.29)
      const [tx, tz, ty] = slots[i]
      this.turrets[i].position.set(tx, ty + 0.15, tz)
      // Counter body roll and the unequal horizontal and vertical scale.
      // The optical axis stays parallel to the projectile as the deck moves.
      const bearing = p.bearings[i]
      const yaw = bearing?.[0] ?? p.yaw + (i === 1 ? 0.56 : i === 2 ? -0.56 : 0)
      const pitch = bearing?.[1] ?? 0
      const aim = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
        .applyQuaternion(this.body.quaternion.clone().invert())
        .divide(this.body.scale)
      this.turrets[i].rotation.set(
        Math.atan2(aim.y, Math.hypot(aim.x, aim.z)),
        Math.atan2(-aim.x, -aim.z),
        0,
        'YXZ',
      )
      if (i === 0 && ring(p)) {
        const gun = this.turrets[i]
        // Mount the rotary in metres. Its tip and the simulation now coincide
        // regardless of the surrounding house's nonuniform X/Z scale.
        const m = muzzle(p, 0)
        gun.rotation.set(pitch, -yaw, 0, 'YXZ')
        gun.position.set(m.x, m.y, m.z)
        gun.translateY(-0.1)
      }
      this.turrets[i].translateZ(recoil)
    }
    this.body.updateWorldMatrix(true, false)
    for (const leg of this.legs) {
      const { s, f, hip, knee, pad } = leg
      const target = offset(p, scale(p) * s * (2.73 + 1.65 * lift), scale(p) * f * (2.23 + 0.84 * lift))
      const phase = (this.phase + (s * f > 0 ? 0.5 : 0)) % 1
      const error = leg.anchor ? Math.hypot(leg.anchor.x - target.x, leg.anchor.z - target.z) : Infinity
      if (error > 10 || lift < 1) {
        leg.anchor = V(target.x, height(target.x, target.z), target.z)
        leg.start = null
        leg.rest = null
        leg.yaw = p.yaw
      }
      const foot = leg.anchor.clone()
      const standing = pace < 0.055 && lift === 1
      // When braking, finish the step from its actual mid-air position.
      // Do not snap the ankle to the old prediction or slide a planted foot.
      if (standing && leg.start) {
        const from = pad.position.clone()
        const goal = from.clone()
        goal.y = height(goal.x, goal.z)
        leg.rest = { from, goal, t: 0 }
        leg.start = null
      }
      if (leg.rest) {
        const r = leg.rest
        r.t = Math.min(1, r.t + dt * 5.8)
        foot.lerpVectors(r.from, r.goal, ease(0, 1, r.t))
        if (r.t === 1) {
          leg.anchor.copy(foot)
          leg.rest = null
          if (stomp && r.from.y - r.goal.y > 0.08) stomp(foot)
        }
      } else if (!standing && phase < 0.49 && lift === 1) {
        if (!leg.start) {
          leg.start = foot.clone()
          const future = offset(
            { x: p.x, z: p.z, yaw: p.yaw + p.turn * nextStrike },
            scale(p) * s * 4.38 + (p.sideSpeed || 0) * nextStrike,
            scale(p) * f * 3.07 - p.vel * nextStrike,
          )
          leg.goal = V(future.x, height(future.x, future.z), future.z)
          leg.startYaw = leg.yaw
          leg.goalYaw = p.yaw + p.turn * nextStrike
          leg.startPhase = phase
        }
        const t = clamp((phase - leg.startPhase) / Math.max(0.08, 0.49 - leg.startPhase))
        const smooth = ease(0, 1, t)
        foot.lerpVectors(leg.start, leg.goal, smooth)
        leg.yaw = leg.startYaw + wrap(leg.goalYaw - leg.startYaw) * smooth
        const arc = Math.sin(t * Math.PI)
        foot.y = Math.max(height(foot.x, foot.z), foot.y) + arc * (0.52 + 0.4 * pace)
      } else if (leg.start) {
        leg.anchor.copy(leg.goal)
        foot.copy(leg.goal)
        leg.yaw = leg.goalYaw
        leg.start = null
        if (stomp) stomp(foot)
      }
      pad.position.copy(foot)
      // Pitch each foot to the terrain and keep its ankle above the tilted pad.
      const slope = V(
        height(foot.x - 0.64, foot.z) - height(foot.x + 0.64, foot.z),
        1.28,
        height(foot.x, foot.z - 0.64) - height(foot.x, foot.z + 0.64),
      ).normalize()
      pad.quaternion.setFromUnitVectors(up, slope)
      pad.rotateY(-leg.yaw)
      hip.position.set(s * 2.95, -0.4, f * 2.31).applyMatrix4(this.body.matrixWorld)
      const ankle = foot.clone().addScaledVector(slope, 0.79)
      const mid = ankle.clone().lerp(hip.position, 0.5)
      // Solve the outer knee on the plane through the socket and planted ankle.
      const axis = ankle.clone().sub(hip.position),
        d = axis.length()
      axis.normalize()
      const normal = V(s, 0, f * 0.28).applyAxisAngle(up, -p.yaw)
      normal.addScaledVector(axis, -normal.dot(axis)).normalize()
      const extension = mix(0.73, 2.39 + (scale(p) - 1) * 0.96, lift)
      knee.position
        .copy(mid)
        .addScaledVector(normal, Math.sqrt(Math.max(0.18, extension * extension - d * d * 0.25)))
      hip.rotation.y = knee.rotation.y = -p.yaw + s * 0.32
      link(leg.a, hip.position, knee.position)
      link(leg.b, knee.position, ankle)
      if (leg.sleeve) {
        const a = hip.position.clone().lerp(knee.position, 0.24)
        const b = ankle.clone().lerp(knee.position, 0.42)
        const join = a.clone().lerp(b, Math.min(0.76, 1.18 / Math.max(0.01, a.distanceTo(b))))
        link(leg.sleeve, a, join)
        link(leg.rod, join, b)
      }
    }
  }
}
