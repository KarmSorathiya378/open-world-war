import * as T from 'three'
import { rng, height } from './land.js'

// Small flocks glide over open water. All the birds share one dynamic buffer.
export function gulls(scene) {
  const random = rng(381)
  const birds = []
  for (const [x, z] of [
    [-110, -68],
    [476, 294],
    [-376, -558],
    [151, 1057],
    [-503, 1098],
    [-1053, -94],
    [323, -1158],
  ]) {
    for (let j = 0; j < 7; j++)
      birds.push({
        x,
        z,
        angle: random() * 0.72,
        r: 34 + random() * 31,
        y: 18 + random() * 18,
        phase: random() * 6,
      })
  }
  const geo = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(18 * birds.length * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const colors = new T.BufferAttribute(new Float32Array(points.array.length), 3)
  for (let i = 0; i < colors.count; i++) {
    const tip = i % 9 === 7
    colors.setXYZ(i, tip ? 0.037 : 1, tip ? 0.054 : 0.899, tip ? 0.14 : 0.731)
  }
  geo.setAttribute('position', points)
  geo.setAttribute('color', colors)
  const flock = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }))
  flock.frustumCulled = false
  scene.add(flock)
  return (time, climate, quality) => {
    flock.visible = quality > 0 && climate.day > 0.32 && climate.cloud < 0.8
    if (!flock.visible) return
    let index = 0
    for (const bird of birds) {
      const a = time * 0.157 + bird.angle
      const c = Math.cos(a),
        s = Math.sin(a)
      const x = bird.x + c * bird.r,
        z = bird.z + s * bird.r
      const y = Math.max(height(x, z) + 4, bird.y + Math.sin(a + bird.phase) * 2.1)
      const beat = Math.sin(time * 7 + bird.phase) * (0.44 + 0.33 * Math.cos(time * 0.92 + bird.phase))
      function point(u, v, w) {
        points.setXYZ(index++, x + c * u - s * w, y + v - u * 0.24, z + s * u + c * w)
      }
      for (const side of [-1, 1]) {
        const elbow = 0.18 + 0.32 * beat
        point(0, 0, 0.411)
        point(side * 0.58, elbow, 0.196)
        point(0, -0.112, -0.48)
        point(0, -0.112, -0.48)
        point(side * 0.58, elbow, 0.196)
        point(side * 0.6, elbow, -0.23)
        point(side * 0.58, elbow, 0.196)
        point(side * 1.32, beat, -0.39)
        point(side * 0.6, elbow, -0.23)
      }
    }
    points.needsUpdate = true
  }
}
