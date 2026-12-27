import * as T from 'three'
import { rng } from './land.js'

// Recycle a box of world-space seeds around the camera. Moving through a shower
// never drags the drops along with the lens. Both ends of a streak wrap together.
export function precipitation(scene) {
  const random = rng(203)
  const eye = { value: new T.Vector3() }
  const shelter = { value: new T.Vector3() }
  const clock = { value: 0 },
    gust = { value: 0 },
    day = { value: 1 }
  function field(flakes) {
    const count = flakes ? 13000 : 19000
    const stride = flakes ? 1 : 2
    const positions = new Float32Array(count * stride * 3)
    for (let i = 0; i < positions.length; i += stride * 3) {
      for (let j = 0; j < 3; j++) positions[i + j] = random()
      if (!flakes) positions.copyWithin(i + 3, i, i + 3)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      defines: flakes ? { FLAKES: 1 } : {},
      uniforms: { eye, shelter, clock, gust, day, amount: { value: 0 } },
      vertexShader: `
        uniform vec3 eye, shelter;
        uniform float clock, gust, amount;
        varying float opacity;
        void main(){
          vec3 box=vec3(58.,32.,58.);
          vec3 seed=position*box;
          float speed=.8+.43*position.x;
          #ifdef FLAKES
            vec3 fall=vec3(.75,-1.72,.18);
            seed.xz+=vec2(sin(clock*1.4+seed.z),cos(clock+seed.y))*(.28+gust);
          #else
            vec3 fall=vec3(4.,-19.,.9);
          #endif
          vec3 delta=mod(seed+fall*(clock*speed)-eye+.5*box,box)-.5*box;
          float d=length(delta);
          opacity=amount*smoothstep(1.2,4.,d)*(1.-smoothstep(14.,29.,d));
          vec3 p=eye+delta;
          if(shelter.z>0.) opacity*=smoothstep(shelter.z,shelter.z+.4,length(p.xz-shelter.xy));
          #ifdef FLAKES
            gl_PointSize=clamp((22.+35.*position.y)/max(1.,d),1.35,8.);
          #else
            float tail=float(gl_VertexID%2);
            p-=vec3(2.+5.*gust,fall.yz)*tail*.035*speed;
            opacity*=mix(.41,.035,tail);
          #endif
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }
      `,
      fragmentShader: `
        uniform float day;
        varying float opacity;
        void main(){
          float a=opacity;
          #ifdef FLAKES
            a*=1.-smoothstep(.14,.5,length(gl_PointCoord-.5));
          #endif
          gl_FragColor=vec4(mix(vec3(.58,.76,1.),vec3(.93,.97,1.),day),a);
        }
      `,
    })
    const object = flakes ? new T.Points(geometry, material) : new T.LineSegments(geometry, material)
    object.frustumCulled = false
    scene.add(object)
    return (amount, quality) => {
      object.visible = amount > 0.005
      if (!object.visible) return
      material.uniforms.amount.value = Math.sqrt(amount)
      const density = [0.44, 0.76, 1][quality]
      geometry.setDrawRange(0, Math.ceil(count * density * Math.sqrt(amount)) * stride)
    }
  }
  const rain = field(false),
    snow = field(true)
  return (camera, p, inside, time, quality, climate) => {
    eye.value.copy(camera.position)
    shelter.value.set(p.x, p.z, inside ? 4.8 : 0)
    clock.value = time
    gust.value = climate.wind
    day.value = climate.day
    rain(climate.rain, quality)
    snow(climate.snow, quality)
  }
}
