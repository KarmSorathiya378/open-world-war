import * as T from 'three'

// All pennants share one small fabric mesh, including the shadow and reflection passes.
const cloth = new T.PlaneGeometry(1, 1, 24, 6)
const { position, uv } = cloth.attributes
position.setUsage(T.DynamicDrawUsage)

export function billow(time, wind = 0.14) {
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i) - 0.5
    const phase = u * 8.5 - time * 3.7
    const ripple = Math.sin(phase + 0.7 * v)
    const tip = Math.max(0, u - 0.72)
    const x = u - 0.05 * u * ripple - 0.51 * tip * (1 - 2 * Math.abs(v))
    const y = v - 0.11 * u + 0.061 * u * Math.sin(phase * 0.81 + 1.7)
    const z = u * (0.136 * ripple + 0.038 * Math.sin(phase * 2.3 - v)) * (0.8 + wind * 1.35)
    position.setXYZ(i, x, y, z)
  }
  position.needsUpdate = true
  cloth.computeVertexNormals()
}
billow(0)

export function pennant(parent, color, x, y, z, width = 2.12) {
  const fabric = new T.MeshStandardMaterial({
    color,
    roughness: 0.89,
    side: T.DoubleSide,
    envMapIntensity: 0.63,
  })
  fabric.defines = { USE_UV: '' }
  fabric.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `
      float d = abs(vUv.x-.29)*2.+abs(vUv.y-.5);
      if(d<.32 && d>.137) diffuseColor.rgb*=.092;
      if(abs(vUv.y-.5)>.436 || vUv.x<.055) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.69,.22),.68);
    `,
    )
  }
  const flag = new T.Mesh(cloth, fabric)
  flag.scale.set(width, width * 0.5, width)
  flag.position.set(x, y, z)
  flag.castShadow = flag.receiveShadow = true
  parent.add(flag)
  return flag
}
