import * as T from 'three'
import { cloudBank } from './clouds.js'
import { ease, noise, rng, mix, radius } from './land.js'

// Make one repeatable cloud field. Wrap each octave at its own lattice boundary.
function cloudMap() {
  const size = 256
  const data = new Float32Array(size * size)
  const random = rng(718)
  for (let n = 4; n <= 128; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, random)
    const sample = (x, y) => grid[(x % n) + (y % n) * n]
    for (let i = 0; i < data.length; i++) {
      const x = ((i % size) * n) / size,
        y = (Math.floor(i / size) * n) / size
      const a = Math.floor(x),
        b = Math.floor(y)
      const f = ease(a, a + 1, x)
      data[i] +=
        mix(
          mix(sample(a, b), sample(a + 1, b), f),
          mix(sample(a, b + 1), sample(a + 1, b + 1), f),
          ease(b, b + 1, y),
        ) * Math.pow(4 / n, 0.85)
    }
  }
  const tex = new T.DataTexture(
    Uint8Array.from(data, (x) => T.MathUtils.clamp((x - 0.58) * 228, 0, 255)),
    size,
    size,
    T.RedFormat,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}

const up = new T.Vector3(0, 1, 0)
const tint = new T.Color()
export function atmosphere(scene, maps) {
  scene.fog = new T.FogExp2(0xbcd7e6, 0.00166)
  const solar = new T.Vector3(),
    lunar = new T.Vector3()
  const uniforms = {
    solar: { value: solar },
    lunar: { value: lunar },
    sunlight: { value: new T.Vector3() },
    day: { value: 1 },
    dusk: { value: 0 },
    cloud: { value: 0 },
    rain: { value: 0 },
    mistAmount: { value: 0 },
    hazeColor: { value: scene.fog.color },
    hazeDensity: { value: 0 },
    wet: { value: 0 },
    frost: { value: 0 },
    breeze: { value: 0 },
    skyTime: { value: 0 },
    vapor: { value: cloudMap() },
    bank: { value: cloudBank() },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(2960, 48, 36),
    new T.MeshBasicMaterial({ side: T.BackSide, fog: false, toneMapped: false }),
  )
  sky.renderOrder = 5
  sky.rotation.y = 2.2
  sky.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader =
      'varying vec3 skyRay;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       skyRay = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition;`,
      )
    s.fragmentShader =
      `
      varying vec3 skyRay;
      uniform vec3 solar, lunar, hazeColor;
      uniform float day, dusk, cloud, skyTime, mistAmount;
      uniform sampler2D vapor, bank;
    ` +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
  vec3 ray=normalize(skyRay);
  float above=max(.0,ray.y);
  float altitude=smoothstep(.0,.65,above);
  vec3 noon=mix(vec3(.68,.79,.87),vec3(.085,.224,.394),smoothstep(.026,.52,above));
  noon=mix(noon,vec3(.035,.11,.235),smoothstep(.48,.96,above));
  vec3 evening=mix(vec3(1.,.33,.081),vec3(.44,.205,.192),smoothstep(.05,.46,above));
  evening=mix(evening,vec3(.036,.073,.148),smoothstep(.22,.8,above));
  vec3 sky=mix(noon,evening,dusk);
  float sunDist=length(ray-solar);
  vec3 sunTint=mix(vec3(1.,.92,.71),vec3(1.,.48,.135),dusk);
  sky+=sunTint*(.55*exp(-sunDist*3.5)+1.7*exp(-sunDist*23.));
  sky+=vec3(3.5,2.7,1.9)*(1.-smoothstep(.032,.034,sunDist));

  // A sparse star field on the upper hemisphere. Project from below to avoid a seam.
  vec3 night=mix(vec3(.045,.161,.31),vec3(.009,.006,.066),smoothstep(.0,.52,above));
  vec2 grid=ray.xz/(1.+above)*315.;
  vec2 cell=floor(grid);
  vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  vec3 hash=fract((h.xxy+h.yzz)*h.zyx);
  float starDist=length(fract(grid)-.2-.6*hash.xy);
  float radius=.055+hash.z*.06;
  float stars=step(.94,hash.z)*(1.-smoothstep(.0,radius,starDist));
  night+=stars*vec3(.87,.93,1.)*smoothstep(.04,.28,above)*(.82+.18*sin(hash.x*100.+skyTime*2.));

  // The moon follows its own lower arc and lights the lake and the terrain.
  vec3 delta=ray-lunar;
  float moonDist=length(delta);
  vec2 disk=vec2(dot(delta,vec3(lunar.z,0.,-lunar.x)),delta.y)/.027;
  float maria=texture2D(vapor,disk*.19+.5).r;
  vec3 moonColor=vec3(.71,.86,1.);
  night+=moonColor*(.17*exp(-moonDist*10.)+.5*exp(-moonDist*60.));
  night=mix(night,moonColor*(.62+.74*maria),1.-smoothstep(.025,.027,moonDist));
  sky=mix(night,sky,day);

  // Cylindrical coordinates keep cloud silhouettes upright at every bearing.
  // Sample an explicit mip to keep the wrap opposite the meridian invisible.
  vec2 drift=vec2(atan(ray.x,-ray.z)/6.2831853+skyTime*.00094,above);
  float curl=textureLod(vapor,drift*vec2(17.,3.)+vec2(0.,skyTime*.0017),0.).r-.5;
  vec4 puff=textureLod(bank,drift+vec2(.002,.012)*curl,.45);
  vec2 grad=puff.xy*2.-1.;
  float side=dot(solar.xz,vec2(-ray.z,ray.x));
  float light=dot(grad,vec2(side*.63,.72))+.29*puff.z+curl*.33;
  float lightBand=.30*smoothstep(-.42,-.19,light)+.42*smoothstep(-.12,.23,light)+.28*smoothstep(.26,.66,light);
  vec3 shadeTint=mix(vec3(.20,.51,.90),vec3(.39,.115,.42),dusk);
  vec3 sunlit=mix(vec3(1.,.992,.9),vec3(1.45,.53,.58),dusk);
  vec3 billow=mix(shadeTint,sunlit,lightBand);
  billow+=sunTint*.38*smoothstep(.35,.89,grad.y)*(1.-puff.z);
  billow=mix(mix(vec3(.022,.027,.127),vec3(.129,.236,.47),lightBand),billow,day);
  sky=mix(sky,billow,puff.a*(1.-smoothstep(.28,.84,cloud)));
  // Two drifting layers share a tileable density field with the cloud shadows.
  vec2 plane=ray.xz/(above+.085);
  vec2 offset=vec2(-.0021,.0008)*skyTime;
  float density=texture2D(vapor,plane*.083+offset).r;
  density+=.38*(texture2D(vapor,plane*.22+offset*1.8).r-.5);
  float cloudMask=smoothstep(.78,.98,density+cloud*.80)*smoothstep(.11,.56,cloud);
  cloudMask=max(cloudMask,smoothstep(.45,1.,cloud));
  float lining=exp(-min(sunDist,moonDist)*3.)*(1.-cloud*.76);
  float shade=clamp(.69+.24*altitude+.83*(.5-density)-.60*cloud+lining,.048,1.);
  vec3 gray=mix(vec3(.034,.062,.145),mix(vec3(.64,.78,1.),vec3(.98,.58,.46),dusk*(1.-cloud)),day);
  sky=mix(sky,gray*shade,cloudMask);
  sky=mix(sky,hazeColor,clamp(exp(-above*6.)*(.32+.68*mistAmount)+.32*mistAmount+.48*pow(mistAmount,4.),0.,1.));
  diffuseColor.rgb=sky;
