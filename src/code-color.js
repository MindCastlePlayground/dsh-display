// Keep the font's contextual substitution on short, visible snippets. Large
// plaintext blocks get paint-only ranges, so a resize never re-runs the lexer.
export function createCodeColor() {
  const supported = typeof Highlight === 'function' && typeof StaticRange === 'function' && globalThis.CSS?.highlights
  const colors = new Map()
  const keywords = new Set((
    'abstract as async await break case catch class const continue def default delete do elif else enum export ' +
    'extends false finally fn for from function if implements import in instanceof interface is let match new ' +
    'none null of package pass private protected public raise readonly return self static struct super switch ' +
    'this throw true try type typeof undefined use var void while with yield ' +
    'select update set where insert into values order group by having limit join on and or not distinct'
  ).split(' '))
  // Match one token at a time. No nested repetitions over arbitrary input.
  const pattern = /\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60|\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)\b|[A-Za-z_$][\w$]*/g
  function* tokens(text) {
    for (const match of text.matchAll(pattern)) {
      const word = match[0], start = match.index, end = start + word.length
      let role
      if (word[0] === '/' || word[0] === '#') role = 'comment'
      else if (/^["'\x60]/.test(word)) role = 'string'
      else if (/^\d/.test(word)) role = 'number'
      else if (keywords.has(word.toLowerCase())) role = 'keyword'
      else if (text[end] === '(') role = 'call'
      else if (/^[A-Z]/.test(word)) role = 'type'
      if (role) yield [role, start, end]
    }
  }
  function add(record, node, role, start, end) {
    let mark = colors.get(role)
    if (!mark) {
      mark = new Highlight()
      mark.priority = -1
      colors.set(role, mark)
      CSS.highlights.set('dsp-' + role, mark)
    }
    const range = new StaticRange({startContainer:node, startOffset:start, endContainer:node, endOffset:end})
    mark.add(range)
    record.ranges.push([mark, range])
  }
  const pending = new Set()
  let frame = 0
  function forget(record) {
    pending.delete(record)
    record.dirty = false
    if (record.native) record.code.removeAttribute('data-dsp-ink')
    for (const [mark, range] of record.ranges) mark.delete(range)
    record.ranges.length = 0
    record.native = false
    record.work = null
  }
  function* paint(record) {
    const { code } = record
    if (code.closest('.shiki, [data-code-block-banner], [data-diff], [data-read]')) return
    // A streaming block can acquire Shiki spans or native diff rows after
    // it was observed. Leave both the token colours and the +/- markers alone.
    if (code.firstElementChild && code.querySelector('.line[class*="_diffLine"], [style*="--shiki-"]')) return
    const text = code.textContent
    if (!text || !/[a-zA-Z0-9]/.test(text)) return
    if (!supported || (text.length <= 96 && !code.closest('[data-streaming="true"]'))) {
      code.setAttribute('data-dsp-ink', '')
      record.native = true
      return text.length
    }
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT)
    for (let node; (node = walker.nextNode());) {
      for (const [role, start, end] of tokens(node.data)) {
        add(record, node, role, start, end)
        if (record.ranges.length % 100 === 0) yield 0
      }
    }
  }
  function flush() {
    frame = 0
    const deadline = performance.now() + 3
    let chars = 0, batches = 0
    // Round-robin across panes. Requeue an unfinished block behind other
    // snippets and bound both font shaping and highlight work in this frame.
    for (const record of pending) {
      if (!record.code.isConnected || !record.visible) { forget(record); continue }
      if (record.dirty) forget(record)
      else pending.delete(record)
      record.work ??= paint(record)
      const { done, value } = record.work.next()
      if (done) {
        chars += value || 0
        record.work = null
      } else {
        pending.add(record)
        batches++
      }
      if (chars >= 120 || batches >= 6 || performance.now() >= deadline) break
    }
    if (pending.size) frame = requestAnimationFrame(flush)
  }
  function schedule(record) {
    pending.add(record)
    if (!frame) frame = requestAnimationFrame(flush)
  }
  let active = 0
  function watch(pane) {
    if (!pane) return
    active++
    const records = new Map()
    const nearby = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const record = records.get(entry.target)
        if (!record || record.visible === entry.isIntersecting) continue
        record.visible = entry.isIntersecting
        if (record.visible) schedule(record)
        else forget(record)
      }
    }, {rootMargin:'96px'})
    function attach(code) {
      if (records.has(code) || !code.closest('[data-chat-flow]') ||
          code.closest('.shiki,[data-code-block-banner],[data-read],[data-diff]')) return
      records.set(code, { code, ranges:[] })
      nearby.observe(code)
    }
    function scan(node) {
      if (node.nodeType !== 1) return
      if (node.tagName === 'CODE') attach(node)
      else if (node.firstElementChild) node.querySelectorAll('code').forEach(attach)
    }
    const observer = new MutationObserver(changes => {
      let removed = false
      function edited(code) {
        const record = records.get(code)
        if (!record?.visible || record.dirty) return
        record.dirty = true
        schedule(record)
      }
      for (const change of changes) {
        const target = change.target.nodeType === 3 ? change.target.parentElement : change.target
        if (change.type === 'attributes') {
          // Return a completed inline snippet to the native colour font.
          target.querySelectorAll('code').forEach(edited)
          continue
        }
        if (records.size) edited(target?.closest('code'))
        for (const child of change.addedNodes) scan(child)
        if (!removed && change.removedNodes.length) {
          removed = Array.prototype.some.call(change.removedNodes, child => child.nodeType === 1)
        }
      }
      if (removed) {
        for (const [code, record] of records) {
          if (code.isConnected && pane.contains(code)) continue
          nearby.unobserve(code)
          forget(record)
          records.delete(code)
        }
      }
    })
    scan(pane)
    observer.observe(pane, {subtree:true, childList:true, characterData:true, attributeFilter:['data-streaming']})
    return () => {
      observer.disconnect()
      nearby.disconnect()
      for (const record of records.values()) forget(record)
      records.clear()
      if (--active === 0) {
        cancelAnimationFrame(frame)
        frame = 0
        for (const [role, mark] of colors) {
          const id = 'dsp-' + role
          if (CSS.highlights.get(id) === mark) CSS.highlights.delete(id)
        }
        colors.clear()
      }
    }
  }
  return { watch, tokens }
}
