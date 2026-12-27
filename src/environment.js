import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { height, road, ease, noise, rng, millSites, cottages, markets } from './land.js'

export const V = (x, y, z) => new T.Vector3(x, y, z)
const color = (hex) => new T.Color(hex)
const loader = new T.TextureLoader()
function load(file, linear = false) {
  const t = loader.load(window.OWW_MAPS?.[file] ?? './' + file + '.jpg')
  t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 2
  return t
}
export const maps = {
  grass: load('aerial_grass_rock'),
  dirt: load('dirt_aerial_02'),
  stone: load('rock_wall_08'),
  roof: load('red_slate_roof_tiles_01'),
  wood: load('brown_planks_04'),
  sky: load('sky'),
  oakNormal: load('brown_planks_04_nor_gl', true),
  slateNormal: load('red_slate_roof_tiles_01_nor_gl', true),
  plateNormal: load('metal_plate_nor_gl', true),
  plate: load('metal_plate_diff'),
  rough: load('metal_plate_rough', true),
  rockNormal: load('rock_wall_08_nor_gl', true),
  dirtNormal: load('dirt_aerial_02_nor_gl', true),
  grassNormal: load('aerial_grass_rock_nor_gl', true),
}
function ground(scene) {
  const geo = new T.PlaneGeometry(2220, 2220, 640, 640).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position,
    colors = [],
    uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z)
    pos.setY(i, y)
    uv.setXY(i, x, z)
    const d = Math.abs(x - road(z)),
      forest = noise(0.029 * x + 11, 0.029 * z),
      v = noise(x * 0.093, z * 0.093)
    const path = 1 - ease(2.7, 5.6, d + v * 1.25)
    const c = color('#a5aa4e')
      .lerp(color('#51893f'), forest)
      .lerp(color('#31643c'), v * 0.55)
    c.multiplyScalar(0.6 + 0.52 * noise(x / 14, z / 14) + 0.19 * v)
    c.lerp(color('#c59d73'), Math.max(path, 1 - ease(0.25, 2.3, y)))
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: maps.grass,
    roughness: 0.91,
    envMapIntensity: 0.19,
  })
  mat.onBeforeCompile = (s) => {
    s.uniforms.dirt = { value: maps.dirt }
    s.uniforms.stone = { value: maps.stone }
    s.uniforms.grassN = { value: maps.grassNormal }
    s.uniforms.dirtN = { value: maps.dirtNormal }
    s.uniforms.rockN = { value: maps.rockNormal }
    s.fragmentShader =
      'uniform sampler2D dirt, stone,grassN,dirtN,rockN;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec2 st=vMapUv;
    vec3 grass=texture2D(map,st*.099).rgb;
    vec3 earth=texture2D(dirt,st*.083).rgb;
    vec3 stoneCol=texture2D(stone,st*.07).rgb;
    float path = smoothstep(.48,.84,vColor.r/(vColor.g+.01)-.43+grass.r*.85);
    float roadX=13.*sin(st.y/26.)+17.*sin(st.y/84.)-4.*sin(st.y/10.);
    float edge=abs(st.x-roadX)+grass.r*1.4+sin(st.y*.57+sin(st.x))*.29;
    float tracks=smoothstep(.22,.81,abs(edge-1.75));
    path=max(path,1.-smoothstep(3.4,5.0,edge));
    float rocky = smoothstep(.15,.37,1.-(inverseTransformDirection(normalize(vNormal),viewMatrix).y)+earth.r*.7);
    diffuseColor.rgb*=mix(vec3(.23+grass.g*5.3+texture2D(map,st*.37).r*1.7), vec3(.27+earth.r*3.15),path);
    `,
        )
        .replace(
          '#include <color_fragment>',
          `
    diffuseColor.rgb*=mix(vColor.rgb,vec3(.46,.26,.124)*(.54+tracks*.47),1.-smoothstep(3.2,5.17,edge));
    diffuseColor.rgb=mix(diffuseColor.rgb,stoneCol*2.15,rocky);
    float shade=.87+.15*sin(st.x*.032+sin(st.y*.048))*sin(st.y*.053+st.x*.034);
    diffuseColor.rgb*=shade;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec3 fine=mix(texture2D(grassN,st*.099).xyz,texture2D(dirtN,st*.083).xyz,path);
    fine=mix(fine,texture2D(rockN,st*.07).xyz,rocky)*2.-1.;
    float strength=mix(.62,.18,smoothstep(18.,110.,length(vViewPosition)));
    normal=normalize(normal+mat3(viewMatrix)*vec3(fine.x,0.,fine.y)*strength);
    `,
        )
  }
  const g = new T.Mesh(geo, mat)
  g.receiveShadow = true
  scene.add(g)
  // Reuse the same height and normal samples at four resolutions. On tile
  // boundaries, triangulate every edge sample so different levels meet cleanly.
  const index = geo.index,
    tiles = []
  index.setUsage(T.DynamicDrawUsage)
  for (const stride of [1, 2, 4, 8]) {
    const ids = []
    for (let j = 0; j < 40; j += stride)
      for (let i = 0; i < 40; i += stride) {
        const a = i + j * 641,
          b = a + stride * 641,
          c = b + stride,
          d = a + stride
        if (stride === 1 || (j && i && j + stride < 40 && i + stride < 40)) {
          ids.push(a, b, d, b, c, d)
          continue
        }
        const mid = a + 321 * stride
        function border(v, step, edge) {
          if (!edge) ids.push(v, v + step * stride, mid)
          else for (let n = 0; n < stride; n++) ids.push(v + n * step, v + (n + 1) * step, mid)
        }
        border(a, 641, !i)
        border(b, 1, j + stride === 40)
        border(c, -641, i + stride === 40)
        border(d, -1, !j)
      }
    tiles.push(ids)
  }
  let lastX = Infinity,
    lastZ = Infinity
  g.userData.focus = (x, z) => {
    if (Math.hypot(x - lastX, z - lastZ) < 28) return
    lastX = x
    lastZ = z
    let n = 0
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        const r = Math.hypot((i - 7.5) * 138.75 - x, (j - 7.5) * 138.75 - z)
        const ids = tiles[r < 192 ? 0 : r < 336 ? 1 : r < 583 ? 2 : 3],
          base = (i + j * 641) * 40
        for (const id of ids) index.array[n++] = base + id
      }
    index.clearUpdateRanges()
    index.addUpdateRange(0, n)
    index.needsUpdate = true
    geo.setDrawRange(0, n)
  }
  return g
}
function ranges(scene) {
  const n = 896,
    k = 80,
    verts = [],
    uv = [],
    colors = [],
    indices = []
  for (let j = 0; j <= k; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n,
        r = 954 + j * 10,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r
      const ridged = (f) => 1 - Math.abs(2 * noise(x / f + 8, z / f) - 1)
      // Broad alpine ridges share a snow line. Smaller outcrops break it on the steeper faces.
      const massif = 0.55 * ridged(428) + 0.29 * ridged(228) + 0.16 * ridged(94)
      const base = 55 + Math.pow(massif, 1.58) * 306 + 47 * noise(x / 390, z / 280)
      const y =
        -16 + ease(0, 25, j) * (base + ridged(46) * 13 + ridged(22) * 5) * (0.8 + (0.42 * j) / k)
      verts.push(x, y, z)
      uv.push((x + y * 0.63) / 64, (z + y * 0.56) / 64)
      const tint = color(0x364758)
        .lerp(color(0x817d6b), ridged(87))
        .lerp(color(0xeaf4ff), ease(227, 304, y + ridged(57) * 39 + ridged(17) * 22))
      colors.push(...tint.toArray())
      if (i < n && j < k) {
        const h = i + (n + 1) * j
        indices.push(h, h + n + 1, h + 1, h + 1, h + n + 1, h + n + 2)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const stone = new T.MeshLambertMaterial({ vertexColors: true, map: maps.stone, side: T.DoubleSide })
  stone.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `
      float slope = inverseTransformDirection(normalize(vNormal),viewMatrix).y;
      float cover = smoothstep(.36,.81,slope);
      vec3 rock = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= mix(vec3(.14) + rock*1.28,vec3(1.09),cover);
    `,
    )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <fog_fragment>',
      `
      float farHaze = smoothstep(165., 1850., vFogDepth);
      gl_FragColor.rgb=mix(gl_FragColor.rgb, vec3(.60,.734,.859), farHaze*.72);
    `,
    )
  }
  const mountains = new T.Mesh(geo, stone)
  scene.add(mountains)
}
// Match the lake beds to the full-resolution ground grid, including partially submerged cells.
function water(scene, terrain) {
  const shader = {
    name: 'AlpineLake',
    uniforms: {
      ...Reflector.ReflectorShader.uniforms,
      time: { value: 0 },
      sky: { value: null },
      ripple: { value: null },
      useMirror: { value: false },
    },
    vertexShader: `
 uniform mat4 textureMatrix;
 varying vec4 projection;
 varying vec3 w;
 varying float depth;
 void main(){
   depth=-position.z;
   vec4 local=vec4(position.xy,0.,1.);
   projection=textureMatrix*local;
   w=(modelMatrix*local).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }
 `,
    fragmentShader: `
 uniform float time;uniform sampler2D sky,ripple,tDiffuse;
 uniform bool useMirror;
 varying vec4 projection;
 varying vec3 w;
 varying float depth;
 void main(){
 vec2 uv=w.xz;
 vec2 swell=texture2D(ripple,uv*.024+vec2(.009,-.02)*time).xy-.5;
 vec2 detail=texture2D(ripple,uv.yx*.061+vec2(-.019,.013)*time+swell*.042).yx-.5;
 float dist=distance(cameraPosition,w);
 float phase=dot(uv,vec2(1.3,2.7))+time*1.43+3.*swell.x;
 vec2 wave=swell*.33+detail*.43+vec2(.032,.021)*sin(phase);
 vec3 n=normalize(vec3(wave.x,1.,wave.y));
 vec3 v=normalize(w-cameraPosition);
 vec3 r=reflect(v,n);
 vec3 hue=texture2D(sky,vec2(.5-(atan(r.z,r.x)+2.2)/6.283,.5+asin(clamp(r.y,.012,1.))/3.14159)).rgb;
 float f=.11+.57*pow(1.-max(0.,dot(-v,n)),4.);
 vec3 bed=mix(vec3(.16,.47,.38),vec3(.009,.109,.166),smoothstep(.0,2.45,depth+detail.x*.45));
 vec3 reflection=hue*vec3(.39,.69,.89);
 if(useMirror && projection.w>0.){
    vec2 st=projection.xy/projection.w+wave*vec2(.056,.097);
    vec2 edge=smoothstep(vec2(.0),vec2(.04),min(st,1.-st));
    vec3 image=texture2D(tDiffuse,clamp(st,.001,.999)).rgb;
    reflection=mix(reflection,min(image,vec3(2.2))*vec3(.74,.87,.96),edge.x*edge.y);
    f=min(.87,f+.2);
 }
 vec3 c=mix(bed,reflection,f);
 float gleam=clamp(dot(r,normalize(vec3(-.81,.29,-.56))),0.,1.);
 c+=vec3(1.,.87,.6)*(.19*pow(gleam,20.)+1.45*pow(gleam,670.));
 float foam=1.-smoothstep(.012,.14,abs(depth+.04*sin(phase)+.24*detail.x));
 c=mix(c,vec3(.7,.94,.89),foam*clamp(.36+swell.x*1.8,.07,.85));
 c=mix(c,vec3(.53,.70,.8),smoothstep(110.,600.,dist));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  }
  const geo = new T.BufferGeometry(),
    ids = [],
    points = []
  const pos = terrain.geometry.attributes.position,
    indices = terrain.geometry.index.array
  // Keep the shoreline grid without duplicating the entire terrain buffer.
  const vertexIds = new Int32Array(pos.count).fill(-1)
  function vertex(i) {
    if (vertexIds[i] === -1) {
      vertexIds[i] = points.length / 3
      points.push(pos.getX(i), -pos.getZ(i), pos.getY(i))
    }
    return vertexIds[i]
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    if (pos.getY(a) < 0.4 || pos.getY(b) < 0.4 || pos.getY(c) < 0.4)
      ids.push(vertex(a), vertex(b), vertex(c))
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(ids)
  const lake = new Reflector(geo, {
    shader,
    textureWidth: 640,
    textureHeight: 360,
    multisample: 0,
    clipBias: 0.002,
  })
  lake.rotation.x = -Math.PI / 2
  scene.add(lake)
  const uniforms = lake.material.uniforms
  uniforms.sky.value = maps.sky
  uniforms.ripple.value = maps.dirtNormal
  // Retain the last projection between updates. No extra scene pass on lower presets.
  const drawReflection = lake.onBeforeRender.bind(lake)
  let high = false,
    lastCapture = -Infinity
  lake.onBeforeRender = (renderer, world, camera) => {
    const now = performance.now()
    const enabled = high && camera.position.y > 0 && renderer.extensions.has('EXT_color_buffer_float')
    if (enabled && (!uniforms.useMirror.value || now - lastCapture >= 1000 / 24)) {
      drawReflection(renderer, world, camera)
      lastCapture = now
    }
    uniforms.useMirror.value = enabled
  }
  return (time, quality) => {
    uniforms.time.value = time
    high = quality === 2
  }
}
// Build a cutout spruce from tiers of asymmetric, individually shaded boughs.
function spruce(seed) {
  const r = rng(seed),
    canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 768
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#65513c'
  c.beginPath()
  c.moveTo(192, 0)
  c.lineTo(201, 768)
  c.lineTo(182, 768)
  c.fill()
  for (let j = 0; j < 58; j++) {
    const t = 1 - j / 59,
      y = t * 644 + 10
    for (let s = 0; s < 6; s++) {
      const angle = r() * 6.28,
        dx = Math.cos(angle) * (28 + t * 161) * (0.5 + r() * 0.5),
        dy = 17 + t * 62 * r() + Math.sin(angle) * 21
      const b = 0.45 + r() * 0.33 + (0.28 - 0.26 * t) + Math.cos(angle) * 0.13
      for (let a = 0; a < 42; a++) {
        const k = a / 42,
          xx = 192 + dx * k,
          yy = y + dy * k - Math.pow(k, 5) * 25
        const width = (5 + 18 * t) * (1 - k * 0.44)
        const shade = b * (0.63 + r() * 0.57 + 0.16 * k)
        c.fillStyle = `rgb(${shade * 109},${shade * 139},${shade * 89})`
        c.beginPath()
        c.moveTo(xx, yy - width * 0.53)
        c.lineTo(xx + (r() - 0.45) * width * 2.5, yy + width * (0.34 + r() * 1.34))
        c.lineTo(xx + width * (r() - 0.5), yy)
        c.fill()
      }
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
function plants(scene) {
  const focus = { value: V() }
  const r = rng(224),
    trees = [[], [], []],
    rocks = [],
    bushes = []
  const dummy = new T.Object3D()
  for (let i = 0; i < 22700; i++) {
    const x = (r() - 0.5) * (i < 6900 ? 890 : 2010),
      z = (r() - 0.5) * (i < 6900 ? 890 : 2010),
      y = height(x, z)
    const d = Math.abs(x - road(z))
    if (y < 0.2 || d < 5.4 || Math.hypot(x, z) < 18 || Math.hypot(x, z) > 1030) continue
    if (Math.abs(x) < 21 && z > 0 && z < 35) continue
    const patch = noise(x / 52 + 3, z / 52 - 6) + 0.33 * noise(x / 12, z / 12)
    if (r() < 0.21) {
      rocks.push([x, y, z, (0.28 + r() ** 3 * 3.1) * (y > 18 ? 1.9 : 1)])
    } else if (patch > 0.62 && r() < 0.87 && !(x < 0 && x > -70 && z < 0 && z > -50)) {
      const h = (6 + 17 * r()) * (0.64 + 0.35 * patch)
      trees[i % 3].push([x, y, z, h])
    } else if (r() < 0.29) bushes.push([x, y, z, 0.35 + r() * 0.9])
  }
  for (const [x, z, h] of [
    [-17, -8, 12],
    [-19, -14, 8],
    [-24, -12, 13],
    [13, -18, 11],
    [19, -13, 15],
    [7, -24, 9],
    [17, 11, 13],
    [-28, 2, 9],
    [-35, -44, 13],
    [-38, -40, 17],
    [6, -54, 12],
  ])
    trees[0].push([x, height(x, z), z, h])
  function clearRoad([x, , z]) {
    return !markets.some((m) => Math.abs(m.x - x) < 12 && Math.abs(m.z - z) < 12)
  }
  for (let i = 0; i < 3; i++) {
    const list = trees[i].filter(clearRoad)
    const mesh = new T.InstancedMesh(
      new T.PlaneGeometry(0.54, 1).translate(0, 0.5, 0),
      new T.MeshLambertMaterial({ map: spruce(i + 100), side: T.DoubleSide, alphaTest: 0.42 }),
      list.length * 3,
    )
    // Cull only trees between the camera and the player's deck.
    mesh.material.onBeforeCompile = (shader) => {
      shader.uniforms.deckPosition = focus
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal*=faceDirection;',
      )
      shader.vertexShader =
        'uniform vec3 deckPosition;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
    #include <project_vertex>
    vec3 base=instanceMatrix[3].xyz;
    vec3 axis=deckPosition-cameraPosition;
    float amount=dot(base.xz-cameraPosition.xz,axis.xz)/max(1.,dot(axis.xz,axis.xz));
    vec3 sight=cameraPosition+axis*amount;
    if(amount>-.15 && amount<.94 && distance(base.xz,sight.xz)<length(instanceMatrix[1].xyz)*.29+1.6 && base.y+length(instanceMatrix[1].xyz)>sight.y-3.) gl_Position=vec4(2.,2.,2.,1.);
   `,
        )
    }
    // Upward normals keep the cards equally lit regardless of viewing angle.
    const normals = mesh.geometry.attributes.normal
    for (let j = 0; j < normals.count; j++) normals.setXYZ(j, 0, 1, 0)
    list.forEach(([x, y, z, h], idx) => {
      const a = r() * 3,
        c = color('#839e96')
          .lerp(color('#dddf9c'), r())
          .multiplyScalar(0.94 + r() * 0.48)
      for (let j = 0; j < 3; j++) {
        dummy.position.set(x, y - h * 0.07, z)
        dummy.scale.setScalar(h)
        dummy.rotation.set(0, a + (j * Math.PI) / 3, 0)
        dummy.updateMatrix()
        mesh.setMatrixAt(idx * 3 + j, dummy.matrix)
        mesh.setColorAt(idx * 3 + j, c)
      }
    })
    mesh.castShadow = true
    scene.add(mesh)
  }
  for (let i = 0; i < 2100; i++) {
    const x = (r() - 0.5) * 106,
      z = (r() - 0.5) * 108,
      y = height(x, z)
    if (y > 0.2 && Math.abs(x - road(z)) > 1.1) rocks.push([x, y, z, 0.035 + 0.24 * r() ** 4])
  }
  for (const [list, isRock] of [
    [rocks.filter(clearRoad), true],
    [bushes.filter(clearRoad), false],
  ]) {
    const mat = new T.MeshLambertMaterial({ flatShading: true, map: isRock ? maps.stone : null })
    const mesh = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), mat, list.length)
    list.forEach(([x, y, z, h], i) => {
      dummy.position.set(x, y, z)
      dummy.scale.set(h, h * (0.45 + 0.64 * r()), h * 0.8)
      dummy.rotation.set(r(), r() * 6, r())
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(
        i,
        isRock
          ? color(0xffffff).multiplyScalar(1.4 + r() * 2.8)
          : color(0x536629).lerp(color(0x94a441), r()),
      )
    })
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  return focus.value
}

function meadow(scene) {
  const geometry = new T.BufferGeometry(),
    pos = [],
    col = [],
    r = rng(651)
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const time = { value: 0 }
  material.onBeforeCompile = (s) => {
    s.uniforms.time = time
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal*=faceDirection;',
    )
    s.vertexShader =
      'uniform float time;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    vec3 transformed=vec3(position);
    transformed.x+=.047*sin(position.x*.5+position.z*.8+time*2.)*color.r;
  `,
      )
  }
  const mesh = new T.Mesh(geometry, material)
  mesh.receiveShadow = true
  scene.add(mesh)
  let cx = Infinity,
    cz = Infinity
  function place(x, z) {
    if (Math.hypot(cx - x, cz - z) < 18) return
    cx = x
    cz = z
    pos.length = 0
    col.length = 0
    for (let i = 0; i < 17500; i++) {
      const a = x + 110 * (r() - 0.5),
        b = z + 110 * (r() - 0.5),
        h = height(a, b),
        d = Math.abs(a - road(b))
      if (h < 0.28 || d < 2.8 + r() * 1.8) continue
      if (markets.some((m) => Math.abs(m.x - a) < 10 && Math.abs(m.z - b) < 10)) continue
      const patch = noise(a * 0.35, b * 0.35),
        len = (0.12 + r() * 0.35) * (0.52 + patch)
      const tint = color(0xc2b652)
        .lerp(color(0x749746), noise(a / 12 + 3, b / 12))
        .multiplyScalar(0.46 + r() * 0.63)
      const flower =
        r() < 0.1 && patch > 0.42
          ? color(
              [0xffd037, 0xfff5d4, 0xfffcdf, 0xf7c434, 0xc8a3ff][Math.floor(r() * 5)],
            ).multiplyScalar(1.7)
          : null
      for (let j = 0; j < 6; j++) {
        const f = a + r() * 0.48 - 0.24,
          g = b + r() * 0.48 - 0.24,
          l = len * (0.48 + r()),
          u = r() * 6.28,
          dx = 0.04 * Math.cos(u),
          dz = 0.04 * Math.sin(u)
        pos.push(f - dx, h - 0.066, g - dz, f + dx, h - 0.066, g + dz, f + dz * 3, h + l, g + dx * 2)
        col.push(
          tint.r * 0.24,
          tint.g * 0.26,
          tint.b * 0.32,
          tint.r * 0.32,
          tint.g * 0.32,
          tint.b * 0.32,
          tint.r,
          tint.g,
          tint.b,
        )
        if (flower && j < 2) {
          const k = f + dz * 3,
            m = g + dx * 2,
            y = h + l
          pos.push(
            k - 0.065,
            y,
            m,
            k + 0.07,
            y + 0.04,
            m,
            k,
            y + 0.09,
            m - 0.04,
            k,
            y + 0.11,
            m - 0.065,
            k - 0.04,
            y + 0.01,
            m,
            k + 0.05,
            y + 0.05,
            m + 0.08,
          )
          for (let c = 0; c < 6; c++) col.push(flower.r, flower.g, flower.b)
        }
      }
    }
    geometry.dispose()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    const normals = new Float32Array(pos.length)
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1
    geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
    geometry.computeBoundingSphere()
  }
  return { mesh, time, place }
}
function village(scene) {
  const dummy = new T.Object3D(),
    mills = []
  const items = []
  function beam(x, y, z, w, h, d, a = 0, c = 0x624534, rot = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(0, a, rot)
    dummy.updateMatrix()
    items.push([dummy.matrix.clone(), color(c)])
  }
  for (const [X, Z] of millSites) {
    const y = height(X, Z)
    if (y < 0.5) continue
    const mill = new T.Mesh(
      new T.CylinderGeometry(2, 3.5, 11, 12),
      new T.MeshLambertMaterial({ color: 0xf5ebc4 }),
    )
    mill.position.set(X, y + 4.5, Z)
    scene.add(mill)
    mill.castShadow = true
    const roof = new T.Mesh(
      new T.ConeGeometry(3.2, 4, 12),
      new T.MeshLambertMaterial({ color: 0x9a4530 }),
    )
    roof.position.set(X, y + 12, Z)
    scene.add(roof)
    const rotor = new T.Group()
    rotor.position.set(X, y + 8, Z + 2.9)
    scene.add(rotor)
    mills.push(rotor)
    for (let i = 0; i < 4; i++) {
      const arm = new T.Group()
      arm.rotation.z = (i * Math.PI) / 2
      rotor.add(arm)
      const spar = new T.Mesh(
        new T.BoxGeometry(0.23, 7, 0.18),
        new T.MeshLambertMaterial({ color: 0x593729 }),
      )
      spar.position.y = 3.5
      arm.add(spar)
      const canvas = new T.Mesh(
        new T.BoxGeometry(1.3, 5, 0.1),
        new T.MeshLambertMaterial({ color: 0xffedbb }),
      )
      canvas.position.set(0.7, 4.4, 0)
      arm.add(canvas)
    }
    for (const [dx, dz] of cottages) {
      const x = X + dx,
        z = Z + dz,
        h = height(x, z)
      if (h < 0.4) continue
      beam(x, h + 1, z, 6, 4.8, 7, 0, 0xc39267)
      for (const s of [-1, 1]) {
        beam(x + s * 1.65, h + 4.3, z, 4.2, 0.4, 8, 0, 0xa6462c, -s * 0.56)
        beam(x + s * 1.6, h + 2, z + 3.54, 0.95, 1.3, 0.16, 0, 0xffd463)
      }
    }
  }
  for (let i = -120; i < 121; i++) {
    const z = i * 3
    if (Math.sin(z * 0.085) > 0.13 || Math.abs(z) < 8) continue
    const x = road(z) + 6.5,
      y = height(x, z),
      x2 = road(z + 3) + 6.5,
      y2 = height(x2, z + 3)
    beam(x, y + 0.54, z, 0.2, 1.55, 0.21)
    for (const h of [0.55, 1.09])
      beam(
        (x + x2) / 2,
        (y + y2) / 2 + h,
        z + 1.5,
        0.16,
        0.18,
        Math.hypot(3, x - x2) + 0.2,
        Math.atan2(x2 - x, 3),
        0x946644,
      )
  }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), items.length)
  items.forEach(([m, c], i) => {
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, c)
  })
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  return mills
}
// Silk observation balloons are landmarks above the passes.
function airFleet(scene) {
  const fleet = []
  for (const [x, z] of [
    [-154, -245],
    [62, -362],
    [-514, 295],
    [477, -377],
  ]) {
    const g = new T.Group()
    const dome = new T.SphereGeometry(1, 24, 20).toNonIndexed(),
      colors = []
    for (let i = 0; i < dome.attributes.position.count; i++) {
      const u = dome.attributes.uv.getX(i),
        v = dome.attributes.uv.getY(i)
      const k = Math.floor((u + 0.0001) * 12)
      const c = color((v > 0.25 && v < 0.3) || v > 0.93 ? 0xfcc063 : k % 2 ? 0xd26632 : 0xffdd9d)
      colors.push(c.r, c.g, c.b)
    }
    dome.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const balloon = new T.Mesh(dome, new T.MeshLambertMaterial({ vertexColors: true }))
    balloon.scale.set(6.5, 8.4, 6.5)
    g.add(balloon)
    const cargo = new T.Mesh(new T.BoxGeometry(4, 2, 3), new T.MeshLambertMaterial({ color: 0x633d2b }))
    cargo.position.y = -11
    g.add(cargo)
    for (let i = 0; i < 4; i++) {
      const rope = new T.Mesh(new T.CylinderGeometry(0.085, 0.065, 6, 5), cargo.material)
      rope.position.set(i % 2 ? 1.6 : -1.6, -8, i < 2 ? -1 : 1)
      g.add(rope)
    }
    g.userData.origin = x
    g.position.z = z
    scene.add(g)
    fleet.push(g)
  }
  return fleet
}
export function landscape(scene) {
  // Downsample the sky only for diffuse and glossy image-based lighting.
  function illuminate() {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    c.getContext('2d').drawImage(maps.sky.image, 0, 0, 512, 256)
    const env = new T.CanvasTexture(c)
    env.colorSpace = T.SRGBColorSpace
    env.mapping = T.EquirectangularReflectionMapping
    scene.environment = env
    scene.environmentIntensity = 0.82
    scene.environmentRotation.y = 2.2
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(2960, 48, 36),
    new T.MeshBasicMaterial({ map: maps.sky, side: T.BackSide, fog: false, toneMapped: false }),
  )
  sky.renderOrder = 5
  sky.rotation.y = 2.2
  scene.add(sky)
  scene.fog = new T.FogExp2(0xaccfe5, 0.00108)
  const hemi = new T.HemisphereLight(0xc1dcff, 0xccab92, 1.42)
  const sun = new T.DirectionalLight(0xffe0ac, 2.75)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 2, far: 220 })
  sun.shadow.normalBias = 0.036
  sun.shadow.bias = -0.00023
  sun.shadow.radius = 2
  scene.add(hemi, sun, sun.target)
  const groundMesh = ground(scene)
  ranges(scene)
  const treeFocus = plants(scene)
  const airships = airFleet(scene)
  const waves = water(scene, groundMesh),
    grass = meadow(scene),
    mills = village(scene)
  return {
    groundMesh,
    update(p, t, settings) {
      if (!scene.environment && maps.sky.image) illuminate()
      for (const [j, g] of airships.entries()) {
        g.position.x = g.userData.origin + Math.sin(t * 0.025 + j) * 47
        g.position.y = 64 + j * 16 + Math.sin(t * 0.23 + j) * 1.6
      }
      treeFocus.set(p.x, height(p.x, p.z) + 4, p.z)
      groundMesh.userData.focus(p.x, p.z)
      sun.position.set(p.x - 72, 66, p.z + 34)
      sun.target.position.set(p.x, 0, p.z)
      sky.position.set(p.x, -30, p.z)
      waves(t, settings.quality)
      grass.time.value = t
      grass.mesh.visible = settings.quality !== 0
      if (grass.mesh.visible) grass.place(p.x, p.z)
      for (const m of mills) m.rotation.z = t * 0.35
      const late = settings.sunset
      sun.color.set(late ? 0xffa65e : 0xffd596)
      sun.intensity = late ? 3.6 : 3.25
      sun.target.position.y = height(p.x, p.z)
      sun.position.y = (late ? 23 : 52) + sun.target.position.y
      hemi.intensity = late ? 1.2 : 1.53
      hemi.color.set(late ? 0xd1bdfe : 0xc1dcff)
      scene.fog.color.set(late ? 0xf5b090 : 0xbcd7e6)
      sky.material.color.set(late ? 0xffad88 : 0xffffff)
    },
  }
}
