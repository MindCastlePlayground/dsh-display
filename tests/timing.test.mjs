import test from 'node:test'
import assert from 'node:assert/strict'
import { createDisplay } from '../src/motion.js'
import { createAlternates } from '../src/alternates.js'
import { displayCSS } from '../src/styles.js'

const display = createDisplay(createAlternates())
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`)

test('session timing animates the composer without hiding a restored transcript', () => {
  const prefs = display.normalize({ ...display.defaults, motion: true, rate: 2 })
  const css = displayCSS(prefs, '', display.alternates)
  const ms = prefs.timings[prefs.mode].session / prefs.rate
  assert.ok(css.includes(`animation:dsp-session ${ms}ms`))
  assert.match(css, /\[data-conversation-session\] \[data-composer-card\]\s*\{\s*animation:dsp-session/)
  assert.doesNotMatch(css, /\[data-conversation-session\]\s*[,\{]/)
  const withoutMotion = displayCSS({ ...prefs, motion: false }, '', display.alternates)
  assert.doesNotMatch(withoutMotion, /(?:animation:|@keyframes )dsp-session\s/)
  assert.match(withoutMotion, /animation:dsp-page-out/)
})

test('history feedback follows loading preferences independently of the startup splash', () => {
  const css = loading => displayCSS({ ...display.defaults, splash: false, loading }, '', display.alternates)
  const enabled = css(true)
  assert.match(enabled, /\.dsp-session-sweep::after/)
  assert.match(enabled, /\[data-chat-flow\] > \[class\$="_hint"\]:first-child::after/)
  assert.doesNotMatch(css(false), /dsp-ink-lines|dsp-page-out/)
  assert.ok(enabled.indexOf('dsp-ink-lines') > enabled.indexOf('prefers-reduced-motion:no-preference'))
})

test('legacy settings retain defaults', () => {
  const prefs = display.normalize({ mode: 'glyph', ink: 'plain', splash: false })
  assert.equal(prefs.mode, 'glyph')
  assert.equal(prefs.ink, 'plain')
  assert.equal(prefs.splash, false)
  assert.equal(prefs.gpu, false)
  assert.equal(prefs.rate, 1)
  assert.deepEqual(prefs.timings, display.defaults.timings)
})

test('animation GPU preference is independent of color scroll caching', () => {
  const css = options => displayCSS(display.normalize(options), '', display.alternates)
  assert.equal(display.normalize({ gpu:'false' }).gpu, false)
  assert.doesNotMatch(css({ gpu:false, ink:'plain' }), /will-change:/)
  assert.doesNotMatch(css({ gpu:false, ink:'system' }), /will-change:/)
  assert.deepEqual(css({ gpu:false, ink:'color' }).match(/will-change:[\w,-]+/g), ['will-change:scroll-position'])
  for (const gpu of [true, false]) {
    assert.match(css({ gpu, ink:'color' }), /\[data-conversation-scroll\][^{]*\{\s*will-change:scroll-position/)
  }
  assert.match(css({ gpu:true }), /\.dsp-session-sweep::after,[^{]+\{\s*will-change:transform,opacity/)
  assert.doesNotMatch(css({ gpu:true, loading:false }), /will-change:transform/)
  assert.doesNotMatch(css({ gpu:true }), /\[data-conversation-session\][^{]*\{[^}]*will-change:/)
})

test('font preferences are independent of animation and host font opt-outs', () => {
  const css = options => displayCSS(display.normalize(options), '', display.alternates)
  assert.match(css({ ink:'plain' }), /font-size:max\(1em,min\(14px,/)
  assert.doesNotMatch(css({ ink:'system' }), /:not\(pre\) > code/)
  assert.doesNotMatch(css({ text:false }), /DSH Harmony Regular/)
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
