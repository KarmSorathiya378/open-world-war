import * as T from 'three'
import { biomeAt, ease, rng } from './land.js'

// Shared value field. Sample in local space on moving objects so deposits don't swim.
export const driftField = `
float driftHash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float driftNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(driftHash(i),driftHash(i+vec2(1.,0.)),f.x),
             mix(driftHash(i+vec2(0.,1.)),driftHash(i+1.),f.x),f.y);
}
float drift(vec2 p) {
  return .55*driftNoise(p)+.29*driftNoise(2.27*p.yx+6.)+.16*driftNoise(p*5.3);
}`

// A travelling patch of snow. Red/green encode the world X/Z normal, blue the
// compressed depth. Rebuild on new strikes or after moving across a tile.
export const trackSpan = 80
const pixels = 1024
export function imprint(x, z) {
  const edge = Math.max(Math.abs(x) / 0.81, Math.abs(z) / 1.03)
  const inside = 1 - ease(0.89, 1.04, edge)
  const groove = Math.abs(Math.sin(((z - 0.19 * Math.abs(x)) * Math.PI) / 0.38))
  const rib = ease(0.045, 0.135, Math.abs(x)) * (1 - ease(0.51, 0.86, groove))
  return inside * (0.42 + 0.58 * rib)
}
export function treadAtlas() {
  const data = new Uint8Array(pixels * pixels * 4)
  const texture = new T.DataTexture(data, pixels, pixels)
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  const origin = new T.Vector2(-trackSpan / 2, -trackSpan / 2)
  const marks = []
  let dirty = false
  function stamp({ x, z, yaw }) {
    const units = trackSpan / pixels,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const cx = (x - origin.x) / units,
      cz = (z - origin.y) / units
    for (let j = Math.max(0, Math.floor(cz) - 18); j < Math.min(pixels, cz + 19); j++) {
      for (let i = Math.max(0, Math.floor(cx) - 18); i < Math.min(pixels, cx + 19); i++) {
        const dx = (i + 0.5 - cx) * units,
          dz = (j + 0.5 - cz) * units
        const u = c * dx + s * dz,
          v = c * dz - s * dx
        const depth = imprint(u, v)
        if (!depth) continue
        const a = imprint(u + 0.07, v) - imprint(u - 0.07, v)
        const b = imprint(u, v + 0.07) - imprint(u, v - 0.07)
        const k = (j * pixels + i) * 4
        data[k] = 128 + 85 * (c * a - s * b)
        data[k + 1] = 128 + 85 * (s * a + c * b)
        data[k + 2] = 255 * depth
        data[k + 3] = 255
      }
    }
  }
  return {
    texture,
    origin,
    add(foot, yaw) {
      marks.push({ x: foot.x, z: foot.z, yaw })
      if (marks.length > 112) marks.shift()
      dirty = true
    },
    clear() {
      if (marks.length) dirty = true
      marks.length = 0
    },
    update(p) {
      const x = Math.round(p.x / 16) * 16 - trackSpan / 2,
        z = Math.round(p.z / 16) * 16 - trackSpan / 2
      if (!dirty && x === origin.x && z === origin.y) return
      origin.set(x, z)
      data.fill(0)
      for (const mark of marks) stamp(mark)
      texture.needsUpdate = true
      dirty = false
    },
  }
}

// One pooled point draw for all visible feet. Analytic integration of linear
// air drag and gravity keeps the flight path independent of the render rate.
export function footprints(scene) {
  const atlas = treadAtlas(),
    r = rng(884)
  const slots = 20,
    perStrike = 320
  const geo = new T.BufferGeometry()
  const starts = new T.BufferAttribute(new Float32Array(slots * perStrike * 3), 3)
  const launch = new T.BufferAttribute(new Float32Array(slots * perStrike * 4), 4)
  const kinds = new T.BufferAttribute(new Float32Array(slots * perStrike), 1)
  geo.setAttribute('position', starts)
  geo.setAttribute('launch', launch)
  geo.setAttribute('kind', kinds)
  const clock = { value: 0 },
    daylight = { value: 1 }
  const mat = new T.ShaderMaterial({
    uniforms: { clock, daylight },
    transparent: true,
    depthWrite: false,
    vertexShader: `
    uniform float clock;
    attribute vec4 launch;
    attribute float kind;
    varying float opacity, mist;
    void main(){
      float t=max(0.,clock-launch.w);
      mist=step(1.,kind);
      float drag=mix(1.75,2.8,mist);
      float f=(1.-exp(-t*drag))/drag;
      vec3 p=position+launch.xyz*f;
      p.y-=mix(9.81,1.8,mist)*(t-f)/drag;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      float size=mix(34.+kind*38.,650.+1300.*t,mist);
      gl_PointSize=clamp(size/max(1.,-eye.z),1.,124.);
      opacity=mix(.86,.16,mist)*(1.-smoothstep(.04,mix(.98,1.8,mist),t));
      if(kind==0.||p.y<position.y-.15||clock<launch.w) gl_Position=vec4(2.,2.,2.,1.);
    }`,
    fragmentShader: `
    uniform float daylight;
    varying float opacity,mist;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(mix(vec3(.1,.2,.51),vec3(.88,.95,1.),daylight),
        opacity*(1.-smoothstep(mix(.56,0.,mist),1.,d)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const particles = new T.Points(geo, mat)
  particles.frustumCulled = false
  scene.add(particles)
  let next = 0
  return {
    atlas,
    reset() {
      atlas.clear()
      kinds.array.fill(0)
      kinds.needsUpdate = true
    },
    strike(foot, actor, t, climate, quality) {
      if (foot.y <= 0 || Math.max(climate.frost, biomeAt(foot.x, foot.z).alpine) < 0.38) return false
      atlas.add(foot, actor.yaw)
      if (!quality) return true
      const slot = next++ % slots
      for (let j = 0; j < perStrike; j++) {
        const i = slot * perStrike + j,
          angle = r() * Math.PI * 2
        const x = Math.cos(angle),
          z = Math.sin(angle),
          mist = j < 5
        const speed = 1 + r() * 4.3
        starts.setXYZ(i, foot.x + 0.72 * x, foot.y + 0.13, foot.z + 0.93 * z)
        launch.setXYZW(
          i,
          x * speed - 0.15 * actor.vel * Math.sin(actor.yaw),
          mist ? 1 + r() : 1 + 4.1 * r(),
          z * speed + 0.15 * actor.vel * Math.cos(actor.yaw),
          t,
        )
        kinds.setX(i, mist ? 1.3 : 0.01 + 0.98 * r())
      }
      starts.needsUpdate = launch.needsUpdate = kinds.needsUpdate = true
      return true
    },
    update(p, t, climate, quality) {
      if (t < clock.value) this.reset()
      if (climate.frost < 0.1 && biomeAt(p.x, p.z).alpine < 0.2) atlas.clear()
      atlas.update(p)
      particles.visible = quality > 0
      clock.value = t
      daylight.value = climate.day
    },
  }
}
