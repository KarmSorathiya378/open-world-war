import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { waterLevel } from './bend.js'
import { maps } from './environment.js'

// Displace a projected reflection with two independent flowing normal fields.
// The bank distance follows the same survey curve as the cut in the terrain.
export function river(scene, clock) {
  const plane = new T.PlaneGeometry(195, 177)
  const shader = {
    uniforms: {
      ...Reflector.ReflectorShader.uniforms,
      flow: { value: 0 },
      ripples: { value: null },
      mirror: { value: true },
    },
    vertexShader: `
     varying vec3 p;
     varying vec4 uvMirror;
     uniform mat4 textureMatrix;
     void main(){
       p=(modelMatrix*vec4(position,1.)).xyz;
       uvMirror=textureMatrix*vec4(position,1.);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     uniform float flow;
     uniform bool mirror;
     uniform sampler2D tDiffuse,ripples;
     varying vec3 p;
     varying vec4 uvMirror;
     void main(){
       vec3 eye=normalize(cameraPosition-p);
       vec2 uv=vec2(p.x,p.z+18.-p.x*.54-4.3*sin(p.x*.1));
       vec2 st=uv*vec2(.134,.32);
       vec2 a=texture2D(ripples,st+vec2(flow*.070,.013*flow)).rg-.5;
       vec2 b=texture2D(ripples,vec2(st.x*.58,st.y*1.36)+vec2(.036*flow,.041*flow)).gr-.5;
       vec2 d=a+b*.63;
       float edge=abs(uv.y)+d.x*.5;
       float shallow=smoothstep(1.3,5.9,edge);
       vec3 n=normalize(vec3(d.x*.51,1.,d.y*.44));
       float f=pow(1.-clamp(dot(eye,n),0.,1.),3.);
       vec3 refl=mirror?texture2D(tDiffuse,clamp(uvMirror.xy/uvMirror.w+d*.056,.002,.998)).rgb:vec3(.37,.62,.73);
       vec3 pool=mix(vec3(.018,.148,.173),vec3(.094,.435,.354),shallow);
       float foam=smoothstep(4.01,5.1,edge)*smoothstep(.02,.184,d.x+.07*sin(uv.y*22.+flow*1.33+uv.x*.44));
       vec3 c=mix(pool*(1.+d.y*.46),refl,.21+.66*f);
       c+=vec3(1.,.91,.7)*pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.62,.56,.48)))),164.)*3.;
       c+=vec3(.61,.8,.73)*foam;
       gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
  }
  const water = new Reflector(plane, {
    textureWidth: 512,
    textureHeight: 288,
    clipBias: 0.001,
    multisample: 0,
    shader,
  })
  water.material.uniforms.flow = clock
  water.material.uniforms.ripples.value = maps.dirtNormal
  water.rotation.x = -Math.PI / 2
  water.position.set(0, waterLevel, -18)
  const render = water.onBeforeRender
  water.onBeforeRender = function (...args) {
    if (this.material.uniforms.mirror.value) render.apply(this, args)
  }
  scene.add(water)
  return (quality, inside) => {
    water.material.uniforms.mirror.value = quality > 0 && !inside
  }
}