`,
      )
  }
  scene.add(sky)
  const hemi = new T.HemisphereLight(0xc1dcff, 0xab927a, 1.42)
  const sun = new T.DirectionalLight(0xffe0ac, 2.75)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 2, far: 220 })
  sun.shadow.normalBias = 0.036
  sun.shadow.bias = -0.00023
  sun.shadow.radius = 2
  scene.add(hemi, sun, sun.target)
  const rim = mountains(maps.stone, uniforms)
  scene.add(rim)
  return {
    uniforms,
    sun,
    sky,
    update(center, time, climate, quality = 2) {
      rim.userData.detail(quality)
      const { phase, day, dusk, mist, cloud, wind } = climate
      for (const key of ['day', 'dusk', 'cloud', 'rain', 'wet', 'frost'])
        uniforms[key].value = climate[key]
      uniforms.breeze.value = wind
      uniforms.skyTime.value = time
      uniforms.mistAmount.value = mist
      const elevation = -Math.cos(phase)
      solar
        .set(Math.sin(phase), 0.76 * elevation, -0.65 * elevation)
        .applyAxisAngle(up, -0.48)
        .normalize()
      lunar.set(Math.sin(phase - 0.83), -0.255 * elevation, -Math.cos(phase - 0.83)).normalize()
      // Change shadow casters at the horizon, where both direct intensities vanish.
      const daytime = elevation >= 0
      uniforms.sunlight.value.copy(daytime ? solar : lunar)
      sun.target.position.copy(center)
      sun.position.copy(center).addScaledVector(uniforms.sunlight.value, 100)
      sky.position.copy(center)
      sun.color.set(daytime ? 0xffecbf : 0x8eceff)
      if (daytime) sun.color.lerp(tint.set(0xff9447), dusk)
      sun.intensity =
        (daytime ? 4.1 + 0.58 * dusk : 1.32) * ease(0, 0.21, Math.abs(elevation)) * (1 - 0.955 * cloud)
      hemi.intensity = mix(0.93, 1.46 - 0.3 * dusk, day) * (1 - 0.26 * cloud)
      hemi.color
        .set(0xc7def6)
        .lerp(tint.set(0xd1bdfe), dusk)
        .lerp(tint.set(0x719be5), 1 - day)
      hemi.groundColor.set(0xaa9479).lerp(tint.set(0x788cd0), 1 - day)
      scene.fog.color
        .set(0xb7ccdc)
        .lerp(tint.set(0xf38994), dusk)
        .lerp(tint.set(0x829dc2), cloud)
        .lerp(tint.set(0xbecad6), mist)
        .lerp(tint.set(0x52637d), climate.rain * climate.rain * 0.79)
        .lerp(tint.set(0x25356e), 1 - day)
      scene.fog.density = 0.00248 + 0.012 * mist * mist + 0.0018 * cloud
      uniforms.hazeDensity.value = scene.fog.density
      scene.environmentIntensity = mix(0.15, 0.82 - 0.26 * dusk, day) * (1 - 0.59 * cloud)
    },
  }
}

function mountains(map, uniforms) {
  const n = 1024,
    k = 96
  const geo = new T.PlaneGeometry(1, 1, n, k)
  const pos = geo.attributes.position
  const snow = new Float32Array(pos.count)
  for (let j = 0; j <= k; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n,
        r = radius + 34 + j * 8.5,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r
      // Warp the smaller ridges so gullies branch as they head down to the valley.
      const px = Math.sin(a) * (954 + j * 8.5),
        pz = Math.cos(a) * (954 + j * 8.5)
      const u = px + 54 * noise(px / 114, pz / 95)
      const v = pz + 48 * noise(pz / 126, px / 113)
      const ridge = (f) => 1 - Math.abs(2 * noise(u / f + 8, v / f) - 1)
      const massif = 0.54 * ridge(428) + 0.29 * ridge(228) + 0.17 * ridge(94)
      const crags = ridge(47) * 27 + ridge(26) * 14 + ridge(12) * 7
      const y =
        -20 + ease(0, 32, j) * (38 + massif ** 1.78 * 263 + crags * 0.63) * (0.74 + (0.53 * j) / k)
      const index = i + j * (n + 1)
      pos.setXYZ(index, x, (y * r) / (954 + j * 8.5), z)
      snow[index] = ease(174, 295, y + ridge(60) * 36 + ridge(18) * 23)
    }
  geo.setAttribute('snow', new T.BufferAttribute(snow, 1))
  geo.computeVertexNormals()
  const stone = new T.MeshLambertMaterial({ map, side: T.DoubleSide })
  stone.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    const vary = 'varying float vSnow; varying vec3 peak;\n'
    s.vertexShader =
      vary +
      'attribute float snow;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n peak=position; vSnow=snow;',
      )
    s.fragmentShader =
      vary +
      'uniform vec3 sunlight; uniform float dusk,day,cloud,mistAmount,skyTime; uniform sampler2D vapor;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec3 face = inverseTransformDirection(normalize(vNormal),viewMatrix);
        vec3 weight = pow(abs(face),vec3(4.));
        weight /= dot(weight,vec3(1.));
        vec3 p = peak * vec3(.012,.022,.012);
        vec3 rock = texture2D(map,p.zy).rgb*weight.x +
          texture2D(map,p.xz).rgb*weight.y + texture2D(map,p.xy).rgb*weight.z;
        float grit = texture2D(map,p.xz*2.2+p.y*.9).g;
        float slope=face.y+(grit-.17)*.38+(rock.r-.15)*.59;
        float cover = smoothstep(.86,.958,slope*.81+vSnow*.79)*smoothstep(.12,.54,vSnow);
        float facet=smoothstep(.27,.41,face.y+grit*.27);
        vec3 mineral=mix(vec3(.085,.104,.251),vec3(.211,.24,.394),facet)+rock*.21;
        diffuseColor.rgb=mix(mineral,vec3(.76,.91,1.),cover);
      `,
        )
        .replace(
          '#include <fog_fragment>',
          `
        vec3 ray = normalize(peak-cameraPosition);
        float haze = .19+.55*smoothstep(660.,2750.,length(peak-cameraPosition));
        haze += .17*(1.-smoothstep(50.,245.,peak.y));
        vec3 mist = mix(vec3(.31,.61,.95),vec3(.71,.39,.68),dusk);
        mist = mix(vec3(.105,.18,.32),mist,day);
        float scatter = day*(1.-cloud)*smoothstep(.0,.055,sunlight.y)*exp(-4.*length(ray-sunlight));
        float valleyMist = 1.-smoothstep(35.,188.,peak.y);
        gl_FragColor.rgb=mix(mix(gl_FragColor.rgb, mist, haze),fogColor,valleyMist*.88) +
          mix(vec3(.26,.21,.14),vec3(.52,.32,.13),dusk)*scatter;
        float bank=texture2D(vapor,peak.xz*.00145+vec2(-.0021,.0008)*skyTime).r;
        float falloff=1.-smoothstep(35.,360.,peak.y-105.*bank);
        float obscured=mistAmount*(.61+falloff*.43)+cloud*(.17+.33*falloff);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,clamp(obscured,0.,.985));
        // The far rim of the playable terrain is already fully fogged. Fade
        // the base of the backdrop to the same color along those sightlines.
        float lowHaze=(1.-smoothstep(.088,.19,ray.y))*smoothstep(830.,1570.,length(peak-cameraPosition));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,lowHaze);
      `,
        )
  }
  // Only change the index buffer. All levels use identical ridge positions,
  // normals and snow values at their shared vertices.
  const rim = new T.Mesh(geo, stone),
    levels = [null, null, geo.index]
  rim.userData.detail = (quality) => {
    if (!levels[quality]) {
      const ids = [],
        step = quality === 0 ? 4 : 2
      for (let j = 0; j < k; j += step)
        for (let i = 0; i < n; i += 2) {
          const a = i + j * (n + 1),
            b = a + step * (n + 1)
          ids.push(a, b, a + 2, b, b + 2, a + 2)
        }
      levels[quality] = new T.Uint32BufferAttribute(ids, 1)
    }
    if (geo.index !== levels[quality]) geo.setIndex(levels[quality])
  }
  return rim
}
