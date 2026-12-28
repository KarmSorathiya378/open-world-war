import * as T from 'three'
import { V } from './environment.js'
import { distance } from './land.js'
export function effects(scene, settings) {
  let audio
  const unlock = () => {
    if (!settings.sound) return
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
  }
  let rainfall, wind
  function ambience(climate, inside) {
    if (!audio) return
    const volume = climate && settings.sound && !document.hidden ? (inside ? 0.34 : 1) : 0
    if (!rainfall) {
      if (!volume || (!climate.rain && climate.wind < 0.2)) return
      // Two filtered bands of the same looping noise buffer crossfade with the front.
      const source = audio.createBufferSource()
      source.buffer = audio.createBuffer(1, 3 * audio.sampleRate, audio.sampleRate)
      const samples = source.buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      function band(frequency) {
        const filter = audio.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = frequency
        filter.Q.value = 0.72
        const gain = audio.createGain()
        gain.gain.value = 0
        source.connect(filter).connect(gain).connect(audio.destination)
        return gain.gain
      }
      rainfall = band(2700)
      wind = band(165)
      source.loop = true
      source.start()
    }
    rainfall.setTargetAtTime(volume ? volume * climate.rain * 0.065 : 0, audio.currentTime, 0.15)
    wind.setTargetAtTime(
      volume ? volume * Math.max(0, climate.wind - 0.14) * 0.22 : 0,
      audio.currentTime,
      0.26,
    )
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ambience(null)
  })
  const noiseBuffers = new Map()
  function sound(type, vol = 1) {
    if (!settings.sound || !audio) return
    const [hz, life, v] = {
      step: [85, 0.22, 0.14],
      servo: [94, 2.9, 0.06],
      craft: [710, 0.17, 0.065],
      burst: [46, 0.49, 0.21],
      blast: [120, 0.34, 0.25],
      gun: [161, 0.11, 0.13],
    }[type]
    const t = audio.currentTime
    const src = audio.createOscillator(),
      amp = audio.createGain()
    src.type = type === 'servo' ? 'triangle' : 'sine'
    src.frequency.setValueAtTime(hz, t)
    src.frequency.exponentialRampToValueAtTime(type === 'craft' ? 980 : hz * 0.25, t + life)
    amp.gain.setValueAtTime(v * vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + life)
    src.connect(amp).connect(audio.destination)
    src.start(t)
    src.stop(t + life)
    if (type === 'craft') return
    const size = Math.floor(audio.sampleRate * life)
    if (!noiseBuffers.has(size)) {
      const buf = audio.createBuffer(1, size, audio.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1
      noiseBuffers.set(size, buf)
    }
    const noise = audio.createBufferSource(),
      filter = audio.createBiquadFilter()
    filter.frequency.value = hz * 9
    noise.buffer = noiseBuffers.get(size)
    noise.connect(filter).connect(amp)
    noise.start(t)
  }
  const particles = []
  const flash = new T.PointLight(0xffbe71, 0, 16, 1.8)
  scene.add(flash)
  function illuminate(pos, p, power) {
    if (!settings.quality || distance(pos, p) > 76 || flash.intensity > power) return
    flash.position.copy(pos)
    flash.intensity = power
  }
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const ctx = cv.getContext('2d'),
    gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, 'white')
  gr.addColorStop(0.46, 'rgba(255,255,255,.62)')
  gr.addColorStop(1, 'transparent')
  ctx.fillStyle = gr
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(cv)
  // A round puff with a sunlit edge. Use the radial falloff for glows.
  const smokeCanvas = document.createElement('canvas')
  smokeCanvas.width = smokeCanvas.height = 96
  const paint = smokeCanvas.getContext('2d')
  const tones = paint.createLinearGradient(0, 6, 0, 92)
  tones.addColorStop(0, '#fff')
  tones.addColorStop(0.53, '#e4ebff')
  tones.addColorStop(0.55, '#c5d2f6')
  tones.addColorStop(1, '#7e8cc2')
  paint.fillStyle = tones
  paint.beginPath()
  for (let i = 0; i < 9; i++) {
    const x = 48 + 22 * Math.sin(i * 2.4),
      y = 48 + 21 * Math.cos(i * 2.4)
    paint.moveTo(x, y)
    paint.arc(x, y, 19 + 4 * Math.cos(i * 1.78), 0, Math.PI * 2)
  }
  paint.fill()
  const plumes = new T.CanvasTexture(smokeCanvas)
  // Two billboard batches for the entire encounter, including rocket wakes.
  // Store radius and opacity in the unused basis of each instance matrix.
  const limit = 170
  function cloud(texture, glow) {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: glow ? T.AdditiveBlending : T.NormalBlending,
      uniforms: { sprite: { value: texture } },
      vertexShader: `
        varying vec2 st; varying vec4 tint;
        void main(){
          st=uv;
          vec4 eye=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          eye.xy+=position.xy*instanceMatrix[0].x;
          tint=vec4(instanceColor,instanceMatrix[1].y);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `
        uniform sampler2D sprite; varying vec2 st; varying vec4 tint;
        void main(){
          gl_FragColor=texture2D(sprite,st)*tint;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, limit)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, new T.Color())
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }
  const clouds = [cloud(plumes, false), cloud(map, true)],
    pose = new T.Matrix4(),
    tint = new T.Color()
  function puff(pos, velocity, color, life, size, alpha, glow = false) {
    if (particles.length >= limit) return
    particles.push({ pos: V(pos.x, pos.y, pos.z), velocity, color, life, size, alpha, t: 0, glow })
  }
  function smoke(pos, dark, breeze) {
    puff(
      pos,
      V(breeze * 3.2 + Math.random() * 0.6, 1.12, 0.16),
      dark ? 0x292749 : 0xf6ecff,
      3.65,
      2.5,
      0.39,
    )
  }
  function spray({ x, z }) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      puff(
        V(x, 0.04, z),
        V(Math.cos(a) * 1.6, 1 + Math.random() * 1.8, Math.sin(a) * 1.6),
        0xdaefff,
        0.55,
        1.35,
        0.72,
      )
    }
  }
  function step(pos) {
    sound('step')
    if (pos.y < 0) return spray(pos)
    puff(pos, V(0, 0.54, 0), 0xffb873, 0.66, 2.32, 0.44)
  }
  function blast(b, p) {
    const pos = V(b.x, b.y, b.z),
      v = V(b.vx, b.vy, b.vz).normalize()
    sound(b.kind === 1 ? 'gun' : 'blast', Math.min(1, 15 / (distance(p, b) + 1)))
    if (b.slot === 0 && b.kind === 1) {
      // Ring rounds already start at the barrel tip. Eject one casing to the right.
      if (chips.length < 96)
        chips.push({
          pool: brass,
          pos: pos.clone().addScaledVector(v, -1.85),
          vel: V(-v.z * 1.7, 1.5, v.x * 1.7),
          angle: Math.random() * 6.28,
          age: 0,
          life: 1.18,
          floor: b.y - 1.26,
        })
    } else pos.addScaledVector(v, 3)
    illuminate(pos, p, [220, 48, 135, 280][b.kind])
    puff(pos, v, 0xffdc47, b.kind === 1 ? 0.055 : 0.2, b.kind === 1 ? 0.6 : 5, 1, true)
    puff(
      pos,
      v,
      0xf3be9b,
      b.kind === 1 ? 0.25 : 0.84,
      b.kind === 1 ? 0.52 : 2,
      b.kind === 1 ? 0.23 : 0.59,
    )
  }
  function burst(b, p, big = false) {
    const pos = V(b.x, b.y, b.z),
      s = big ? 4 : b.kind === 1 ? 0.42 : 1
    sound('burst', Math.min(1, 20 / (distance(p, b) + 1)))
    illuminate(pos, p, big ? 500 : 120 * s)
    puff(pos, V(0, 1, 0), 0xff9922, 0.35, 8 * s, 1, true)
    for (let i = 0; i < (big ? 16 : 5); i++) {
      const v = V(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(s * 4)
      puff(pos, v, 0x39305b, 1.26, 3 * s, 0.7)
      puff(pos, v.clone().multiplyScalar(4), 0xffba1f, 0.41, 1.25 * s, 1, true)
    }
  }
  // Reuse one small pool of timber splinters and incandescent metal sparks.
  const splinters = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial({ color: 0xc3793c }),
    96,
  )
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: 0xffdc78 }),
    96,
  )
  const transform = new T.Object3D()
  const brass = new T.InstancedMesh(
    new T.CylinderGeometry(0.036, 0.033, 0.14, 7),
    new T.MeshStandardMaterial({ color: 0xffbc52, metalness: 0.42, roughness: 0.36 }),
    96,
  )
  const chips = []
  for (const pool of [splinters, sparks, brass]) {
    pool.count = 0
    pool.frustumCulled = false
    pool.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(pool)
  }
  function fragments(hit) {
    if (settings.quality === 0) return
    const metal = hit.mat >= 2
    const count = hit.kill ? 32 : hit.hit > 40 ? 15 : 6
    for (let i = 0; i < count && chips.length < 96; i++) {
      const r = Math.random() * Math.PI * 2,
        s = (metal ? 8 : 4) * (1 + Math.random())
      chips.push({
        pool: metal ? sparks : splinters,
        pos: V(hit.x, hit.y, hit.z),
        vel: V(Math.sin(r) * s, Math.random() * 7, Math.cos(r) * s),
        angle: r,
        age: 0,
        life: (metal ? 0.39 : 1.14) * (0.7 + Math.random() * 0.6),
      })
    }
  }
  function updateFragments(dt) {
    brass.count = sparks.count = splinters.count = 0
    for (let i = chips.length - 1; i >= 0; i--) {
      const chip = chips[i],
        { vel, pos, pool } = chip
      chip.age += dt
      if (chip.age >= chip.life) {
        chips[i] = chips.at(-1)
        chips.pop()
        continue
      }
      vel.y -= dt * 9.81
      pos.addScaledVector(vel, dt)
      transform.position.copy(pos)
      const fade = 1 - chip.age / chip.life
      if (pool === brass) {
        if (pos.y < chip.floor && vel.y < 0) {
          pos.y = chip.floor
          vel.y *= -0.37
          vel.x *= 0.71
          vel.z *= 0.71
        }
        transform.position.copy(pos)
        transform.scale.setScalar(Math.min(1, fade * 7))
        transform.rotation.set(chip.age * 17, chip.angle, chip.age * 6)
      } else if (pool === sparks) {
        transform.lookAt(pos.x + vel.x, pos.y + vel.y, pos.z + vel.z)
        transform.scale.set(0.048, 0.048, 0.88 * fade)
      } else {
        transform.rotation.set(chip.age * 9, chip.angle, chip.age * 6.4)
        transform.scale.set(0.135, 0.085, 0.66).multiplyScalar(Math.min(1, fade * 4))
      }
      transform.updateMatrix()
      pool.setMatrixAt(pool.count++, transform.matrix)
    }
    for (const pool of [splinters, sparks, brass])
      if (pool.count) pool.instanceMatrix.needsUpdate = true
  }
  // One reusable tracer draw for all weapons, including simultaneous
  // broadsides. The streak ends at the simulated round and trails behind it.
  const tracers = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ toneMapped: false }),
    256,
  )
  tracers.frustumCulled = false
  tracers.instanceMatrix.setUsage(T.DynamicDrawUsage)
  tracers.setColorAt(0, new T.Color())
  tracers.instanceColor.setUsage(T.DynamicDrawUsage)
  tracers.count = 0
  scene.add(tracers)
  const velocity = V(),
    forward = V(0, 0, 1)
  const streaks = [0xffc05b, 0xffef9e, 0xff7932, 0x90faff]
  function reset() {
    particles.length = chips.length = tracers.count = flash.intensity = 0
    for (const pool of [...clouds, splinters, sparks, brass]) pool.count = 0
  }
  function update(dt, w) {
    flash.visible = settings.quality > 0
    flash.intensity *= Math.exp(-dt * 14)
    updateFragments(dt)
    for (const mesh of clouds) mesh.count = 0
    for (let i = particles.length - 1; i >= 0; i--) {
      const f = particles[i]
      f.t += dt
      if (f.t >= f.life) {
        particles.splice(i, 1)
        continue
      }
      const u = f.t / f.life,
        mesh = clouds[Number(f.glow)]
      f.pos.addScaledVector(f.velocity, dt)
      pose.makeScale(f.size * (f.glow ? 1 - u : 0.24 + u), f.alpha * (1 - u), 1).setPosition(f.pos)
      mesh.setMatrixAt(mesh.count, pose)
      mesh.setColorAt(mesh.count++, tint.set(f.color))
    }
    for (const mesh of clouds) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
    }
    tracers.count = 0
    for (const b of w.shots) {
      if (tracers.count >= 256) break
      velocity.set(b.vx, b.vy, b.vz)
      const speed = velocity.length()
      velocity.normalize()
      const tail = Math.min([2.6, 5.2, 1.7, 8][b.kind], speed * Math.max(0, 3.6 - b.life))
      const size = [0.084, 0.041, 0.134, 0.059][b.kind]
      transform.position.set(b.x, b.y, b.z).addScaledVector(velocity, -tail * 0.5)
      transform.quaternion.setFromUnitVectors(forward, velocity)
      transform.scale.set(size, size, tail * 0.5 + size)
      transform.updateMatrix()
      tracers.setMatrixAt(tracers.count, transform.matrix)
      tracers.setColorAt(tracers.count++, tint.set(streaks[b.kind]))
      if (b.kind === 2) puff(transform.position, V(0, 0.4, 0), 0xe3d6c7, 0.45, 1, 0.64)
    }
    tracers.visible = tracers.count > 0
    if (tracers.visible) {
      for (const attr of [tracers.instanceMatrix, tracers.instanceColor]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, tracers.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }
  return { reset, unlock, sound, ambience, step, spray, smoke, blast, burst, fragments, update }
}
