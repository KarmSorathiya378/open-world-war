// Bring the game's existing weighted under-suit and joint pivots into Blender.
import { mechanic } from '../../src/mechanic.js'
import { writeFileSync } from 'node:fs'
import { Vector3 } from 'three'
const { mesh } = mechanic()
const rig = mesh.skeleton.bones.map((b) => ({
  name: b.name,
  parent: b.parent.isBone ? b.parent.name : null,
  position: b.getWorldPosition(new Vector3()).toArray(),
}))
const save = { rig, indices: [...mesh.geometry.index.array] }
for (const key of ['position', 'normal', 'color', 'skinWeight', 'skinIndex'])
  save[key] = Array.from(mesh.geometry.attributes[key].array, (f) => +f.toFixed(6))
writeFileSync(new URL('pattern.json', import.meta.url), JSON.stringify(save))
