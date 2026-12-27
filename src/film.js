import * as T from 'three'
import { deck, scale } from './game.js'

// High preset only. Reproject the current depth buffer into the previous
// view, integrate light through the sun's shadow map, then expose once.
// Screen-space UI is composited by the desktop shell after this pass.
export function film(renderer, scene, camera, light) {
  const output = new T.Scene(),
    planeCamera = new T.Camera()
  const dimensions = new T.Vector2()
  const u = {
    image: { value: null },
    depth: { value: null },
    shade: { value: null },
    shadowMatrix: { value: light.sun.shadow.matrix },
    previous: { value: new T.Matrix4() },
    inverseVP: { value: new T.Matrix4() },
    pixel: { value: new T.Vector2() },
    eye: { value: camera.position },
    shutter: { value: 0 },
    hull: { value: new T.Vector4() },
    heading: { value: new T.Vector2() },
    lightPower: { value: 0 },
    solar: light.uniforms.solar,
    dusk: light.uniforms.dusk,
    day: light.uniforms.day,
    fogAmount: light.uniforms.mistAmount,
    clock: light.uniforms.skyTime,
  }
  const pass = new T.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    precision highp sampler2DShadow;
    varying vec2 st;
    uniform sampler2D image,depth;
    uniform sampler2DShadow shade;
    uniform mat4 previous,inverseVP,shadowMatrix;
    uniform vec2 pixel,heading;
    uniform vec3 eye,solar;
    uniform vec4 hull;
    uniform float shutter,dusk,day,fogAmount,clock,lightPower;

    float lamp(vec3 v) {
      float along=dot(v.xz,heading);
      vec2 delta=v.xz-heading*along;
      float side=abs(dot(delta,vec2(-heading.y,heading.x)));
      float t=along-3.18*hull.w;
      float r=length(vec2(side-3.28*hull.w,v.y-1.55+.30*t));
      return smoothstep(.0,.9,t)*(1.-smoothstep(5.,25.,t))*
        (1.-smoothstep(.06,.31,r/max(.8,t)));
    }
    void main(){
      float z=texture2D(depth,st).x;
      vec4 p=inverseVP*vec4(st*2.-1.,z*2.-1.,1.);
      vec3 world=p.xyz/p.w;
      vec3 ray=world-eye;
      float dist=length(ray);
      ray/=max(.01,dist);
      vec4 old=previous*vec4(world,1.);
      vec2 velocity=st-(old.xy/max(.01,old.w)*.5+.5);
      // Preserve the followed lodge and its feet. Reject disoccluded edges.
      vec3 local=world-hull.xyz;
      float still=step(length(local.xz),6.4*hull.w)*step(abs(local.y-1.5),6.7);
      velocity*=shutter*(1.-still)*min(1.,.043/max(.0001,length(velocity)));
      vec3 c=texture2D(image,st).rgb;
      float weights=1.;
      if(length(velocity/pixel)>1.){
        for(int i=1;i<=6;i++){
          vec2 v=st-velocity*float(i)/6.;
          float weight=1.-smoothstep(.00002,.00007+.15*(1.-z),abs(texture2D(depth,v).x-z));
          c+=texture2D(image,v).rgb*weight;
          weights+=weight;
        }
      }
      c/=weights;
      vec3 glow=vec3(0.);
      for(int i=0;i<12;i++){
        float a=float(i)*2.4;
        vec3 bright=texture2D(image,st+vec2(sin(a),cos(a))*pixel*(1.6+.93*float(i))).rgb;
        glow+=min(vec3(2.),max(bright-.85,vec3(0.)));
      }
      c+=glow*.016;
      float random=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float reach=min(78.,dist);
      float shafts=0.,cones=0.;
      for(int i=0;i<12;i++){
        vec3 samplePos=eye+ray*((float(i)+random)*reach/12.);
        vec3 uvw=(shadowMatrix*vec4(samplePos,1.)).xyz;
        float density=exp(-max(0.,samplePos.y-hull.y+3.)*.085);
        if(all(greaterThan(uvw,vec3(0.)))&&all(lessThan(uvw,vec3(1.))))
          shafts+=texture(shade,uvw)*density;
        cones+=lamp(samplePos-hull.xyz);
      }
      float forward=pow(max(0.,dot(ray,solar)),6.);
      c+=vec3(1.,.54,.29)*shafts*reach*.00022*day*(.055+forward)*(.36+.64*dusk);
      c+=vec3(1.,.66,.29)*(cones*reach/12.*.059+.37*lamp(local))*lightPower;
      c=mix(c,vec3(.24,.38,.64),.044*fogAmount*(1.-exp(-dist*.017))*exp(-.13*max(0.,local.y)));
      float value=dot(c,vec3(.21,.72,.07));
      c*=mix(vec3(.96,.987,1.085),vec3(1.058,1.018,.96),smoothstep(.09,.86,value));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec2 q=st-.5;
      gl_FragColor.rgb*=1.-.19*smoothstep(.065,.57,dot(q,q));
      gl_FragColor.rgb+=(fract(random+clock*7.39)-.5)*.012;
    }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), pass)
  quad.frustumCulled = false
  output.add(quad)
  let target, lastMode
  const vp = new T.Matrix4()
  return (p, climate, settings, mode, dt) => {
    if (settings.quality !== 2 || !renderer.extensions.has('EXT_color_buffer_float')) {
      lastMode = null
      if (target) {
        target.dispose()
        target = null
      }
      renderer.render(scene, camera)
      return
    }
    renderer.getDrawingBufferSize(dimensions)
    const { x, y } = dimensions
    if (!target || target.width !== x || target.height !== y) {
      target?.dispose()
      target = new T.WebGLRenderTarget(x, y, {
        type: T.HalfFloatType,
        depthTexture: new T.DepthTexture(x, y),
      })
      u.image.value = target.texture
      u.depth.value = target.depthTexture
      u.pixel.value.set(1 / x, 1 / y)
      lastMode = null
    }
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    u.shade.value = light.sun.shadow.map.depthTexture
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    u.inverseVP.value.copy(vp).invert()
    u.hull.value.set(p.x, deck(p), p.z, scale(p))
    u.heading.value.set(Math.sin(p.yaw), -Math.cos(p.yaw))
    u.lightPower.value = p.decor[1] ? 1 - climate.day + 0.43 * climate.dusk + 0.68 * climate.frost : 0
    u.shutter.value =
      mode === lastMode && mode === 'outside' && !settings.steady
        ? Math.min(0.85, 0.018 / Math.max(0.001, dt))
        : 0
    if (lastMode !== mode) u.previous.value.copy(vp)
    renderer.render(output, planeCamera)
    u.previous.value.copy(vp)
    lastMode = mode
  }
}
