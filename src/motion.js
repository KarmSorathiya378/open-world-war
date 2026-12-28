import { clamp, mix, wrap } from './land.js'

// Each snapshot remains authoritative for damage, station ownership and inventory.
// Only pose fields blend over a single 20 Hz network interval. Never predict through cover.
const layouts = {
  actors: ['x', 'z', 'yaw', 'vel', 'turn', 'lift'],
  crew: ['x', 'z', 'dx', 'dz', 'look', 'climb', 'jumpY', 'duck', 'land'],
  shots: ['x', 'y', 'z'],
}
export class MotionBuffer {
  clear() {
    this.last = null
    this.transitions = []
  }
  receive(current, now) {
    const last = this.last
    if (last) this.draw(last, now)
    this.transitions = []
    this.last = current
    this.arrival = now
    if (!last || current.duel?.result || current.time - last.time > 0.2 || current.time < last.time)
      return
    for (const [kind, keys] of Object.entries(layouts)) {
      if (!current[kind]?.length || !last[kind]?.length) continue
      const prior = new Map(last[kind].map((a) => [a.id, a]))
      for (const entity of current[kind]) {
        const before = prior.get(entity.id)
        if (
          !before ||
          before.seat !== entity.seat ||
          before.deck !== entity.deck ||
          (before.climb == null) !== (entity.climb == null) ||
          before.hp === 0 ||
          entity.hp === 0
        )
          continue
        if (kind !== 'shots' && Math.hypot(entity.x - before.x, entity.z - before.z) > 6) continue
        for (const key of keys) {
          const from = before[key],
            to = entity[key]
          if (from === to || !Number.isFinite(from) || !Number.isFinite(to)) continue
          const angular = key === 'yaw' || key === 'look'
          this.transitions.push({ entity, key, from, to, angular })
        }
      }
    }
    this.draw(current, now)
  }
  draw(current, now) {
    if (current !== this.last) return
    const fraction = clamp((now - this.arrival) / 50)
    for (const { entity, key, from, to, angular } of this.transitions) {
      entity[key] =
        fraction === 1
          ? to
          : angular
            ? wrap(from + wrap(to - from) * fraction)
            : mix(from, to, fraction)
    }
    if (fraction === 1) this.transitions.length = 0
  }
}
