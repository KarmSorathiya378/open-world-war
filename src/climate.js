import { ease, mix } from './land.js'

export const daySeconds = 720
const hours = { dawn: 7, day: 14, sunset: 16.9, night: 0 }
export const dayModes = ['cycle', ...Object.keys(hours)]

const weather = {
  clear: { cloud: 0.05, mist: 0, rain: 0, snow: 0, wind: 0.14 },
  fog: { cloud: 0.46, mist: 1, rain: 0, snow: 0, wind: 0.05 },
  rain: { cloud: 0.76, mist: 0.32, rain: 0.51, snow: 0, wind: 0.54 },
  storm: { cloud: 1, mist: 0.58, rain: 1, snow: 0, wind: 1 },
  snow: { cloud: 0.68, mist: 0.47, rain: 0, snow: 1, wind: 0.34 },
}
export const weatherModes = ['auto', ...Object.keys(weather)]

// Fronts arrive on a different period from the sun, so each day looks different.
// Each pair gives the time in seconds and the conditions reached at that point.
const fronts = [
  [0, 'clear'],
  [60, 'clear'],
  [110, 'rain'],
  [150, 'storm'],
  [181, 'storm'],
  [210, 'rain'],
  [250, 'clear'],
  [330, 'clear'],
  [385, 'fog'],
  [420, 'fog'],
  [464, 'snow'],
  [522, 'snow'],
  [587, 'clear'],
]

function forecast(time, preset) {
  if (Object.hasOwn(weather, preset)) return { ...weather[preset], name: preset }
  const t = time % fronts.at(-1)[0]
  const i = fronts.findIndex(([end]) => end > t)
  const [start, from] = fronts[i - 1]
  const [end, to] = fronts[i]
  const f = ease(start, end, t)
  const result = {}
  for (const key in weather[from]) result[key] = mix(weather[from][key], weather[to][key], f)
  if (result.snow > 0.05) result.name = 'snow'
  else if (result.rain > 0.05) result.name = result.rain > 0.77 ? 'storm' : 'rain'
  else result.name = result.mist > 0.45 ? 'fog' : 'clear'
  return result
}

// No wall clock or random state. A resumed save and a late-joining crew see the same sky.
export function climateAt(time, settings = {}, multiplayer = false) {
  const { daytime, weather: preset } = multiplayer ? {} : settings
  const hour = Object.hasOwn(hours, daytime)
    ? hours[daytime]
    : (15 + ((time % daySeconds) * 24) / daySeconds) % 24
  const phase = (hour * Math.PI) / 12
  const elevation = -Math.cos(phase)
  const day = ease(-0.23, 0.18, elevation)
  const dusk = (1 - ease(0.24, 0.66, elevation)) * ease(-0.25, 0.08, elevation)
  const sky = forecast(time, preset)
  // Brief gusts run through the trees. Surface conditions lag behind the front.
  sky.wind *= 0.86 + 0.14 * Math.sin(time * 0.51 + Math.sin(time * 0.12) * 2)
  const before = forecast(Math.max(0, time - 24), preset)
  sky.wet = Math.min(1, Math.max(sky.rain, before.rain * 0.86) * 1.65)
  sky.frost = 0.3 * sky.snow + 0.7 * before.snow
  return { ...sky, hour, phase, day, dusk }
}

export function describeClimate({ hour, name }) {
  const digits = (n) => String(n).padStart(2, '0')
  const minutes = Math.floor(hour * 60 + 1e-8)
  return (
    digits(Math.floor(minutes / 60)) +
    ':' +
    digits(minutes % 60) +
    ' · ' +
    name[0].toUpperCase() +
    name.slice(1)
  )
}
