import test from 'node:test'
import assert from 'node:assert/strict'
import { createDisplay } from '../src/motion.js'
import { createAlternates } from '../src/alternates.js'

const display = createDisplay(createAlternates())
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`)

test('legacy settings retain defaults', () => {
  const prefs = display.normalize({ mode: 'glyph', ink: 'plain', splash: false })
  assert.equal(prefs.mode, 'glyph')
  assert.equal(prefs.ink, 'plain')
  assert.equal(prefs.splash, false)
  assert.equal(prefs.rate, 1)
  assert.deepEqual(prefs.timings, display.defaults.timings)
})

test('default clocks follow original progress', () => {
  for (const mode of display.modes) {
    const clock = display.clock(display.defaults, mode)
    close(clock.duration, display.durations[mode])
    for (const fraction of [0, .1, .35, .59, .8, 1]) {
      close(clock.at(clock.duration * fraction), fraction)
    }
    close(clock.at(-10), 0)
    close(clock.at(clock.duration + 10), 1)
  }
})

test('rate scales every clock', () => {
  const prefs = display.normalize({ ...display.defaults, rate: 2 })
  for (const mode of display.modes) {
    const clock = display.clock(prefs, mode)
    close(clock.duration, display.durations[mode] / 2)
    close(clock.at(clock.duration * .4), .4)
  }
})

test('one phase changes duration without shifting other phases', () => {
  const mode = display.modes[0]
  const original = display.clock(display.defaults, mode)
  const phase = original.phases.find(p => p.ms > 0 && p.id !== 'hold' && p.id !== 'cycle')
  assert.ok(phase)
  const prefs = display.normalize({ ...display.defaults, timings: {
    ...display.defaults.timings,
    [mode]: { ...display.defaults.timings[mode], [phase.id]: phase.ms * 2 },
  } })
  const changed = display.clock(prefs, mode)
  close(changed.duration, original.duration + phase.ms)
  let oldTime = 0, newTime = 0
  for (const part of original.phases) {
    const next = changed.phases.find(p => p.id === part.id)
    close(changed.at(newTime + next.ms / 2), original.at(oldTime + part.ms / 2))
    oldTime += part.ms
    newTime += next.ms
  }
  for (const other of display.modes.filter(id => id !== mode)) {
    close(display.clock(prefs, other).duration, display.durations[other])
  }
})

test('invalid fields recover and zero hold is accepted', () => {
  const mode = display.modes[0]
  const prefs = display.normalize({ ...display.defaults, rate: NaN, timings: {
    ...display.defaults.timings,
    [mode]: { ...display.defaults.timings[mode], hold: 0, cycle: -1 },
  } })
  assert.equal(prefs.rate, 1)
  assert.equal(prefs.timings[mode].hold, 0)
  assert.equal(prefs.timings[mode].cycle, display.defaults.timings[mode].cycle)
  close(display.clock(prefs, mode).duration, display.durations[mode] - display.defaults.timings[mode].hold)
})

test('loading cycle leaves the intro unchanged', () => {
  for (const mode of display.modes) {
    const prefs = display.normalize({ ...display.defaults, timings: {
      ...display.defaults.timings,
      [mode]: { ...display.defaults.timings[mode], cycle: 3000 },
    } })
    assert.equal(prefs.timings[mode].cycle, 3000)
    close(display.clock(prefs, mode).duration, display.durations[mode])
    close(display.clock(prefs, mode).at(300), 300 / display.durations[mode])
  }
})
