import test from 'node:test'
import assert from 'node:assert/strict'
import { createCodeColor } from '../src/code-color.js'
import { createDisplay } from '../src/motion.js'
import { createAlternates } from '../src/alternates.js'
import { displayCSS } from '../src/styles.js'

test('tokens classify code without shifting UTF-16 offsets', () => {
  const source = '🙂 const Foo = call("a#b", 0x2f); // note\n# next\nreturn Foo'
  const { tokens } = createCodeColor()
  const result = [...tokens(source)]
  const expected = [
    ['keyword', 'const'], ['type', 'Foo'], ['call', 'call'],
    ['string', '"a#b"'], ['number', '0x2f'], ['comment', '// note'],
    ['comment', '# next'], ['keyword', 'return'], ['type', 'Foo'],
  ]
  let offset = 0
  assert.deepEqual(result, expected.map(([role, word]) => {
    const start = source.indexOf(word, offset)
    assert.ok(start >= offset)
    offset = start + word.length
    return [role, start, offset]
  }))
  assert.deepEqual([...tokens(source)], result)
  assert.deepEqual([...tokens('ordinary + value')], [])
  assert.deepEqual([...tokens('/* unclosed\nreturn 2')], [['comment', 0, 20]])
})

test('ink modes scope color and font rules without global layout overrides', () => {
  const display = createDisplay(createAlternates())
  const css = ink => displayCSS(display.normalize({ ink }), '', display.alternates)
  const color = css('color'), plain = css('plain'), system = css('system')
  assert.match(color, /code\[data-dsp-ink\]/)
  assert.match(color, /code::highlight\(dsp-keyword\)/)
  assert.doesNotMatch(color, /data-dsp-opening|data-dswb-opening|--dsp-overlay|grid-template-columns/)
  assert.match(plain, /InklineDuoText\.woff2/)
  assert.doesNotMatch(plain, /code\[data-dsp-ink\]|::highlight\(dsp-/)
  assert.match(plain, /--dsh-font-family-code:/)
  assert.doesNotMatch(system, /--dsh-font-family-code:|::highlight\(dsp-|:not\(pre\) > code/)
  assert.match(plain, /\[class\*="_markdown"\] :not\(pre\) > code/)
  assert.doesNotMatch(color, /(?:^|\n)(?:body\s+)?(?:pre|code|\[data-conversation-session\])\s*\{[^}]*\b(?:display|position|margin|padding|width|height|overflow):/)
})

// Drive the browser callbacks explicitly. Only the DOM operations used by a
// single text code block are supplied here.
function colorBrowser(t) {
  const highlights = new Map(), frames = new Map(), mutations = [], intersections = []
  let nextFrame = 0
  const globals = {
    CSS: { highlights },
    Highlight: class extends Set {},
    StaticRange: class { constructor(bounds) { Object.assign(this, bounds) } },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; mutations.push(this) }
      observe() {}
      disconnect() {}
    },
    IntersectionObserver: class {
      constructor(callback) { this.callback = callback; intersections.push(this) }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    requestAnimationFrame: callback => { frames.set(++nextFrame, callback); return nextFrame },
    cancelAnimationFrame: id => frames.delete(id),
  }
  const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  Object.assign(globalThis, globals)
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })
  function pane(text, inline = false) {
    const node = { nodeType: 3, data: text }
    const code = {
      nodeType: 1, tagName: 'CODE', isConnected: true,
      parentElement: { tagName: inline ? 'P' : 'PRE' },
      firstChild: node, lastChild: node, firstElementChild: null,
      get textContent() { return node.data },
      closest(selector) {
        if (selector === 'code') return this
        if (selector === '[data-chat-flow]') return this
        return this.shiki ? this : null
      },
      querySelector() { return this.shiki ? this : null },
      removeAttribute() {},
    }
    node.parentElement = code
    return { nodeType: 1, firstElementChild: code, node, code, querySelectorAll: () => [code], contains: item => item === code }
  }
  function flush() {
    for (let i = 0; frames.size && i < 100; i++) {
      const callbacks = [...frames.values()]
      frames.clear()
      for (const callback of callbacks) callback()
    }
    assert.equal(frames.size, 0)
  }
  function visible(index, target, isIntersecting = true) {
    intersections[index].callback([{ target, isIntersecting }])
  }
  function changed(index, target) {
    mutations[index].callback([{ target, addedNodes: [], removedNodes: [] }])
  }
  function ranges(role) { return [...(highlights.get('dsp-' + role) ?? [])] }
  return { highlights, pane, flush, visible, changed, ranges }
}

