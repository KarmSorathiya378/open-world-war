import * as T from 'three'
import { ease, noise } from './land.js'

// The sky, rock faces, lake highlights and shadow camera share a single sun.
export function atmosphere(scene, maps) {
  const sunlight = { value: new T.Vector3() }
  const dusk = { value: 0 }
  const sky = new T.Mesh(
    new T.SphereGeometry(2960, 48, 36),
    new T.MeshBasicMaterial({ map: maps.sky, side: T.BackSide, fog: false, toneMapped: false }),
  )
  sky.renderOrder = 5
  sky.rotation.y = 2.2
  sky.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sunlight, dusk })
    s.vertexShader =
      'varying vec3 skyRay;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       skyRay = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition;`,
      )
    s.fragmentShader =
      'varying vec3 skyRay; uniform vec3 sunlight; uniform float dusk;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec3 ray = normalize(skyRay);
        vec3 sky = texture2D(map, vMapUv).rgb;
        float altitude = smoothstep(0., .65, ray.y);
        float sunDist = length(ray-sunlight);
        float clouds = smoothstep(.36,.85,sky.r);
        vec3 evening = mix(vec3(.92,.34,.115),vec3(.09,.125,.31),altitude);
        evening += clouds * mix(vec3(.62,.36,.16),vec3(.34,.24,.25),altitude);
        sky = mix(sky, evening, dusk);
        sky = mix(sky, mix(vec3(.78,.86,.94),vec3(1.,.57,.29),dusk),.68*exp(-max(ray.y,0.)*5.));
        vec3 sunTint = mix(vec3(1.,.92,.71),vec3(1.,.52,.16),dusk);
        sky += sunTint*(.55*exp(-sunDist*3.5) + 1.7*exp(-sunDist*23.));
        sky += vec3(1.,.92,.72)*(1.-smoothstep(.012,.014,sunDist));
        diffuseColor.rgb = sky;
      `,
      )
  }
  scene.add(sky)
  scene.fog = new T.FogExp2(0xbcd7e6, 0.00166)
  const hemi = new T.HemisphereLight(0xc1dcff, 0xab927a, 1.42)
  const sun = new T.DirectionalLight(0xffe0ac, 2.75)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 2, far: 220 })
  sun.shadow.normalBias = 0.036
  sun.shadow.bias = -0.00023
  sun.shadow.radius = 2
  scene.add(hemi, sun, sun.target)
  scene.add(mountains(maps.stone, sunlight, dusk))
  return {
    sunlight,
    dusk,
    update(center, late) {
      dusk.value = late ? 1 : 0
      sunlight.value.set(-0.78, late ? 0.235 : 0.71, -0.63).normalize()
      sun.target.position.copy(center)
      sun.position.copy(center).addScaledVector(sunlight.value, 100)
      sky.position.copy(center)
      sun.color.set(late ? 0xffaf68 : 0xffdfb0)
      sun.intensity = late ? 3.95 : 3.45
      hemi.intensity = late ? 1.04 : 1.42
      hemi.color.set(late ? 0xd1bdfe : 0xc1dcff)
      scene.fog.color.set(late ? 0xb28c91 : 0x899fb4)
      scene.environmentIntensity = late ? 0.56 : 0.82
    },
  }
}

function mountains(map, sunlight, dusk) {
  const n = 1024,
    k = 96
  const geo = new T.PlaneGeometry(1, 1, n, k)
  const pos = geo.attributes.position
  const snow = new Float32Array(pos.count)
  for (let j = 0; j <= k; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n,
        r = 954 + j * 8.5,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r
      // Warp the smaller ridges so gullies branch as they head down to the valley.
      const u = x + 54 * noise(x / 114, z / 95)
      const v = z + 48 * noise(z / 126, x / 113)
      const ridge = (f) => 1 - Math.abs(2 * noise(u / f + 8, v / f) - 1)
      const massif = 0.54 * ridge(428) + 0.29 * ridge(228) + 0.17 * ridge(94)
      const crags = ridge(47) * 27 + ridge(26) * 14 + ridge(12) * 7
      const y = -20 + ease(0, 32, j) * (38 + massif ** 1.72 * 325 + crags) * (0.74 + (0.53 * j) / k)
      const index = i + j * (n + 1)
      pos.setXYZ(index, x, y, z)
      snow[index] = ease(174, 295, y + ridge(60) * 36 + ridge(18) * 23)
    }
  geo.setAttribute('snow', new T.BufferAttribute(snow, 1))
  geo.computeVertexNormals()
  const stone = new T.MeshLambertMaterial({ map, side: T.DoubleSide })
  stone.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sunlight, dusk })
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
      'uniform vec3 sunlight; uniform float dusk;\n' +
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
        float haze = .19+.55*smoothstep(450.,2230.,length(peak-cameraPosition));
        haze += .17*(1.-smoothstep(50.,245.,peak.y));
        vec3 mist = mix(vec3(.54,.69,.83),vec3(.71,.53,.56),dusk);
        float scatter = exp(-4.*length(ray-sunlight));
        float valleyMist = 1.-smoothstep(35.,188.,peak.y);
        gl_FragColor.rgb=mix(mix(gl_FragColor.rgb, mist, haze),fogColor,valleyMist*.88) +
          mix(vec3(.26,.21,.14),vec3(.52,.32,.13),dusk)*scatter;
      `,
        )
  }
  return new T.Mesh(geo, stone)
}
