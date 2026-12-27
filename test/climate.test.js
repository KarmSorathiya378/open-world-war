import test from 'node:test'
import assert from 'node:assert/strict'
import { climateAt, daySeconds, describeClimate, weatherModes } from '../src/climate.js'

test('daylight, midnight and a full day follow simulation time', () => {
  assert.equal(daySeconds, 12 * 60)
  assert.equal(describeClimate(climateAt(0)), '15:00 · Clear')
  assert.equal(climateAt(90).hour, 18)
  assert.equal(describeClimate(climateAt(270)), '00:00 · Clear')
  assert.equal(climateAt(270).day, 0)
  assert.equal(climateAt(450).hour, 6)
  assert.equal(climateAt(630).day, 1)
  assert.equal(climateAt(daySeconds).hour, climateAt(0).hour)
  assert.notEqual(climateAt(daySeconds).name, climateAt(0).name)
})

test('fronts blend continuously through all five conditions and leave wet ground and snow behind', () => {
  const seen = new Set()
  let prev = climateAt(0)
  for (let t = 1; t <= daySeconds * 2; t++) {
    const now = climateAt(t)
    seen.add(now.name)
    for (const key of ['day', 'dusk', 'cloud', 'mist', 'rain', 'snow', 'wet', 'frost', 'wind']) {
      assert.ok(now[key] >= 0 && now[key] <= 1, key + ' at ' + t)
      assert.ok(Math.abs(now[key] - prev[key]) < 0.13, key + ' jumps at ' + t)
    }
    assert.equal(now.rain * now.snow, 0)
    prev = now
  }
  assert.deepEqual(seen, new Set(weatherModes.slice(1)))
  assert.equal(climateAt(250).rain, 0)
  assert.ok(climateAt(250).wet > 0)
  assert.equal(climateAt(587).snow, 0)
  assert.ok(climateAt(587).frost > 0)
  assert.equal(climateAt(612).frost, 0)
})

test('solo controls are independent, and shared rooms ignore both overrides', () => {
  const options = { daytime: 'night', weather: 'snow' }
  for (const t of [0, 150, 412, 580, 85729]) {
    assert.equal(describeClimate(climateAt(t, options)), '00:00 · Snow')
    assert.equal(climateAt(t, { weather: 'storm' }).hour, climateAt(t).hour)
    assert.equal(climateAt(t, { daytime: 'sunset' }).rain, climateAt(t).rain)
    assert.deepEqual(climateAt(t, options, true), climateAt(t))
  }
  assert.equal(describeClimate(climateAt(0, { daytime: 'sunset' })), '16:54 · Clear')
})
