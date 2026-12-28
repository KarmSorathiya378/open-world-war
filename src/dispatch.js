import { villages } from './routes.js'
import { marketNear, distance } from './land.js'
import { gold } from './trade.js'

export const cargo = [
  ['Bellfounder’s bronze', 'Take a new clapper north to the bell tower.'],
  ['Signal oil', 'Carry a winter supply to the pass keepers.'],
  ['Kiln bricks', 'Replace the cracked lining at the eastern kiln.'],
  ['Survey lenses', 'Bring a pair of lenses to the mesa lookout.'],
  ['Sailcloth', 'Deliver storm canvas to the river pilots.'],
  ['Sluice gears', 'Keep the marsh mill turning through the rains.'],
  ['Apiary glass', 'Protect the orchard hives before the first frost.'],
  ['Press screws', 'Help the cider makers press the autumn harvest.'],
]
export const paints = [
  { name: 'House colors' },
  { name: 'Marigold', color: 0xffae18 },
  { name: 'Mulberry', color: 0xd52665 },
  { name: 'Midnight', color: 0x294080 },
  { name: 'Glacier', color: 0x65d7ff, biome: 'alpine' },
  { name: 'Ember', color: 0xff5128, biome: 'mesa' },
  { name: 'Reed jade', color: 0x2ac780, biome: 'marsh' },
  { name: 'Orchid', color: 0xba6cf5, biome: 'grove' },
]
export const payout = 120
export const arrival = 29
export const available = (w) => !w.drill && !w.duel && (!w.multiplayer || !!w.lobby)
export const finishFor = (v) => paints.find((f) => f.biome === v.biome)
export const unlocked = (p, f) => !f.biome || p.delivered.some((id) => villages[id].biome === f.biome)

export function dispatch(w, p, id) {
  if (!available(w) || !p.hp || !Number.isInteger(id)) return false
  if (id === -1 && p.job !== -1) {
    p.job = -1
    return true
  }
  if (!villages[id] || p.job !== -1 || p.delivered.includes(id) || !marketNear(p)) return false
  p.job = id
  return true
}

export function arrive(w, p) {
  const v = villages[p.job]
  if (!v || distance(p, v) >= arrival || !available(w) || !p.hp || p.delivered.includes(v.id)) return
  const finish = finishFor(v)
  const reward = unlocked(p, finish) ? '' : finish.name
  p.delivered.push(v.id)
  p.job = -1
  p.crowns = gold(p) + payout
  w.events.push({ type: 'delivery', id: p.id, village: v.name, reward })
}
