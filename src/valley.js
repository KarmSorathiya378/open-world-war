import * as T from 'three'
import { height, noise, ease, rng, clamp } from './land.js'
import { roadX, localFloor, village, bend, waterLevel } from './bend.js'
import { maps } from './environment.js'
import { artObject, loadWorkshop, windClock } from './valley-assets.js'
import { river } from './river.js'

const groundAt = (x, z) => localFloor(x, z, noise, ease)
const nearPath = (x, z) => Math.abs(x - roadX(z))
const openPlot = (x, z, margin) =>
  village.every(([, a, b, , s]) => Math.hypot(a - x, b - z) > 3.87 * s + margin)
const bank = (x, z) => Math.abs(z - bend(x))

function sky(scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(396, 42, 25),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { clock: windClock },
      vertexShader: `
   varying vec3 v;
   void main(){
     v=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
      fragmentShader: `
   varying vec3 v;
   uniform float clock;
   float hash(vec2 p){return fract(73.177*fract(dot(p,vec2(.067112,.00583715))));}
   float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
     vec3 ray=normalize(v);
     float h=max(0.,ray.y);
     vec3 day=mix(vec3(1.09,.87,.59),vec3(.052,.346,.64),smoothstep(-.036,.213,h));
     vec2 st=ray.xz*1.5/(.067+h)+vec2(clock*.003,0.);
     float plumes=noise(st*.72)*.57+noise(st*2.16)*.26+.12*noise(st*5.42)+.061*noise(st*14.);
     float mask=smoothstep(.547,.661,plumes)*smoothstep(.045,.19,h);
     vec3 cloud=mix(vec3(.682,.648,.731),vec3(1.76,1.452,1.143),smoothstep(.43,.65,plumes+.127*noise(st*3.+.5)));
     vec3 col=mix(day,cloud,mask);
     float sun=max(0.,dot(ray,normalize(vec3(-.62,.56,.48))));
     col+=vec3(1.36,.94,.44)*(pow(sun,17.)*.48+pow(sun,360.)*1.6+smoothstep(.99945,.9997,sun)*5.);
     gl_FragColor=vec4(col,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`,
    }),
  )
  sky.renderOrder = -10
  scene.add(sky)
  // Two staggered, ridged horizons, with cool reflected sky in the rock faces.
  for (let j = 0; j < 2; j++) {
    const vertices = [],
      colors = [],
      index = []
    const radial = 608
    for (let i = 0; i <= radial; i++) {
      const a = (i * Math.PI * 2) / radial
      const x = Math.cos(a),
        z = Math.sin(a)
      const slope = 2 * noise(11 * x + j * 9, 10 * z + 5.3) - 1
      const ridge = 1 - Math.sqrt(slope * slope + 0.018) + noise(39 * x, 31 * z) * 0.12
      const peak = 25 + ridge * 16 + noise(x * 5, z * 5) * 8 - 11 * j
      for (let k = 0; k < 5; k++) {
        const t = k / 4
        const r = 94 - 21 * j + t * 34 - 9 * noise(k * 5 + x * 12, z * 12)
        const y = t * peak - 3 + 1.83 * noise(x * 31, z * 31 + k)
        vertices.push(x * r, y, z * r)
        const c = new T.Color(j ? 0x6a8996 : 0x91abc4)
        c.lerp(new T.Color(0xffedcf), ease(33, 44, y + 4 * noise(z * 21, x * 17)))
        c.multiplyScalar(0.76 + 0.34 * noise(x * 19, z * 22 + k))
        c.lerp(new T.Color(0xbdd3d8), 0.12 + 0.46 * (1 - t))
        colors.push(c.r, c.g, c.b)
        if (k > 0 && i > 0) {
          const n = i * 5 + k
          index.push(n - 6, n - 5, n, n - 6, n, n - 1)
        }
      }
    }
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    shape.setIndex(index)
    scene.add(
      new T.Mesh(
        shape,
        new T.MeshBasicMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
      ),
    )
  }
}

function turf(scene, trees) {
  const ground = new T.PlaneGeometry(202, 202, 240, 240)
  ground.rotateX(-Math.PI * 0.5)
  const pos = ground.attributes.position
  const tint = [],
    weights = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    const y = groundAt(x, z)
    pos.setY(i, y)
    const variation = noise(x * 0.29 + 12, z * 0.28)
    const dirt = 1 - ease(2.3, 4.5, nearPath(x, z) + 1.8 * variation)
    const meadow = new T.Color(0x607737).lerp(new T.Color(0xcace51), noise(x * 0.097, z * 0.136) * 0.77)
    meadow.lerp(new T.Color(0x346440), variation * 0.394)
    const track = new T.Color(0xb07d4d).lerp(new T.Color(0xdbaf74), noise(x * 0.52, z * 0.52))
    meadow.lerp(track, dirt)
    const wet = 1 - ease(4.32, 6.04, y)
    meadow.lerp(new T.Color(0x7b7763), wet)
    if (y > 9) meadow.lerp(new T.Color(0x526059), ease(9, 22, y))
    tint.push(meadow.r, meadow.g, meadow.b)
    weights.push(dirt, wet)
  }
  // Bake soft local occlusion into the terrain, including under canopies.
  function shade(x, z, r, depth) {
    const step = 202 / 240
    for (
      let j = Math.max(0, Math.floor((z + 101 - r) / step));
      j <= Math.min(240, (z + 101 + r) / step);
      j++
    )
      for (
        let k = Math.max(0, Math.floor((x + 101 - r) / step));
        k <= Math.min(240, (x + 101 + r) / step);
        k++
      ) {
        const i = j * 241 + k
        const d = Math.hypot(pos.getX(i) - x, pos.getZ(i) - z)
        const ao = depth * (1 - ease(0.05, r, d))
        tint[3 * i] *= 1 - ao
        tint[3 * i + 1] *= 1 - ao * 0.9
        tint[3 * i + 2] *= 1 - ao * 0.61
      }
  }
  for (const [x, z, size] of trees) shade(x, z, size * 0.345, 0.56)
  for (const [, x, z, , s] of village) shade(x, z, 6 * s, 0.72)
  ground.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  ground.setAttribute('blend', new T.Float32BufferAttribute(weights, 2))
  ground.computeVertexNormals()
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
  const foot = [0, 1, 2, 3].map(() => new T.Vector2())
  const lodge = new T.Vector2()
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      dirt: { value: maps.dirt },
      tuft: { value: maps.stone },
      grain: { value: maps.grassNormal },
      lodge: { value: lodge },
      pads: { value: foot },
    })
    s.vertexShader =
      'attribute vec2 blend; varying vec2 st; varying vec2 types;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     st=position.xz;types=blend;
   `,
      )
    s.fragmentShader =
      'varying vec2 st; varying vec2 types; uniform vec2 lodge;uniform vec2 pads[4];uniform sampler2D dirt,tuft,grain;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
     float path=texture2D(dirt,st*.179).g;
     float rockMask=texture2D(tuft,st*.097).g;
     float grass=texture2D(grain,st*.302).g;
     float relief=mix(.72+.8*rockMask+.43*grass,.67+2.43*path,types.x);
     diffuseColor.rgb*=relief;
     float ao=.44*(1.-smoothstep(1.,6.,distance(lodge,st)));
     for(int i=0;i<4;i++)ao+=.66*(1.-smoothstep(.51,1.66,distance(pads[i],st)));
     diffuseColor.rgb*=1.-vec3(.98,.89,.63)*min(.82,ao);
   `,
      )
  }
  const mesh = new T.Mesh(ground, material)
  mesh.receiveShadow = true
  scene.add(mesh)
  return (rig, p) => {
    lodge.set(p.x, p.z)
    rig.legs.forEach(({ pad }, i) => foot[i].set(pad.position.x, pad.position.z))
  }
}

function plant(scene) {
  const rnd = rng(710)
  const rand = (lo, hi) => lo + (hi - lo) * rnd()
  const pick = (a) => a[Math.floor(a.length * rnd())]
  const trees = []
  const beds = new Map()
  const matrix = new T.Object3D()
  function place(name, x, z, size, angle = rnd() * 6.28, y = groundAt(x, z), aspect = 1) {
    matrix.position.set(x, y, z)
    matrix.rotation.set(0, angle, 0)
    matrix.scale.set(size, size * aspect, size)
    matrix.updateMatrix()
    const group = name + ' ' + Math.floor((x + 9) / 32) + ' ' + Math.floor((z + 9) / 32)
    if (!beds.has(group)) beds.set(group, [])
    beds.get(group).push([matrix.matrix.clone(), rand(0.78, 1.15)])
  }
  for (const [name, x, z, a, size] of village) place(name, x, z, size, a)
  place('Crossing', 0, -18, 1, 0, 6.21)
  const conifers = ['Hemlock', 'BentPine', 'SilverFir']
  function tree(name, x, z, size) {
    place(name, x, z, size, rnd() * 6.28, groundAt(x, z) - 0.04, rand(0.85, 1.17))
    trees.push([x, z, size])
  }
  for (const row of [
    ['Hemlock', -10, -5, 13],
    ['SilverFir', -13, -9, 11],
    ['Maple', -12, -14, 8.5],
    ['Alder', 7.2, 11, 7.4],
    ['Aspen', 5.4, 14.5, 9],
    ['BentPine', -15, 3, 13],
    ['SilverFir', 7.3, 13, 14],
    ['Maple', 12, -17, 7],
    ['Maple', 41, -5, 7],
    ['Hemlock', -14, -29, 14],
    ['Alder', -14, -34, 9],
    ['Aspen', 17, -26, 10],
  ])
    tree(...row)
  for (let i = 0; i < 794; i++) {
    const x = rand(-77, 77),
      z = rand(-77, 77),
      d = Math.hypot(x, z)
    if (d < 14 || d > 80 || nearPath(x, z) < 6.6 || bank(x, z) < 8.8 || !openPlot(x, z, 2.9)) continue
    if (d < 39 && ((x > 0 && z < 6) || (z > 3 && x < 0))) continue
    if (trees.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 18)) continue
    const h = rand(7, 15) * (d > 39 ? 0.98 : 1)
    const fir = rnd() < 0.66
    tree(
      d > 38 ? 'FarFir' : fir ? pick(conifers) : pick(['Alder', 'Alder', 'Aspen', 'Maple']),
      x,
      z,
      fir ? h : h * 0.73,
    )
  }
  for (let j = 0; j < 197; j++) {
    const x = rand(-56, 58),
      s = rnd() < 0.5 ? -1 : 1,
      z = bend(x) + s * rand(2.9, 7.1)
    if (Math.abs(x) > 7.4 && (Math.abs(x - 18) > 7 || j % 5 === 0))
      place(
        'Schist' + (j % 3),
        x,
        z,
        rand(0.27, 1.92),
        rnd() * 6.28,
        groundAt(x, z) - 0.25,
        rand(0.48, 0.96),
      )
  }
  for (let j = 0; j < 938; j++) {
    const x = rand(-51, 51),
      z = rand(-52, 38)
    if (nearPath(x, z) < 4.26 || !openPlot(x, z, 1.6)) continue
    const y = groundAt(x, z)
    if (y < waterLevel - 0.112) continue
    const name =
      y < waterLevel + 0.44
        ? 'Reeds'
        : rnd() < 0.54
          ? 'Fern'
          : rnd() < 0.47
            ? 'Schist' + (j % 3)
            : 'Huckleberry'
    if (name === 'Huckleberry' && Math.hypot(x, z) < 9) continue
    place(name, x, z, rand(0.43, 1.32))
  }
  for (let i = 0; i < 7520; i++) {
    const x = rand(-31, 31),
      z = rand(-34, 24)
    const path = nearPath(x, z)
    if (path < 2.72 || groundAt(x, z) < waterLevel + 0.29 || bank(x, z) < 5.36) continue
    const flowers = noise(x * 0.465, z * 0.48)
    const scale = rand(0.5, 1.34) * ease(2.43, 4.9, path)
    if (path < 4 && rnd() < 0.48) place('Schist1', x, z, rand(0.04, 0.16))
    else if (flowers > 0.61 && rnd() < 0.23) place(flowers > 0.79 ? 'Lupine' : 'Daisy', x, z, scale)
    else place('Grass', x, z, scale)
  }
  for (const [id, transforms] of beds) {
    const name = id.split(' ')[0]
    const source = artObject(name)
    source.traverse((node) => {
      if (!node.isMesh) return
      const batch = new T.InstancedMesh(node.geometry, node.material, transforms.length)
      transforms.forEach(([m, v], i) => {
        batch.setMatrixAt(i, m)
        batch.setColorAt(i, new T.Color(v, v * 0.96 + 0.04, 1.03 - 0.18 * v))
      })
      batch.name = name
      batch.receiveShadow = true
      batch.castShadow = !['Grass', 'Daisy', 'Lupine', 'Fern', 'Reeds'].includes(name)
      scene.add(batch)
    })
  }
  return trees
}

export function valleyScene(scene, renderer) {
  scene.fog = new T.FogExp2(0xa1c5d8, 0.0128)
  maps.sky.mapping = T.EquirectangularReflectionMapping
  scene.environment = maps.sky
  scene.environmentIntensity = 0.64
  sky(scene)
  const sun = new T.DirectionalLight(0xffdeb0, 3.07)
  sun.position.set(-33, 43, 25)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 0.5, far: 128 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.032
  sun.shadow.bias = -0.00019
  sun.shadow.radius = 2.1
  const bounce = new T.HemisphereLight(0xfff6f4, 0x9a9abd, 1.21)
  scene.add(sun, sun.target, bounce)
  const water = river(scene, windClock)
  let contact
  const api = {
    ready: false,
    prints: { reset() {}, strike() {} },
    skyLight() {},
    contact(rig, pool, p) {
      contact(rig, p)
    },
    model(key) {
      if (key.startsWith('house-')) return artObject('Kestrel')
      if (key.startsWith('panel') || key.startsWith('decor')) return new T.Group()
      const part = {
        joint: 'Bearing',
        pad: 'IronBoot',
        upper: 'Hinge',
        lower: 'Hinge',
        breech: 'Breech',
      }[key]
      if (part) return artObject(part)
    },
    update(p, time, settings, climate, camera, inside) {
      windClock.value = time
      water(settings.quality, inside)
      sun.position.set(p.x - 33, 43, p.z + 25)
      sun.target.position.set(p.x, 4, p.z)
      renderer.toneMappingExposure = 1.02
    },
  }
  loadWorkshop(() => {
    contact = turf(scene, plant(scene))
    api.ready = true
  })
  return api
}
