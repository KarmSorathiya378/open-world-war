import * as T from 'three'
import { driftField, footprints, trackSpan } from './winter.js'
import { gulls } from './wildlife.js'
import { meadow } from './meadow.js'
import { woodland, sceneryBatches } from './woodland.js'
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
// Hand-shaped dabs on a repeating tile. Layer three different
// stroke sizes so paths, broad slopes and nearby foliage can share the pattern.
function brushMap() {
  const size = 512,
    canvas = document.createElement('canvas'),
    r = rng(846)
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  c.fillStyle = '#808080'
  c.fillRect(0, 0, size, size)
  for (let scale = 0; scale < 3; scale++) {
    for (let i = 0; i < [320, 1150, 2400][scale]; i++) {
      const x = r() * size,
        y = r() * size,
        a = r() * 0.93 - 0.4
      const w = [75, 24, 8][scale] * (0.3 + r()),
        h = w * (0.08 + r() * 0.29)
      const b = 55 + 140 * r()
      c.fillStyle = 'rgba(' + b + ',' + b + ',' + b + ',' + [0.64, 0.47, 0.33][scale] + ')'
      for (const dx of [0, x < size / 2 ? size : -size])
        for (const dy of [0, y < size / 2 ? size : -size]) {
          if (
            (dx && Math.abs(x + dx - size / 2) > size / 2 + w) ||
            (dy && Math.abs(y + dy - size / 2) > size / 2 + w)
          )
            continue
          c.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x + dx, y + dy)
          c.beginPath()
          c.moveTo(-w, 0)
          c.lineTo(-w * 0.35, -h)
          c.lineTo(w, -h * 0.6)
          c.lineTo(0.62 * w, 0)
          c.lineTo(w * 0.83, h * 0.25)
          c.lineTo(-w * 0.74, h)
          c.fill()
        }
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.wrapT = tex.wrapS = T.RepeatWrapping
  tex.anisotropy = 2
  return tex
}
function ground(scene, light, atlas) {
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
    const c = color('#ada05f')
      .lerp(color('#667345'), forest)
      .lerp(color('#47613b'), v * 0.55)
    c.lerp(color('#a16c3d'), grove * 0.81)
      .lerp(color('#466e56'), marsh * 0.81)
      .lerp(color('#ba7953'), mesa)
      .lerp(color('#809498'), alpine)
    c.multiplyScalar(0.59 + 0.54 * noise(x / 14, z / 14) + 0.19 * v)
    c.lerp(color('#b49162'), Math.max(path, 1 - ease(0.25, 2.3, y)))
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('region', new T.BufferAttribute(regions, 3))
  geo.computeVertexNormals()
  const rivals = [new T.Vector4(), new T.Vector4()]
  const hull = new T.Vector4()
  const feet = Array.from({ length: 4 }, () => new T.Vector3())
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: brushMap(),
    roughness: 0.91,
    envMapIntensity: 0.65,
  })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, light.uniforms)
    s.uniforms.treads = { value: atlas.texture }
    s.uniforms.trackOrigin = { value: atlas.origin }
    s.uniforms.rivals = { value: rivals }
    s.uniforms.hull = { value: hull }
    s.uniforms.feet = { value: feet }
    s.uniforms.dirt = { value: maps.dirt }
    s.uniforms.stone = { value: maps.stone }
    s.uniforms.grassN = { value: maps.grassNormal }
    s.uniforms.dirtN = { value: maps.dirtNormal }
    s.uniforms.rockN = { value: maps.rockNormal }
    s.vertexShader =
      driftField +
      'uniform float frost; varying float driftTop; attribute vec3 region; varying vec3 district; attribute float shade; varying float vShade;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         district=region; vShade=shade;
         float bend=13.*sin(position.z/26.)+17.*sin(position.z/84.)-4.*sin(position.z/10.);
         bend=bend*(1.-smoothstep(795.,860.,abs(position.z)))-14.*(1.-smoothstep(13.,52.,abs(position.z-666.)));
         float roadEdge=min(abs(position.x-bend),region.x);
         float field=drift(position.xz*.29);
         float edgeDist=abs(roadEdge-6.7+field);
         driftTop=(1.-smoothstep(.65,3.2,edgeDist))*max(frost,region.y)*smoothstep(.45,2.,position.y);
         transformed.y+=driftTop*(.26+.68*field);
        `,
      )
    s.fragmentShader =
      driftField +
      'uniform vec2 trackOrigin; uniform sampler2D treads; varying float driftTop; uniform vec3 sunlight; uniform float dusk,day; varying vec3 district; uniform sampler2D vapor; uniform float skyTime, cloud, wet, frost; varying float vShade; uniform vec4 rivals[2]; uniform vec4 hull; uniform vec3 feet[4]; uniform sampler2D dirt, stone,grassN,dirtN,rockN;\n' +
      s.fragmentShader
        // Hardware depth comparisons estimate separation from the closest blocker.
        .replace(
          '#include <shadowmap_pars_fragment>',
          T.ShaderChunk.shadowmap_pars_fragment.replace(
            'float radius = shadowRadius * texelSize.x;',
            `float separation=0.;
          separation+=1.-texture(shadowMap,shadowCoord.xyz-vec3(0.,0.,.01));
          separation+=1.-texture(shadowMap,shadowCoord.xyz-vec3(0.,0.,.04));
          separation+=1.-texture(shadowMap,shadowCoord.xyz-vec3(0.,0.,.095));
          float radius = (.68+separation*.82)*shadowRadius*texelSize.x;`,
          ),
        )
        .replace(
          '#include <map_fragment>',
          `
    vec2 st=vMapUv;
    float paint=texture2D(map,st*.065).r;
    float stroke=texture2D(map,st.yx*.227).r;
    vec3 grass=vec3(paint*.24);
    vec3 earth=texture2D(dirt,st*.083).rgb;
    vec3 stoneCol=texture2D(stone,st*.07).rgb;
    float roadX=13.*sin(st.y/26.)+17.*sin(st.y/84.)-4.*sin(st.y/10.);
    roadX=roadX*(1.-smoothstep(795.,860.,abs(st.y)))-14.*(1.-smoothstep(13.,52.,abs(st.y-666.)));
    float edge=min(abs(st.x-roadX),district.x)+paint*1.28+sin(st.y*.57+sin(st.x))*.23;
    float tracks=smoothstep(.18,.68,abs(edge-2.1));
    float path=1.-smoothstep(3.4,5.0,edge);
    vec3 slope = inverseTransformDirection(normalize(vNormal),viewMatrix);
    float rocky = smoothstep(.21,.31,1.-slope.y+paint*.175);
    vec3 world = cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;
    vec3 weights = pow(abs(slope),vec3(4.));
    weights /= dot(weights,vec3(1.));
    stoneCol = stoneCol*weights.y + texture2D(stone,world.zy*.074).rgb*weights.x
        + texture2D(stone,world.xy*.074).rgb*weights.z;
    float fleck=texture2D(map, st*.38).g;
    diffuseColor.rgb*=.52+.44*paint+.22*stroke+earth.r*.28+fleck*.39;
    diffuseColor.rgb*=mix(vec3(.77,.73,.64),vec3(1.15,1.13,1.04),smoothstep(.02,.34,paint+fleck*.42));
    `,
        )
        .replace(
          '#include <color_fragment>',
          `
    diffuseColor.rgb*=mix(vColor.rgb,mix(vec3(.26,.163,.091),earth*1.68,.54)*(.61+tracks*.43),1.-smoothstep(3.2,5.17,edge));
    float deposit=world.y+2.8*sin(st.x*.07+sin(st.y*.09))+.9*sin(st.y*.18)+stoneCol.r*4.;
    float layers=sin(deposit*.79+sin(deposit*.42)*1.8);
    vec3 sandstone=mix(vec3(.351,.032,.029),vec3(.92,.25,.071),.37+.27*layers+.08*sin(deposit*2.7));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.057,.065,.074)+stoneCol*.68+paint*.066,sandstone,district.z),rocky);
    float shade=.83+.12*sin(st.x*.032+sin(st.y*.048))*sin(st.y*.053+st.x*.034);
    float bank = 1.-smoothstep(.05,2.1,world.y+grass.r*.95);
    vec3 gravel = vec3(.57,.45,.31)*(.54+stroke*.52+earth.r*.79);
    diffuseColor.rgb = mix(diffuseColor.rgb, gravel, bank);
    diffuseColor.rgb *= .55+.45*smoothstep(0.,.53,world.y+earth.r*.62);
    // Dark wheel ruts hold water longer. Snow collects on gentle slopes above the shoreline.
    float pool = wet*(1.-tracks)*smoothstep(.93,1.,slope.y)*path*(1.-smoothstep(.15,.36,earth.r));
    diffuseColor.rgb *= 1.-wet*.28-pool*.25;
    float snow = max(frost, district.y*(.65+.42*smoothstep(14.,66.,world.y)));
    float powder = smoothstep(.38,1.02,snow+slope.y-.96+grass.r*.57+earth.r*.38-.16*path);
    powder *= smoothstep(.08,.65,world.y)*smoothstep(.0,.44,snow);
    powder *= 1.-(1.-smoothstep(2.9,5.,edge))*(.08+.33*(1.-tracks));
    float lumpy=drift(st*.29);
    float icy=smoothstep(.49,.71,lumpy+.17*stroke)*path*snow*(1.-rocky);
    vec3 powderColor=mix(vec3(.49,.66,.92),vec3(1.,.96,.99),.14+lumpy*.81);
    diffuseColor.rgb=mix(diffuseColor.rgb,powderColor,powder);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.36,.52),icy*.78);
    vec2 bootUV=(st-trackOrigin)/${trackSpan}.;
    vec4 tread=texture2D(treads,bootUV);
    float locality=1.-smoothstep(.47,.5,max(abs(bootUV.x-.5),abs(bootUV.y-.5)));
    float compression=tread.b*locality*powder;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.37,.53,.74),compression);
    float clouds=texture2D(vapor,st*.00145+vec2(-.0021,.0008)*skyTime).r;
    shade *= 1.-(.2+.17*cloud)*smoothstep(.39,.71,clouds);
    diffuseColor.rgb *= shade*mix(vec3(.18,.25,.37),vec3(1.),vShade);
    // Local contact occlusion follows the suspension, even beyond the shadow map.
    // Soft contact under the nearest two opponents even with shadows disabled.
    float contactShade=0.;
    for(int j=0;j<2;j++){
      vec2 delta=st-rivals[j].xy;
      float rr=dot(delta,delta);
      if(rivals[j].z>0. && rr<260.) {
        float mask=exp(-rr*.078*rivals[j].z)*rivals[j].w;
        contactShade=max(contactShade,mask);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.17,.29,.5),mask);
      }
    }
    vec2 center = st-hull.xy;
    if (hull.z>0. && dot(center,center)<225.) {
      float under = exp(-dot(center,center)*.083/hull.z);
      float occlusion = under*hull.w;
      for (int i=0; i<4; i++) {
        vec2 delta=st-feet[i].xy;
        float r2=dot(delta,delta);
        occlusion += feet[i].z*(.38*exp(-r2*.59)+.38*exp(-r2*1.65));
      }
      // Project the low-cost cabin shadow away from the sun on unshadowed hardware.
      #ifndef USE_SHADOWMAP
        vec2 penumbra=center+sunlight.xz*min(10.,4./max(.3,sunlight.y));
        occlusion+=.50*day*(1.-cloud)*exp(-dot(penumbra,penumbra)*.046/hull.z);
      #endif
      contactShade=max(contactShade,min(1.,occlusion));
      diffuseColor.rgb *= mix(vec3(1.),vec3(.17,.29,.50),contactShade);
    }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          roughnessFactor=mix(mix(roughnessFactor-.32*wet,.2,pool),.9,powder);
          roughnessFactor=mix(roughnessFactor,.2,icy);
        `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec3 fine=mix(texture2D(grassN,st*.099).xyz,texture2D(dirtN,st*.083).xyz,path);
    fine=mix(fine,texture2D(rockN,st*.07).xyz,rocky)*2.-1.;
    float strength=mix(.26,.062,smoothstep(18.,110.,length(vViewPosition)));
    vec2 grain=texture2D(grassN,st*.84).xy-.5;
    vec2 dent=(tread.rg*2.-1.)*compression*1.35;
    vec2 bump=fine.xy*strength*(1.-.86*pool-.42*powder)+grain*powder*.29+dent;
    normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y)*(1.-.92*icy));
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      outgoingLight *= mix(vec3(1.),vec3(.52,.65,.84),contactShade);
      float wrap=smoothstep(-.4,.36,dot(slope,sunlight));
      float back=smoothstep(-.35,.85,dot(normalize(world-cameraPosition),sunlight));
      outgoingLight+=vec3(1.,.23,.14)*driftTop*(.07+.5*dusk)*day*(.35+wrap)*(.18+back);
      #include <opaque_fragment>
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
  g.userData.contact = (rig, rigs, p) => {
    let near = 150,
      far = 150
    for (const other of rigs.values()) {
      if (other === rig || !other.root.visible) continue
      const { x, z } = other.body.position
      const r = Math.hypot(x - p.x, z - p.z)
      if (r >= far) continue
      if (r < near) {
        rivals[1].copy(rivals[0])
        far = near
        near = r
        rivals[0].set(x, z, 1 / other.body.scale.x ** 2, 0.62 * (1 - ease(112, 150, r)))
      } else {
        far = r
        rivals[1].set(x, z, 1 / other.body.scale.x ** 2, 0.62 * (1 - ease(112, 150, r)))
      }
    }
    if (near === 150) rivals[0].z = 0
    if (far === 150) rivals[1].z = 0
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
  let lastReach = 0,
    lastHeading
  const view = new T.Vector3()
  g.userData.focus = (x, z, camera, fog) => {
    camera.getWorldDirection(view)
    const heading = Math.round((Math.atan2(view.x, view.z) * 8) / Math.PI)
    // Include the full corner of a tile, the boom and the distance between
    // updates. The remaining terrain is over 99% fogged or behind the lens.
    const reach = Math.ceil(2.25 / fog / 100) * 100 + 210
    if (Math.hypot(x - lastX, z - lastZ) < 28 && lastReach === reach && lastHeading === heading) return
    lastReach = reach
    lastHeading = heading
    lastX = x
    lastZ = z
    let n = 0
    for (let j = 0; j < count; j++)
      for (let i = 0; i < count; i++) {
        const dx = (i + 0.5 - count / 2) * tile - x,
          dz = (j + 0.5 - count / 2) * tile - z
        const r = Math.hypot(dx, dz)
        if (r > reach || dx * view.x + dz * view.z < -235 - 0.39 * r) continue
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
    name: 'WindwardLake',
    uniforms: {
      ...Reflector.ReflectorShader.uniforms,
      time: { value: 0 },

      ripple: { value: null },
      useMirror: { value: false },
      wakes: { value: [] },
    },
    vertexShader: `
 uniform mat4 textureMatrix;
 uniform float time,breeze,frost;
 varying vec2 slope;
 varying vec4 projection;
 varying vec3 w;
 varying float depth;
 void main(){
   depth=-position.z;
   vec4 local=vec4(position.xy,0.,1.);
   // The lake mesh shares the ground grid. Roll long swells across it,
   // damping both displacement and gradient to zero at the waterline.
   vec2 p=vec2(position.x,-position.y);
   vec2 a=vec2(.31,.18), b=vec2(-.14,.51);
   vec2 phase=vec2(dot(p,a),dot(p,b))-time*vec2(1.28,1.67);
   vec2 amp=vec2(.18,.087)*smoothstep(.02,1.8,depth)*(.63+1.84*breeze);
   amp*=1.-max(smoothstep(.33,.85,frost),smoothstep(410.,530.,p.y));
   local.z=dot(sin(phase),amp);
   slope=-(a*cos(phase.x)*amp.x+b*cos(phase.y)*amp.y);
   projection=textureMatrix*local;
   w=(modelMatrix*local).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }
 `,
    fragmentShader: `
 varying vec2 slope;
 uniform float time;uniform sampler2D ripple,tDiffuse;
 uniform bool useMirror;
 uniform vec3 sunlight;
 uniform float dusk,day,cloud,rain,breeze,hazeDensity,frost;
 ${driftField}
 float fracture(vec2 q) {
    vec2 cell=floor(q),f=fract(q);
    float a=10.,b=10.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 offset=vec2(float(i),float(j));
      vec2 v=offset+vec2(driftHash(cell+offset),driftHash(cell+offset+6.2))-f;
      float d=dot(v,v);
      b=min(b,max(d,a));
      a=min(a,d);
    }
    return 1.-smoothstep(.002,.009+min(.022,fwidth(b-a)),b-a);
 }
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
 wave=wave*(.78+.85*breeze)+slope;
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
 float ice=max(smoothstep(.33,.85,frost),smoothstep(410.,530.,-w.z));
 wave=mix(wave,(texture2D(ripple,uv*.047).xy-.5)*.028,ice);
 vec3 n=normalize(vec3(wave.x,1.,wave.y));
 vec3 v=normalize(w-cameraPosition);
 vec3 r=reflect(v,n);
 float crest=smoothstep(.001,.17,w.y+.73*swell.x+.44*detail.x);
 float f=.081+.32*pow(1.-clamp(dot(-v,n),.0,1.),3.);
 vec3 shallows=mix(vec3(.034,.89,.63),vec3(.003,.48,.56),smoothstep(.0,1.65,depth));
 vec3 bed=mix(shallows,vec3(.001,.08,.275),smoothstep(.72,3.25,depth+detail.x*.57));
 bed+=vec3(.0,.174,.164)*crest;
 vec3 reflection=mix(vec3(.15,.65,1.),vec3(.01,.21,.79),smoothstep(.1,.7,r.y));
 reflection=mix(reflection,vec3(1.,.34,.22),dusk);
 bed*=mix(vec3(1.),vec3(.88,.61,.69),dusk);
 vec3 lightLevel=mix(vec3(.045,.09,.195),vec3(1.),day)*(1.-.66*cloud);
 bed*=lightLevel;
 reflection=mix(reflection,vec3(.43,.54,.61),cloud)*lightLevel;
 if(useMirror && projection.w>0.){
    vec2 st=projection.xy/projection.w+wave*vec2(.056,.097);
    vec2 edge=smoothstep(vec2(.0),vec2(.04),min(st,1.-st));
    vec3 image=texture2D(tDiffuse,clamp(st,.001,.999)).rgb;
    reflection=mix(reflection,min(image,vec3(2.2))*vec3(.74,.87,.96),edge.x*edge.y);
    f=min(.71,f+.12);
 }
 vec3 c=mix(bed,reflection,f);
 float gleam=clamp(dot(r,sunlight),0.,1.);
 vec3 beam=mix(vec3(.32,.6,1.),mix(vec3(1.,.94,.78),vec3(1.,.56,.23),dusk),day);
 c+=beam*(1.-cloud)*smoothstep(0.,.13,sunlight.y)*(.24*pow(gleam,22.)+3.7*pow(gleam,470.));
 c+=spray*lightLevel*vec3(.56,.74,.83);
 // Split the surf into a bright lip and broken bands that wash up the beach.
 float wash=depth+.065*sin(phase)+.21*detail.x+.28*swell.y;
 float runup=.23+.114*sin(dot(uv,vec2(.72,.4))-time*1.74);
 float foam=1.-smoothstep(.06,.16,wash);
 foam+=1.-smoothstep(.013,.06,abs(wash-runup));
 foam+=(1.-smoothstep(.017,.067,abs(wash-.49-runup)))*smoothstep(-.046,.04,detail.y+swell.x);
 float ribbons=sin(uv.x*.81+uv.y*3.9+time*1.4+sin(uv.x*.64+time)+detail.x*5.);
 float sparkle=smoothstep(.90,.995,ribbons)*smoothstep(.001,.085,swell.x+detail.x)*(.31+.69*crest);
 float chop=sin(uv.x*.7+uv.y*1.81+time+2.*sin(uv.x*.39)+swell.x*11.);
 sparkle+=smoothstep(.963,.995,chop)*smoothstep(.028,.152,slope.x+detail.y);
 foam+=sparkle*(1.-smoothstep(91.,210.,dist));
 foam+=smoothstep(.31,.54,w.y+.73*swell.x)*breeze;
 c=mix(c,lightLevel*vec3(.81,1.,1.),clamp(foam,0.,1.));
 c+=sparkle*beam*pow(gleam,6.)*2.4*(1.-cloud);

 if(ice>.0) {
   float dust=drift(uv*.13);
   float vein=fracture(uv*.12+.14*dust+.025*drift(uv*1.85));
   float mirror=.29+.67*pow(1.-clamp(-dot(n,v),0.,1.),2.2);
   vec3 blue=mix(vec3(.04,.19,.31)*lightLevel,reflection,mirror);
   blue+=lightLevel*vec3(.57,.82,.96)*vein*smoothstep(.31,.72,dust);
   c=mix(c,mix(blue,lightLevel*vec3(.69,.81,.99),smoothstep(.56,.76,dust)),ice);
 }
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
  const patches = new Map()
  const frustum = new T.Frustum(),
    vp = new T.Matrix4()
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
    if (pos.getY(a) < 0.4 || pos.getY(b) < 0.4 || pos.getY(c) < 0.4) {
      const x = Math.floor(pos.getX(a) / 128),
        z = Math.floor(pos.getZ(a) / 128),
        key = x * 4096 + z
      // Bounds include a full grid cell beyond each patch plus wave height.
      if (!patches.has(key))
        patches.set(key, {
          sphere: new T.Sphere(V(128 * x + 64, 0, 128 * z + 64), 97),
          indices: [],
          visible: false,
        })
      patches.get(key).indices.push(vertex(a), vertex(b), vertex(c))
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  for (const patch of patches.values()) for (const i of patch.indices) ids.push(i)
  geo.setIndex(ids)
  const index = geo.index
  index.setUsage(T.DynamicDrawUsage)
  // One reflector for all lakes. Compact only the visible patches when
  // the set changes. Dry views skip both the water and its reflection pass.
  function visibleWater(camera) {
    frustum.setFromProjectionMatrix(
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    let dirty = false
    for (const patch of patches.values()) {
      const visible =
        frustum.intersectsSphere(patch.sphere) &&
        camera.position.distanceTo(patch.sphere.center) < 97 + 2.35 / scene.fog.density
      if (visible !== patch.visible) dirty = true
      patch.visible = visible
    }
    if (!dirty && geo.drawRange.count !== Infinity) return
    let len = 0
    for (const patch of patches.values())
      if (patch.visible) {
        index.array.set(patch.indices, len)
        len += patch.indices.length
      }
    lake.visible = len > 0
    geo.setDrawRange(0, len)
    index.clearUpdateRanges()
    if (len) {
      index.addUpdateRange(0, len)
      index.needsUpdate = true
    }
  }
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
    update(time, quality, camera) {
      visibleWater(camera)
      if (time < uniforms.time.value) for (const wake of uniforms.wakes.value) wake.z = -10
      uniforms.time.value = time
      high = quality === 2
    },
  }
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
  woodland(
    scene,
    aspens.filter(clearing),
    bushes.filter(clearing),
    trees.map((list) => list.filter(clearing)),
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
    const mat = new T.MeshLambertMaterial({ flatShading: true })
    // The dense loose gravel at Copperwind is a single batch. Reserve the
    // full silhouette and shadow pass for boulders large enough to read.
    const mesh = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), mat, list.length)
    const gravel = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat, list.length)
    gravel.count = mesh.count = 0
    gravel.receiveShadow = true
    gravel.userData.simple = new T.OctahedronGeometry(1)
    gravel.userData.detailed = gravel.geometry
    scene.add(gravel)
    scene.userData.gravel = gravel
    list.forEach(([x, y, z, h]) => {
      const batch = h < 0.3 ? gravel : mesh
      const i = batch.count++
      if (h > 0.7) groundMesh.userData.shade(x, z, 1.5 + h * 1.8, 0.65)
      dummy.position.set(x, y, z)
      dummy.scale.set(h, h * (0.45 + 0.64 * r()), h * 0.8)
      dummy.rotation.set(r(), r() * 6, r())
      dummy.updateMatrix()
      batch.setMatrixAt(i, dummy.matrix)
      batch.setColorAt(
        i,
        color(0x746d61)
          .lerp(color(0xb44827), biomeAt(x, z).mesa)
          .multiplyScalar(0.82 + r() * 0.94),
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
    [-275, -178],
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
      const c = color((v > 0.25 && v < 0.3) || v > 0.93 ? 0xfcc063 : k % 2 ? 0xfa4915 : 0xffe697)
      colors.push(c.r, c.g, c.b)
    }
    dome.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const balloon = new T.Mesh(dome, new T.MeshLambertMaterial({ vertexColors: true }))
    balloon.scale.set(8.2, 10.3, 8.2)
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
  // Capture the very same sun, clouds and sky in linear HDR for specular and diffuse IBL.
  const vault = new T.Scene()
  const shell = new T.Mesh(light.sky.geometry, light.sky.material)
  shell.rotation.copy(light.sky.rotation)
  vault.add(shell)
  let probe,
    lastSky = '',
    fallback
  function skyLight(renderer, quality, climate) {
    if (!fallback && maps.sky.image) {
      illuminate()
      fallback = scene.environment
    }
    if (quality !== 2 || !renderer.extensions.has('EXT_color_buffer_float')) {
      if (fallback) scene.environment = fallback
      return
    }
    const key = Math.round(climate.hour * 3) + '/' + Math.round(climate.cloud * 8)
    probe ??= new T.CubeCamera(0.1, 3700, new T.WebGLCubeRenderTarget(64, { type: T.HalfFloatType }))
    if (key !== lastSky) {
      probe.update(renderer, vault)
      lastSky = key
    }
    scene.environment = probe.renderTarget.texture
    scene.environmentRotation.y = 0
  }
  const prints = footprints(scene)
  const groundMesh = ground(scene, light, prints.atlas)
  const showers = precipitation(scene)
  const wind = {
    time: light.uniforms.skyTime,
    strength: light.uniforms.breeze,
    frost: light.uniforms.frost,
  }
  const treeFocus = plants(scene, groundMesh, wind)
  const groves = scene.children.filter((o) => o.userData.grove)
  const airships = airFleet(scene)
  const birds = gulls(scene)
  const waves = water(scene, groundMesh, light),
    grass = meadow(scene, wind, treeFocus)
  fences(scene)
  return {
    groundMesh,
    prints,
    sky: light,
    skyLight,
    contact: groundMesh.userData.contact,
    splash: waves.splash,
    update(p, t, settings, climate, camera, inside) {
      scene.environmentRotation.y = 2.2
      for (const [j, g] of airships.entries()) {
        g.position.x = g.userData.origin + Math.sin(t * 0.025 + j) * 47
        g.position.y = 82 + j * 16 + Math.sin(t * 0.23 + j) * 1.6
      }
      light.update(treeFocus.set(p.x, height(p.x, p.z) + 4, p.z), t, climate, settings.quality)
      for (const batch of groves) {
        const { center, radius } = batch.boundingSphere
        const distance = Math.hypot(center.x - p.x, center.z - p.z) - radius
        batch.visible = distance < Math.min([320, 670, 960][settings.quality], 1.65 / scene.fog.density)
        const lod = batch.userData.lod
        if (lod && batch.visible)
          batch.geometry = distance < [0, 100, 170][settings.quality] ? lod.near : lod.far
      }
      const gravel = scene.userData.gravel
      gravel.geometry = settings.quality === 0 ? gravel.userData.simple : gravel.userData.detailed
      gravel.visible = Math.hypot(p.x, p.z) < 220
      groundMesh.userData.focus(p.x, p.z, camera, scene.fog.density)
      birds(t, climate, settings.quality)
      showers(camera, p, inside, t, settings.quality, climate)
      prints.update(p, t, climate, settings.quality)
      waves.update(t, settings.quality, camera)
      grass(p, settings.quality)
    },
  }
}
