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