test('streaming blocks retain prefix ranges and revisit multiline tokens', t => {
  const browser = colorBrowser(t)
  const prefix = 'const first = 1;\n' + 'const value = 2;\n'.repeat(150)
  const pane = browser.pane(prefix + '/* open\ncomment\n')
  const stop = createCodeColor().watch(pane)
  browser.visible(0, pane.code)
  browser.flush()
  const first = browser.ranges('keyword')[0]
  assert.ok(first)
  pane.node.data += ' */\nconst next = `open\nvalue\n'
  browser.changed(0, pane.node)
  browser.flush()
  assert.equal(browser.ranges('keyword')[0], first)
  const comment = browser.ranges('comment')[0]
  assert.equal(pane.node.data.slice(comment.startOffset, comment.endOffset), '/* open\ncomment\n */')
  pane.node.data += '`;\nreturn 2'
  browser.changed(0, pane.node)
  browser.flush()
  assert.equal(browser.ranges('keyword')[0], first)
  const string = browser.ranges('string')[0]
  assert.equal(pane.node.data.slice(string.startOffset, string.endOffset), '`open\nvalue\n`')
  assert.ok(browser.ranges('keyword').some(range => pane.node.data.slice(range.startOffset, range.endOffset) === 'return'))
  stop()
})

test('replacement, empty text and Shiki release old ranges', t => {
  const browser = colorBrowser(t)
  const pane = browser.pane('const old = 1')
  const stop = createCodeColor().watch(pane)
  browser.visible(0, pane.code)
  browser.flush()
  const old = browser.ranges('keyword')[0]
  pane.node.data = 'return 2'
  browser.changed(0, pane.node)
  browser.flush()
  assert.ok(!browser.ranges('keyword').includes(old))
  assert.equal(browser.ranges('keyword').length, 1)
  pane.node.data = ''
  browser.changed(0, pane.node)
  browser.flush()
  assert.equal(browser.ranges('keyword').length, 0)
  pane.node.data = 'const newValue = 3'
  browser.changed(0, pane.node)
  browser.flush()
  pane.code.firstElementChild = {}
  pane.code.shiki = true
  browser.changed(0, pane.code)
  browser.flush()
  assert.equal(browser.ranges('keyword').length, 0)
  stop()
})

test('inline ranges and cancellation stay isolated across panes', t => {
  const browser = colorBrowser(t)
  const foreign = new Set()
  browser.highlights.set('other-plugin', foreign)
  const color = createCodeColor()
  const left = browser.pane('const a = 1', true), right = browser.pane('const b = 2', true)
  const stopLeft = color.watch(left), stopRight = color.watch(right)
  browser.visible(0, left.code)
  browser.visible(1, right.code)
  browser.flush()
  assert.equal(browser.ranges('keyword').length, 2)
  assert.ok(browser.ranges('keyword').every(range => range instanceof StaticRange))
  browser.visible(0, left.code, false)
  assert.deepEqual(browser.ranges('keyword').map(range => range.startContainer), [right.node])
  right.node.data += '\nreturn 3'
  browser.changed(1, right.node)
  stopRight()
  browser.flush()
  assert.equal(browser.ranges('keyword').length, 0)
  stopLeft()
  assert.equal(browser.highlights.get('other-plugin'), foreign)
  assert.equal(browser.highlights.size, 1)
})
