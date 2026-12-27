import * as T from 'three'
import { meadow } from './meadow.js'
import { woodland, windAndClearance, sceneryBatches } from './woodland.js'
import { badlands } from './badlands.js'
import { trailAt, villages } from './routes.js'
import { precipitation } from './precipitation.js'
import { atmosphere } from './atmosphere.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import {
  height,
  road,
  roadDistance,
  biomeAt,
  radius,
  ease,
  noise,
  rng,
  markets,
  buildings,
} from './land.js'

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
function ground(scene, light) {
  // Preserve the original 3.47 m sampling pitch while adding more edge tiles.
  const cell = 2220 / 640,
    tile = cell * 40,
    count = Math.ceil((radius + 140) / tile) * 2
  const segments = count * 40,
    row = segments + 1,
    span = segments * cell
  const geo = new T.PlaneGeometry(span, span, segments, segments).rotateX(-Math.PI / 2)
  const regions = new Float32Array(geo.attributes.position.count * 3)
  const pos = geo.attributes.position,
    colors = [],
    uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z)
    pos.setY(i, y)
    uv.setXY(i, x, z)
    const { alpine, mesa, marsh, grove } = biomeAt(x, z)
    const trail = trailAt(x, z).distance
    regions[i * 3] = trail
    regions[i * 3 + 1] = alpine
    regions[i * 3 + 2] = mesa
    const d = Math.min(Math.abs(x - road(z)), trail),
      forest = noise(0.029 * x + 11, 0.029 * z),
      v = noise(x * 0.093, z * 0.093)
    const path = 1 - ease(2.7, 5.6, d + v * 1.25)
    const c = color('#a5aa4e')
      .lerp(color('#51893f'), forest)
      .lerp(color('#31643c'), v * 0.55)
    c.lerp(color('#ad753e'), grove * 0.63)
      .lerp(color('#418061'), marsh * 0.81)
      .lerp(color('#ce804c'), mesa)
      .lerp(color('#809498'), alpine)
    c.multiplyScalar(0.6 + 0.52 * noise(x / 14, z / 14) + 0.19 * v)
    c.lerp(color('#c59d73'), Math.max(path, 1 - ease(0.25, 2.3, y)))
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('region', new T.BufferAttribute(regions, 3))
  geo.computeVertexNormals()
  const hull = new T.Vector4()
  const feet = Array.from({ length: 4 }, () => new T.Vector3())
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: maps.grass,
    roughness: 0.91,
    envMapIntensity: 0.19,
  })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, light.uniforms)
    s.uniforms.hull = { value: hull }
    s.uniforms.feet = { value: feet }
    s.uniforms.dirt = { value: maps.dirt }
    s.uniforms.stone = { value: maps.stone }
    s.uniforms.grassN = { value: maps.grassNormal }
    s.uniforms.dirtN = { value: maps.dirtNormal }
    s.uniforms.rockN = { value: maps.rockNormal }
    s.vertexShader =
      'attribute vec3 region; varying vec3 district; attribute float shade; varying float vShade;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n district=region; vShade=shade;',
      )
    s.fragmentShader =
      'varying vec3 district; uniform sampler2D vapor; uniform float skyTime, cloud, wet, frost; varying float vShade; uniform vec4 hull; uniform vec3 feet[4]; uniform sampler2D dirt, stone,grassN,dirtN,rockN;\n' +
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
    roadX=roadX*(1.-smoothstep(795.,860.,abs(st.y)))-14.*(1.-smoothstep(13.,52.,abs(st.y-666.)));
    float edge=min(abs(st.x-roadX),district.x)+grass.r*1.4+sin(st.y*.57+sin(st.x))*.29;
    float tracks=smoothstep(.22,.81,abs(edge-1.75));
    path=max(path,1.-smoothstep(3.4,5.0,edge));
    vec3 slope = inverseTransformDirection(normalize(vNormal),viewMatrix);
    float rocky = smoothstep(.15,.37,1.-slope.y+earth.r*.7);
    vec3 world = cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;
    vec3 weights = pow(abs(slope),vec3(4.));
    weights /= dot(weights,vec3(1.));
    stoneCol = stoneCol*weights.y + texture2D(stone,world.zy*.074).rgb*weights.x
        + texture2D(stone,world.xy*.074).rgb*weights.z;
    diffuseColor.rgb*=mix(vec3(.23+grass.g*5.3+texture2D(map,st*.37).r*1.7), vec3(.27+earth.r*3.15),path);
    `,
        )
        .replace(
          '#include <color_fragment>',
          `
    diffuseColor.rgb*=mix(vColor.rgb,vec3(.46,.26,.124)*(.54+tracks*.47),1.-smoothstep(3.2,5.17,edge));
    float deposit=world.y+2.8*sin(st.x*.07+sin(st.y*.09))+.9*sin(st.y*.18)+stoneCol.r*4.;
    float layers=sin(deposit*1.33+sin(deposit*.42)*1.8);
    vec3 sandstone=mix(vec3(.34,.098,.037),vec3(.76,.40,.188),.49+.19*layers+.12*sin(deposit*3.7));
    diffuseColor.rgb=mix(diffuseColor.rgb,stoneCol*2.15*mix(vec3(1.),sandstone*2.2,district.z),rocky);
    float shade=.87+.15*sin(st.x*.032+sin(st.y*.048))*sin(st.y*.053+st.x*.034);
    float bank = 1.-smoothstep(.05,2.1,world.y+grass.r*.95);
    vec3 gravel = (vec3(.27,.218,.155)+stoneCol*.93)*(.62+earth.r*2.1);
    diffuseColor.rgb = mix(diffuseColor.rgb, gravel, bank);
    diffuseColor.rgb *= .55+.45*smoothstep(0.,.53,world.y+earth.r*.62);
    // Dark wheel ruts hold water longer. Snow collects on gentle slopes above the shoreline.
    float pool = wet*(1.-tracks)*smoothstep(.93,1.,slope.y)*path*(1.-smoothstep(.15,.36,earth.r));
    diffuseColor.rgb *= 1.-wet*.28-pool*.25;
    float snow = max(frost, district.y*(.65+.42*smoothstep(14.,66.,world.y)));
    float powder = smoothstep(.38,1.02,snow+slope.y-.96+grass.r*.57+earth.r*.38-.16*path);
    powder *= smoothstep(.08,.65,world.y)*smoothstep(.0,.44,snow);
    powder *= 1.-(1.-smoothstep(2.9,5.,edge))*(.08+.33*(1.-tracks));
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.74,.82,.92)*(.82+.86*grass.g),powder);
    float clouds=texture2D(vapor,st*.00145+vec2(-.0021,.0008)*skyTime).r;
    shade *= 1.-.32*smoothstep(.32,.76,clouds)*smoothstep(.02,.4,cloud);
    diffuseColor.rgb *= shade * vShade;
    // Local contact occlusion follows the suspension, even beyond the shadow map.
    vec2 center = st-hull.xy;
    if (hull.z>0. && dot(center,center)<225.) {
      float under = exp(-dot(center,center)*.083/hull.z);
      float occlusion = under*hull.w;
      for (int i=0; i<4; i++) {
        vec2 delta=st-feet[i].xy;
        float r2=dot(delta,delta);
        occlusion += feet[i].z*(.38*exp(-r2*.59)+.38*exp(-r2*1.65));
      }
      diffuseColor.rgb *= max(.17,1.-occlusion);
    }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor-.32*wet,.13,pool);
        `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec3 fine=mix(texture2D(grassN,st*.099).xyz,texture2D(dirtN,st*.083).xyz,path);
    fine=mix(fine,texture2D(rockN,st*.07).xyz,rocky)*2.-1.;
    float strength=mix(.62,.18,smoothstep(18.,110.,length(vViewPosition)));
    normal=normalize(normal+mat3(viewMatrix)*vec3(fine.x,0.,fine.y)*strength*(1.-.86*pool-.42*powder));
    `,
        )
  }
  const shade = new Float32Array(pos.count).fill(1)
  geo.setAttribute('shade', new T.BufferAttribute(shade, 1))
  const g = new T.Mesh(geo, mat)
  // Stamp soft ambient shadows into the shared terrain samples once, at planting time.
  g.userData.shade = (x, z, radius, opacity) => {
    const cx = segments / 2 + x / cell,
      cz = segments / 2 + z / cell,
      r = radius / cell
    for (let j = Math.max(0, Math.ceil(cz - r)); j <= Math.min(segments, cz + r); j++)
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(segments, cx + r); i++) {
        const id = i + j * row
        shade[id] = Math.min(shade[id], 1 - opacity * (1 - ease(0, r, Math.hypot(i - cx, j - cz))))
      }
  }
  g.userData.contact = (rig) => {
    if (!rig?.root.visible) {
      hull.z = 0
      return
    }
    const { x, y, z } = rig.body.position
    hull.set(x, z, rig.body.scale.x ** 2, 0.67 - 0.075 * (y - height(x, z)))
    rig.legs.forEach(({ pad }, i) => {
      const { x, y, z } = pad.position
      feet[i].set(x, z, 1 - ease(0, 1.1, y - height(x, z)))
    })
  }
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
        const a = i + j * row,
          b = a + stride * row,
          c = b + stride,
          d = a + stride
        if (stride === 1 || (j && i && j + stride < 40 && i + stride < 40)) {
          ids.push(a, b, d, b, c, d)
          continue
        }
        const mid = a + (row * stride) / 2 + stride / 2
        function border(v, step, edge) {
          if (!edge) ids.push(v, v + step * stride, mid)
          else for (let n = 0; n < stride; n++) ids.push(v + n * step, v + (n + 1) * step, mid)
        }
        border(a, row, !i)
        border(b, 1, j + stride === 40)
        border(c, -row, i + stride === 40)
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
    for (let j = 0; j < count; j++)
      for (let i = 0; i < count; i++) {
        const r = Math.hypot((i + 0.5 - count / 2) * tile - x, (j + 0.5 - count / 2) * tile - z)
        const ids = tiles[r < 192 ? 0 : r < 336 ? 1 : r < 583 ? 2 : 3],
          base = (i + j * row) * 40
        for (const id of ids) index.array[n++] = base + id
      }
    index.clearUpdateRanges()
    index.addUpdateRange(0, n)
    index.needsUpdate = true
    geo.setDrawRange(0, n)
  }
  return g
}
// Match the lake beds to the full-resolution ground grid, including partially submerged cells.
function water(scene, terrain, light) {
  const shader = {
    name: 'AlpineLake',
    uniforms: {
      ...Reflector.ReflectorShader.uniforms,
      time: { value: 0 },
      sky: { value: null },
      ripple: { value: null },
      useMirror: { value: false },
      wakes: { value: [] },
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
 uniform vec3 sunlight;
 uniform float dusk,day,cloud,rain,breeze,hazeDensity;
 uniform vec3 hazeColor;
 uniform vec3 wakes[8];
 varying vec4 projection;
 varying vec3 w;
 varying float depth;
 void main(){
 vec2 uv=w.xz;
 vec2 swell=texture2D(ripple,uv*.024+vec2(.009,-.02)*time).xy-.5;
 vec2 detail=texture2D(ripple,uv.yx*.061+vec2(-.019,.013)*time+swell*.042).yx-.5;
 float dist=distance(cameraPosition,w);
 float phase=dot(uv,vec2(1.3,2.7))+time*1.43+3.*swell.x+sin(uv.x*.63+uv.y*.27);
 vec2 wave=swell*.33+detail*.43+vec2(.016,.013)*sin(phase);
 wave*=.87+.87*breeze;
 float spray=0.;
 if(rain>.0 && dist<78.){
   vec2 cell=uv*1.48;
   vec2 d=fract(cell)-.5;
   float seed=fract(dot(floor(cell),vec2(.3773,.6161)));
   d+=.26*vec2(sin(seed*93.),cos(seed*61.));
   float age=fract(time*2.62+seed);
   float ring=length(d)-age*.37;
   float ripple=rain*exp(-ring*ring*860.)*(1.-age)*(1.-smoothstep(30.,78.,dist));
   wave+=d*ripple*.9;
   spray+=ripple*.23;
 }
 if(dist<160.){
   for(int i=0;i<8;i++){
     float age=time-wakes[i].z;
     if(age<0.||age>2.4)continue;
     vec2 delta=uv-wakes[i].xy;
     float radius=length(delta);
     float x=radius-.44-age*2.95+swell.x*.28;
     float envelope=(1.-smoothstep(.0,2.4,age))*exp(-x*x*1.35);
     wave+=.3*delta/max(.01,radius)*cos(x*8.)*envelope;
     spray+=envelope*(1.-smoothstep(0.,.22,abs(x)));
   }
 }
 vec3 n=normalize(vec3(wave.x,1.,wave.y));
 vec3 v=normalize(w-cameraPosition);
 vec3 r=reflect(v,n);
 // A fixed mip level avoids the longitude seam when reflected rays cross the panorama wrap.
 vec3 hue=textureLod(sky,vec2(.5-(atan(r.z,r.x)+2.2)/6.283,.5+asin(clamp(r.y,.012,1.))/3.14159),2.).rgb;
 float f=.11+.57*pow(1.-max(0.,dot(-v,n)),4.);
 vec3 bed=mix(vec3(.16,.47,.38),vec3(.009,.109,.166),smoothstep(.0,2.45,depth+detail.x*.45));
 vec3 reflection=hue*mix(vec3(.39,.69,.89),vec3(1.,.52,.32),dusk);
 bed*=mix(vec3(1.),vec3(.88,.61,.69),dusk);
 vec3 lightLevel=mix(vec3(.045,.09,.195),vec3(1.),day)*(1.-.66*cloud);
 bed*=lightLevel;
 reflection=mix(reflection,vec3(.43,.54,.61),cloud)*lightLevel;
 if(useMirror && projection.w>0.){
    vec2 st=projection.xy/projection.w+wave*vec2(.056,.097);
    vec2 edge=smoothstep(vec2(.0),vec2(.04),min(st,1.-st));
    vec3 image=texture2D(tDiffuse,clamp(st,.001,.999)).rgb;
    reflection=mix(reflection,min(image,vec3(2.2))*vec3(.74,.87,.96),edge.x*edge.y);
    f=min(.87,f+.2);
 }
 vec3 c=mix(bed,reflection,f);
 float gleam=clamp(dot(r,sunlight),0.,1.);
 vec3 beam=mix(vec3(.32,.6,1.),mix(vec3(1.,.94,.78),vec3(1.,.56,.23),dusk),day);
 c+=beam*(1.-cloud)*smoothstep(0.,.13,sunlight.y)*(.24*pow(gleam,22.)+3.7*pow(gleam,470.));
 c+=spray*lightLevel*vec3(.56,.74,.83);
 float foam=1.-smoothstep(.012,.14,abs(depth+.04*sin(phase)+.24*detail.x));
 c=mix(c,lightLevel*vec3(.7,.94,.89),foam*clamp(.36+swell.x*1.8,.07,.85));

 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 float opticalDepth=dist*hazeDensity;
 gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(hazeColor,1.)).rgb,1.-exp(-opticalDepth*opticalDepth));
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
  Object.assign(uniforms, light.uniforms)
  uniforms.wakes.value = Array.from({ length: 8 }, () => V(0, 0, -10))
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
  let next = 0
  return {
    splash({ x, z }, time) {
      uniforms.wakes.value[next].set(x, z, time)
      next = (next + 1) % uniforms.wakes.value.length
    },
    update(time, quality) {
      if (time < uniforms.time.value) for (const wake of uniforms.wakes.value) wake.z = -10
      uniforms.time.value = time
      high = quality === 2
    },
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
function plants(scene, groundMesh, wind) {
  const focus = { value: V() }
  const r = rng(224),
    trees = [[], [], []],
    aspens = [],
    rocks = [],
    bushes = []
  const dummy = new T.Object3D()
  const cactus = [],
    pillars = []
  for (let i = 0; i < 44500; i++) {
    const x = (r() - 0.5) * (i < 6900 ? 890 : i < 22700 ? 2010 : 2820),
      z = (r() - 0.5) * (i < 6900 ? 890 : i < 22700 ? 2010 : 2820),
      y = height(x, z)
    const d = roadDistance(x, z)
    if (y < 0.2 || d < 5.4 || Math.hypot(x, z) < 18 || Math.hypot(x, z) > radius + 100) continue
    if (i >= 22700 && Math.max(Math.abs(x), Math.abs(z)) < 1005) continue
    if (villages.some((v) => Math.abs(x - v.x) < 28 && Math.abs(z - v.z) < 28)) continue
    if (Math.abs(x) < 21 && z > 0 && z < 35) continue
    const patch = noise(x / 52 + 3, z / 52 - 6) + 0.33 * noise(x / 12, z / 12)
    const biome = biomeAt(x, z)
    if (biome.mesa > 0.26 && noise(x * 5, z * 5) < biome.mesa) {
      if (d > 33 && patch > 0.8 && r() < 0.21) pillars.push([x, y, z, 7 + r() * 19])
      else if (r() < 0.29) cactus.push([x, y, z, 1.1 + r() * 3.6])
      else if (r() < 0.39) rocks.push([x, y, z, 0.36 + r() ** 3 * 3.9])
      else if (r() < 0.28) bushes.push([x, y, z, 0.42 + r() * 0.8])
      continue
    }
    if (r() < 0.21) {
      rocks.push([x, y, z, (0.28 + r() ** 3 * 3.1) * (y > 18 ? 1.9 : 1)])
    } else if (patch > 0.62 && r() < 0.87 && !(x < 0 && x > -70 && z < 0 && z > -50)) {
      const h = (6 + 17 * r()) * (0.64 + 0.35 * patch)
      if (biome.grove > 0.5 || biome.marsh > 0.5)
        aspens.push([x, y, z, h * (biome.grove > 0.5 ? 0.95 : 0.63)])
      else if (biome.alpine < 0.42 && y < 31 && noise(x / 38 - 7, z / 44) > 0.58 && i % 3 !== 0)
        aspens.push([x, y, z, h * 0.78])
      else trees[i % 3].push([x, y, z, h])
    } else if (r() < 0.29) bushes.push([x, y, z, 0.35 + r() * 0.9])
  }
  for (const [x, z, h] of [
    [-19, -14, 8],
    [-24, -12, 13],
    [13, -18, 11],
    [19, -13, 15],
    [7, -24, 9],
    [-35, -44, 13],
    [6, -54, 12],
  ])
    trees[0].push([x, height(x, z), z, h])
  for (const [x, z, h] of [
    [-17, -8, 9],
    [-14, -5, 7],
    [-25, 0, 10],
    [-29, -13, 9],
    [-18, -52, 13],
    [10, -26, 7],
    [-39, -24, 8],
    [17, 8, 11],
    [19, 11, 13],
  ])
    aspens.push([x, height(x, z), z, h])
  // Orchards and shelter belts line the village approaches. Keep both ends
  // of the street clear, including on the two east-west passes.
  const orchard = rng(181)
  for (const v of villages) {
    if (v.biome === 'mesa') continue
    for (let i = 0; i < (v.biome === 'grove' ? 112 : 57); i++) {
      const side = (i % 2 ? 1 : -1) * (22 + orchard() ** 1.5 * 94)
      const along = orchard() * 188 - 94
      const x = v.x + Math.cos(v.angle) * side + Math.sin(v.angle) * along
      const z = v.z - Math.sin(v.angle) * side + Math.cos(v.angle) * along
      const y = height(x, z)
      if (y < 0.24 || roadDistance(x, z) < 9) continue
      const h = 7 + orchard() * 9
      if (v.biome === 'alpine') trees[i % 3].push([x, y, z, h])
      else if (i % 4 === 0) bushes.push([x, y, z, h * 0.09])
      else aspens.push([x, y, z, h * (v.biome === 'grove' ? 1 : 0.66)])
    }
  }
  function clearing([x, , z]) {
    return (
      roadDistance(x, z) > 5.5 &&
      !markets.some((m) => Math.abs(m.x - x) < 12 && Math.abs(m.z - z) < 12) &&
      !buildings.some((o) => Math.abs(x - o.x) < o.r + 1.8 && Math.abs(z - o.z) < o.r + 1.8)
    )
  }
  badlands(
    scene,
    pillars.filter(clearing),
    cactus.filter(clearing),
    maps.stone,
    groundMesh.userData.shade,
  )
  for (let i = 0; i < 3; i++) {
    const list = trees[i].filter(clearing)
    for (const [x, , z, h] of list) groundMesh.userData.shade(x, z, 3 + h * 0.39, 0.66)
    const mesh = new T.InstancedMesh(
      new T.PlaneGeometry(0.62, 1, 1, 3).translate(0, 0.5, 0),
      new T.MeshLambertMaterial({ map: spruce(i + 100), side: T.DoubleSide, alphaTest: 0.42 }),
      list.length * 3,
    )
    // Cull only trees between the camera and the player's deck.
    mesh.material.onBeforeCompile = (shader) => {
      windAndClearance(shader, wind, focus)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal*=faceDirection;',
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
    sceneryBatches(scene, mesh)
  }
  woodland(
    scene,
    aspens.filter(clearing),
    bushes.filter(clearing),
    groundMesh.userData.shade,
    wind,
    focus,
  )
  for (let i = 0; i < 2100; i++) {
    const x = (r() - 0.5) * 106,
      z = (r() - 0.5) * 108,
      y = height(x, z)
    if (y > 0.2 && Math.abs(x - road(z)) > 1.1) rocks.push([x, y, z, 0.035 + 0.24 * r() ** 4])
  }
  {
    const list = rocks.filter((v) => v[3] < 0.3 || clearing(v))
    const mat = new T.MeshLambertMaterial({ flatShading: true, map: maps.stone })
    const mesh = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), mat, list.length)
    list.forEach(([x, y, z, h], i) => {
      if (h > 0.7) groundMesh.userData.shade(x, z, 1.5 + h * 1.8, 0.65)
      dummy.position.set(x, y, z)
      dummy.scale.set(h, h * (0.45 + 0.64 * r()), h * 0.8)
      dummy.rotation.set(r(), r() * 6, r())
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(
        i,
        color(0xffffff)
          .lerp(color(0xff8c5b), biomeAt(x, z).mesa)
          .multiplyScalar(1.4 + r() * 2.8),
      )
    })
    sceneryBatches(scene, mesh)
  }
  return focus.value
}

function fences(scene) {
  const dummy = new T.Object3D()
  const items = []
  function beam(x, y, z, w, h, d, a = 0, c = 0x624534, rot = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(0, a, rot)
    dummy.updateMatrix()
    items.push([dummy.matrix.clone(), color(c)])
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
  const light = atmosphere(scene, maps)
  const groundMesh = ground(scene, light)
  const showers = precipitation(scene)
  const wind = {
    time: light.uniforms.skyTime,
    strength: light.uniforms.breeze,
    frost: light.uniforms.frost,
  }
  const treeFocus = plants(scene, groundMesh, wind)
  const groves = scene.children.filter((o) => o.userData.grove)
  const airships = airFleet(scene)
  const waves = water(scene, groundMesh, light),
    grass = meadow(scene, wind, treeFocus)
  fences(scene)
  return {
    groundMesh,
    contact: groundMesh.userData.contact,
    splash: waves.splash,
    update(p, t, settings, climate, camera, inside) {
      if (!scene.environment && maps.sky.image) illuminate()
      for (const [j, g] of airships.entries()) {
        g.position.x = g.userData.origin + Math.sin(t * 0.025 + j) * 47
        g.position.y = 64 + j * 16 + Math.sin(t * 0.23 + j) * 1.6
      }
      light.update(treeFocus.set(p.x, height(p.x, p.z) + 4, p.z), t, climate)
      for (const batch of groves) {
        const { center, radius } = batch.boundingSphere
        batch.visible =
          Math.hypot(center.x - p.x, center.z - p.z) < radius + Math.min(960, 1.65 / scene.fog.density)
      }
      groundMesh.userData.focus(p.x, p.z)
      showers(camera, p, inside, t, settings.quality, climate)
      waves.update(t, settings.quality)
      grass(p, settings.quality)
    },
  }
}
