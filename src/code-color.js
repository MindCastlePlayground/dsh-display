// Keep the same text face throughout the chat. Switching even short snippets
// to the contextual font during a scroll forces Markdown to lay out again.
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
  const pattern = /\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\[\s\S]|[^\x60\\])*(?:\x60|\\?$)|\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)\b|[A-Za-z_$][\w$]*/g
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
  function clear(record) {
    record.window?.stop()
    record.window = null
    if (record.native) record.code.removeAttribute('data-dsp-ink')
    for (const [mark, range] of record.ranges) mark.delete(range)
    record.ranges.length = 0
    record.native = false
    record.node = record.source = null
    record.resume = 0
  }
  function forget(record) {
    pending.delete(record)
    clear(record)
    record.work = null
  }
  // Keep only a screenful of paint ranges in very long plain fences. A DOM
  // Range follows the real wrapped lines, including mixed-width characters.
  function watchBlock(record, node, port) {
    const pre = record.code.parentElement
    let top, width, height, limit, blockHeight, length, previousMargin
    let lastEdit = record.source ? performance.now() : -Infinity
    const clip = { from: 0, to: Infinity, anchors:[0], stop }
    function offsetAt(y) {
      const point = document.createRange()
      let lo = 0, hi = node.length
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        point.setStart(node, mid)
        point.collapse(true)
        if (point.getBoundingClientRect().bottom < y) lo = mid + 1
        else hi = mid
      }
      return lo
    }
    function update() {
      if (record.window !== clip || node.parentNode !== record.code) return
      const box = pre.getBoundingClientRect(), view = port.getBoundingClientRect()
      // Each append invalidates the text node's painted highlights. Keep
      // less offscreen work while it grows, then restore scroll headroom.
      if (length < node.length) lastEdit = performance.now()
      const growing = performance.now() - lastEdit < 200
      const margin = growing ? Math.max(96, view.height * .08) : Math.max(320, view.height * .55)
      const y = view.top - box.top
      // A wrap toggle or new text scale can change line breaks at fixed width.
      const reflow = length === node.length && blockHeight !== box.height
      blockHeight = box.height
      length = node.length
      if (!reflow && previousMargin === margin && box.width === width && view.height === height && Math.abs(top - y) < margin * .65 &&
          (clip.to !== Infinity || box.height <= limit)) return
      previousMargin = margin
      width = box.width
      height = view.height
      top = y
      limit = top + height + margin * (growing ? 1.25 : 2)
      const from = box.top >= view.top - margin ? 0 : offsetAt(view.top - margin)
      const to = box.bottom <= view.bottom + margin ? Infinity : offsetAt(view.bottom + margin)
      if (from === clip.from && to === clip.to) return
      clip.from = from
      clip.to = to
      clip.moved = true
      record.work = null
      schedule(record)
    }
    const resize = new ResizeObserver(update)
    resize.observe(pre)
    resize.observe(port)
    const flow = pre.closest('[data-chat-flow]')
    if (flow) resize.observe(flow)
    port.addEventListener('scroll', update, {passive:true})
    function stop() {
      resize.disconnect()
      port.removeEventListener('scroll', update)
    }
    return clip
  }
  function* paintText(record, node) {
    const text = node.data
    if (record.node !== node || !text.startsWith(record.source)) clear(record)
    const growing = record.source && text.length > record.source.length
    if (!record.window && text.length > (growing ? 4096 : 8192) && record.code.parentElement.tagName === 'PRE') {
      const port = record.code.closest('[data-conversation-scroll]')
      if (port) record.window = watchBlock(record, node, port)
    }
    const clip = record.window
    const { from = 0, to = Infinity, anchors } = clip ?? {}
    let offset = record.resume
    const stable = clip?.moved && record.source === text ? Infinity : offset
    record.node = node
    record.source = text
    if (anchors) {
      while (anchors.length > 1 && anchors.at(-1) >= stable) anchors.pop()
      if (!clip.moved && offset >= to) return
    }
    // Retain overlapping highlights while the next batch is being prepared.
    const keep = clip?.moved ? new Set() : null
    if (keep) {
      clip.moved = false
      offset = anchors.findLast(start => start <= from)
    }
    if (record.ranges.length) {
      record.ranges = record.ranges.filter(([mark, range]) => {
        if (range.endOffset > stable || range.endOffset <= from || range.startOffset >= to) {
          mark.delete(range)
          return false
        }
        keep?.add(range.startOffset)
        return true
      })
    }
    let count = 0, scanned = 0
    let resume = text.lastIndexOf('\n') + 1
    for (const [role, start, end] of tokens(text.slice(offset))) {
      const a = offset + start, b = offset + end
      if (a >= to) break
      // A token boundary is a safe restart even after multiline comments.
      if (anchors && a - anchors.at(-1) >= 4096) anchors.push(a)
      if (b >= resume) resume = Math.min(resume, a)
      if (b <= from || keep?.has(a)) {
        if (++scanned % 2000 === 0) {
          record.resume = a
          yield 0
        }
        continue
      }
      add(record, node, role, a, b)
      if (++count % 100 === 0) {
        record.resume = a
        yield 0
      }
    }
    record.resume = resume
  }
  function* paint(record) {
    const { code } = record
    if (code.closest('.shiki, [data-code-block-banner], [data-diff], [data-read]')) return clear(record)
    // A streaming block can acquire Shiki spans or native diff rows after
    // it was observed. Leave both the token colours and the +/- markers alone.
    if (code.firstElementChild && code.querySelector('.line[class*="_diffLine"], [style*="--shiki-"]')) return clear(record)
    if (!supported) {
      const text = code.textContent
      if (!/[a-zA-Z0-9]/.test(text)) return clear(record)
      code.setAttribute('data-dsp-ink', '')
      record.native = true
      return text.length
    }
    if (code.firstChild?.nodeType === 3 && code.firstChild === code.lastChild) {
      return yield* paintText(record, code.firstChild)
    }
    clear(record)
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
      if (!record.code.isConnected || !record.group.near) { forget(record); continue }
      pending.delete(record)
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
    // Chromium repaints registered highlights together when the registry
    // changes. Admit nearby inline fragments as a small group and release
    // them together. A long block always has its own visibility lifetime.
    let batch
    function update(group) {
      const active = group.near > 0
      if (group.active === active) return
      group.active = active
      for (const item of group.items) {
        if (active) schedule(item)
        else forget(item)
      }
    }
    const nearby = new IntersectionObserver(entries => {
      const changed = new Set()
      for (const entry of entries) {
        const record = records.get(entry.target)
        if (!record || record.visible === entry.isIntersecting) continue
        record.visible = entry.isIntersecting
        record.group.near += record.visible ? 1 : -1
        changed.add(record.group)
      }
      for (const group of changed) update(group)
    }, {rootMargin:'96px'})
    function attach(code) {
      if (records.has(code) || !code.closest('[data-chat-flow]') ||
          code.closest('.shiki,[data-code-block-banner],[data-read],[data-diff]')) return
      const small = supported && code.parentElement.tagName !== 'PRE' && !code.firstElementChild && code.textContent.length <= 128
      if (!small || batch?.items.size >= 64) batch = null
      const group = batch ?? {items:new Set(), near:0}
      if (small) batch = group
      const record = { code, group, ranges:[], visible:false }
      group.items.add(record)
      records.set(code, record)
      if (group.active) schedule(record)
      nearby.observe(code)
    }
    function scan(node, visit) {
      if (node.nodeType !== 1) return
      if (node.tagName === 'CODE') visit(node)
      else if (node.firstElementChild) node.querySelectorAll('code').forEach(visit)
    }
    function detach(code) {
      const record = records.get(code)
      if (!record || pane.contains(code)) return
      nearby.unobserve(code)
      record.group.items.delete(record)
      if (record.visible) record.group.near--
      update(record.group)
      forget(record)
      records.delete(code)
    }
    const observer = new MutationObserver(changes => {
      for (const change of changes) {
        const target = change.target.nodeType === 3 ? change.target.parentElement : change.target
        const record = records.get(target?.closest('code'))
        if (record?.group.near) {
          record.work = null
          schedule(record)
        }
        for (const child of change.addedNodes) scan(child, attach)
        for (const child of change.removedNodes) scan(child, detach)
      }
    })
    scan(pane, attach)
    observer.observe(pane, {subtree:true, childList:true, characterData:true})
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
