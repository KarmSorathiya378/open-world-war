// Local to the isolated valley build. Survey coordinates are shared by the deck,
// terrain mesh, river, foot targets and broad-phase scene collision.
export const bend = (x) => -18 + x * 0.54 + 4.3 * Math.sin(x * 0.1)
export const waterLevel = 4.55
export const bridgeY = (z) => 6.21 + 0.499 * (1 - ((z + 18) / 12) ** 2)
export const roadX = (z) => Math.max(0, -z - 30) * 0.18 + Math.max(0, z - 6) * 0.32
export const village = [
  ['Bakehouse', 16, -18.7, -0.56, 1.06],
  ['Belfry', 32, -12.3, -0.98, 1.21],
  ['Boathouse', 26, -10, -0.96, 0.86],
  ['Boathouse', 12, -28.3, -0.29, 0.92],
  ['Bakehouse', 40, -10.5, -0.79, 1.17],
  ['Bakehouse', -8.7, -37, 0.55, 1.4],
  ['Boathouse', -18, -41, 0.35, 1.31],
]
export function localFloor(x, z, noise, ease) {
  const r = Math.hypot(x, z)
  const edge = Math.abs(z - bend(x))
  const pasture =
    6.22 +
    (0.22 + 1.4 * ease(9, 40, r)) * (noise(x * 0.083, z * 0.083) - 0.36) +
    0.11 * noise(x * 0.45, z * 0.45)
  const ridge =
    ease(28, 69, r) * (2.3 + 8.7 * noise(x * 0.043, z * 0.046)) +
    ease(48, 97, r) * (11 * noise(x * 0.083, z * 0.081))
  const top = pasture + ridge + 0.36 * noise(x * 0.33, z * 0.33) * ease(3, 9, Math.abs(x - roadX(z)))
  const line = edge + noise(x * 0.37, z * 0.268) * 0.82
  return 3.39 + (top - 3.39) * ease(3.4, 9.34, line)
}
export function surfaceHeight(x, z, noise, ease) {
  const ground = localFloor(x, z, noise, ease)
  if (Math.abs(z + 18) < 12.2 && Math.abs(x) < 6.71) return Math.max(bridgeY(z), ground)
  return ground
}
export function valleyVolumes(height) {
  const colliders = village.map(([, x, z, , scale]) => ({
    x,
    z,
    r: scale * 3.36,
    top: height(x, z) + scale * 7.1,
  }))
  for (let i = 0; i < 84; i++) {
    const angle = (i * Math.PI) / 42
    colliders.push({ x: Math.cos(angle) * 57, z: Math.sin(angle) * 57, r: 5.2, top: 44 })
  }
  return colliders
}
