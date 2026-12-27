import * as T from 'three'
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
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(2960, 48, 36),
    new T.MeshBasicMaterial({ map: maps.sky, side: T.BackSide, fog: false, toneMapped: false }),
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
      uniform sampler2D vapor;
    ` +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
  vec3 ray=normalize(skyRay);
  float above=max(.0,ray.y);
  float altitude=smoothstep(.0,.65,above);
  vec3 photo=texture2D(map,vMapUv).rgb;
  float litCloud=smoothstep(.36,.85,photo.r);
  vec3 evening=mix(vec3(.92,.29,.09),vec3(.095,.115,.29),altitude);
  evening+=litCloud*mix(vec3(.62,.36,.16),vec3(.34,.24,.25),altitude);
  vec3 sky=mix(photo,evening,dusk);
  sky=mix(sky,mix(vec3(.78,.86,.94),vec3(1.,.54,.26),dusk),.68*exp(-above*5.));
  float sunDist=length(ray-solar);
  vec3 sunTint=mix(vec3(1.,.92,.71),vec3(1.,.48,.135),dusk);
  sky+=sunTint*(.55*exp(-sunDist*3.5)+1.7*exp(-sunDist*23.));
  sky+=vec3(1.,.92,.72)*(1.-smoothstep(.012,.014,sunDist));

  // A sparse star field on the upper hemisphere. Project from below to avoid a seam.
  vec3 night=mix(vec3(.051,.088,.166),vec3(.002,.006,.025),smoothstep(.0,.52,above));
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

  // Two drifting layers share a tileable density field with the cloud shadows.
  vec2 plane=ray.xz/(above+.085);
  vec2 offset=vec2(-.0021,.0008)*skyTime;
  float density=texture2D(vapor,plane*.083+offset).r;
  density+=.38*(texture2D(vapor,plane*.22+offset*1.8).r-.5);
  float cloudMask=smoothstep(.76,.96,density+cloud*.80);
  cloudMask=max(cloudMask,smoothstep(.45,1.,cloud));
  float lining=exp(-min(sunDist,moonDist)*3.)*(1.-cloud*.76);
  float shade=clamp(.69+.24*altitude+.83*(.5-density)-.60*cloud+lining,.048,1.);
  vec3 gray=mix(vec3(.043,.072,.14),mix(vec3(.75,.84,.97),vec3(.98,.58,.46),dusk*(1.-cloud)),day);
  sky=mix(sky,gray*shade,cloudMask);
  sky=mix(sky,hazeColor,clamp(exp(-above*6.)*(.46+.54*mistAmount)+.32*mistAmount+.48*pow(mistAmount,4.),0.,1.));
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
  scene.add(mountains(maps.stone, uniforms))
  return {
    uniforms,
    update(center, time, climate) {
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
      sun.color.set(daytime ? 0xffdfb0 : 0xa9ceff)
      if (daytime) sun.color.lerp(tint.set(0xffa25c), dusk)
      sun.intensity =
        (daytime ? 3.6 + 0.5 * dusk : 1.04) * ease(0, 0.21, Math.abs(elevation)) * (1 - 0.955 * cloud)
      hemi.intensity = mix(0.77, 1.42 - 0.38 * dusk, day) * (1 - 0.26 * cloud)
      hemi.color
        .set(0xc1dcff)
        .lerp(tint.set(0xd1bdfe), dusk)
        .lerp(tint.set(0x719be5), 1 - day)
      hemi.groundColor.set(0xab927a).lerp(tint.set(0x788cd0), 1 - day)
      scene.fog.color
        .set(0x899fb4)
        .lerp(tint.set(0xb28c91), dusk)
        .lerp(tint.set(0x788698), cloud)
        .lerp(tint.set(0xbecad6), mist)
        .lerp(tint.set(0x52637d), climate.rain * climate.rain * 0.79)
        .lerp(tint.set(0x273e63), 1 - day)
      scene.fog.density = 0.00166 + 0.012 * mist * mist + 0.0018 * cloud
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
      const y = -20 + ease(0, 32, j) * (38 + massif ** 1.72 * 325 + crags) * (0.74 + (0.53 * j) / k)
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
        float slope = face.y + (grit-.17)*.74 + (rock.r-.15)*.9;
        float cover = smoothstep(.94,1.16,slope*.81+vSnow*.72)*smoothstep(.12,.54,vSnow);
        diffuseColor.rgb = mix(vec3(.046,.058,.08)+rock*.73,vec3(.78,.88,1.),cover);
      `,
        )
        .replace(
          '#include <fog_fragment>',
          `
        vec3 ray = normalize(peak-cameraPosition);
        float haze = .19+.55*smoothstep(660.,2750.,length(peak-cameraPosition));
        haze += .17*(1.-smoothstep(50.,245.,peak.y));
        vec3 mist = mix(vec3(.54,.69,.83),vec3(.71,.53,.56),dusk);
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
        float lowHaze=(1.-smoothstep(.047,.156,ray.y))*smoothstep(830.,1570.,length(peak-cameraPosition));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,lowHaze);
      `,
        )
  }
  return new T.Mesh(geo, stone)
}
