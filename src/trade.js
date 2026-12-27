import { marketNear } from './land.js'

// The same catalogue is used for display, solo purchases and server-side validation.
export const merchants = [
  { name: 'Mara Flint', job: 'Housewright', quote: 'A stout frame will carry you over any pass.' },
  { name: 'Otto Vale', job: 'Gunsmith', quote: 'Make every shot count.' },
  { name: 'Lian Moss', job: 'Provisioner', quote: 'The best journeys start with a full pantry.' },
]
export const goods = [
  ['frame', 'Ironwood frame', 'Adds 200 hull and reinforces the deck with brass braces.', 140],
  ['winch', 'Salvage winch', 'Collect crates within 11 metres, up from 6.6.', 90],
  ['garden', 'Hanging garden', 'Fit trailing flowers and copper baskets under the eaves.', 65],
  ['refit', 'Full restoration', 'Restore all hull and repair every damaged section.', 100, true],
  ['breech', 'Clockwork loader', 'Cut reload time by 20% on every mount.', 120],
  ['rifling', 'Forged barrels', 'Deal 12% more damage with every weapon.', 175],
  ['rail', 'Rail cannon', 'Unlock the rail cannon. Fit it in Workshop → Weapons.', 160],
  ['rounds', 'Ammunition chest', 'Add two spare magazines for all four weapons.', 40, true],
  ['meals', 'Orchard basket', 'Stock the pantry with five more meals.', 25, true],
  ['lumber', 'Timber bundle', 'Add 70 timber for repairs and construction.', 40, true],
  ['steel', 'Steel ingots', 'Bring home 45 metal for armor and ammunition.', 55, true],
  ['cogs', 'Gear case', 'Add eight precision gears for upgrades.', 60, true],
].map(([id, name, detail, price, repeat = false], index) => ({
  id,
  name,
  detail,
  price,
  repeat,
  merchant: Math.floor(index / 4),
}))

export const gold = (p) => p.crowns ?? 240
export const owned = (p, id) => (id === 'rail' ? p.rail : !!p.fittings?.includes(id))

export function unavailable(p, item, maxHull) {
  if (!p.hp || !marketNear(p)) return 'Out of range'
  if (!item.repeat && owned(p, item.id)) return 'Owned'
  if (item.id === 'refit' && p.hp >= maxHull && !p.wear.some(Boolean)) return 'Intact'
  if (gold(p) < item.price) return 'Need ' + (item.price - gold(p)) + ' more'
  return ''
}

export function trade(p, id, maxHull, guns) {
  const item = goods.find((g) => g.id === id)
  if (!item || unavailable(p, item, maxHull)) return false
  p.crowns = gold(p) - item.price
  if (!item.repeat) (p.fittings ??= []).push(id)
  switch (id) {
    case 'frame':
      p.hp += 200
      break
    case 'refit':
      p.hp = maxHull
      p.wear.fill(0)
      break
    case 'rail':
      p.rail = true
      break
    case 'rounds':
      guns.forEach((g, i) => (p.reserve[i] += 2 * g.clip))
      break
    case 'meals':
      p.food += 5
      break
    case 'lumber':
      p.stash[0] += 70
      break
    case 'steel':
      p.stash[1] += 45
      break
    case 'cogs':
      p.stash[2] += 8
      break
  }
  return true
}
