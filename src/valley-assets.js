import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as copyRig } from 'three/addons/utils/SkeletonUtils.js'
let bank, uniform
export const windClock = { value: 0 }
export function artObject(name) {
  const part = bank?.scene.getObjectByName(name)
  if (!part) throw new Error('Missing Stonepine model ' + name)
  return part.clone()
}
export function loadWorkshop(onReady) {
  T.DefaultLoadingManager.itemStart('stonepine')
  const loader = new GLTFLoader()
  Promise.all([loader.loadAsync('./kingfisher.glb'), loader.loadAsync('./pathfinder.glb')])
    .then(([gltf, pilot]) => {
      uniform = pilot
      pilot.scene.traverse((node) => {
        if (!node.isSkinnedMesh) return
        node.frustumCulled = false
        node.castShadow = node.receiveShadow = true
        node.material.envMapIntensity = 0.41
      })
      bank = gltf
      const known = new Set()
      gltf.scene.traverse((node) => {
        if (!node.isMesh) return
        node.castShadow = node.receiveShadow = true
        const m = node.material
        if (known.has(m)) return
        known.add(m)
        m.envMapIntensity = 0.37
        if (m.name === 'Raked cedar') m.color.setRGB(0.99, 1.05, 1.14)
        if (m.name === 'Burnished') m.metalness = 0.4
        if (m.map) m.map.anisotropy = 4
        if (m.name === 'Lamplight') {
          m.emissive.setHex(0xff8a26)
          m.emissiveIntensity = 0.87
        }
        // Preserve the silhouette in both the colour pass and the reflected scene.
        if (m.name === 'Leaf') {
          m.onBeforeCompile = (shader) => {
            shader.uniforms.breeze = windClock
            shader.vertexShader =
              'uniform float breeze;\n' +
              shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
           #include <begin_vertex>
           #ifdef USE_INSTANCING
             vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
             float sway=sin(wp.z*.43+wp.x*.33+breeze*1.12)+.41*sin(wp.x*1.72+breeze*2.2);
             transformed.xz+=vec2(1.,.36)*clamp(position.y,0.,1.2)*sway*(length(instanceMatrix[1].xyz)>3.?.009:.086);
           #endif
         `,
              )
          }
        }
      })
      onReady(gltf)
      // End the external loading ticket only after both GLBs and the scene are ready.
      T.DefaultLoadingManager.itemEnd('stonepine')
    })
    .catch((err) => {
      document.querySelector('#loading').textContent = 'Could not load the valley model.'
      console.error(err)
    })
}

export function pathfinder() {
  const body = copyRig(uniform.scene)
  const mesh = body.getObjectByProperty('isSkinnedMesh', true)
  const bone = (name) => mesh.skeleton.getBoneByName(name)
  const limbs = [-1, 1].map((s) => {
    const joint = (n) => bone(n + (s < 0 ? 'L' : 'R'))
    return {
      s,
      arm: joint('UpperArm'),
      elbow: joint('Forearm'),
      wrist: joint('Hand'),
      leg: joint('Thigh'),
      knee: joint('Shin'),
      sole: joint('Boot'),
      fingers: [0, 1, 2, 3].map((i) => joint('Finger' + i)),
    }
  })
  const mixer = new T.AnimationMixer(body)
  mixer.clipAction(uniform.animations[0]).play()
  return {
    body,
    mesh,
    limbs,
    mixer,
    head: bone('Head'),
    chest: bone('Spine'),
    scarf: bone('Scarf'),
    phase: 0,
    stride: 0,
    lean: 0,
    faceAngle: null,
  }
}
