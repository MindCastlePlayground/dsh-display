// Attach a small transparent surface before the click. A CSS layer first
// inserted during pointerdown cannot be committed if click blocks that frame.
export function createSessionRail() {
  function drawRail() {
    const lanes = new Map()
    let frame, opening
    const scene = data => ({ start:performance.now(), cycle:data.cycle, dark:data.dark })
    function play(lane, state) {
      Object.assign(lane, state, {until:state.start + 15000, quick:false})
      if (!frame) frame = requestAnimationFrame(draw)
    }

    function drawLabel(lane, age, alpha, width) {
      if (width < 160 || age < 100 || lane.quick) return
      const { c, label, cycle, dark } = lane
      const enter = Math.min(1, (age - 100) / 90)
      c.globalAlpha = alpha * enter
      c.font = '500 13px "Segoe UI", "Microsoft YaHei UI", sans-serif'
      const w = Math.ceil(c.measureText(label).width) + 54
      const x = Math.round((width - w) / 2)
      const y = 16 - 4 * (1 - enter) ** 2
      c.beginPath()
      c.roundRect(x + .5, y + .5, w, 32, 16)
      c.fillStyle = dark ? '#1f2a3d' : '#f6faff'
      c.shadowBlur = 10
      c.shadowOffsetY = 2
      c.shadowColor = dark ? 'rgba(0,0,0,.34)' : 'rgba(32,82,165,.16)'
      c.fill()
      c.shadowColor = 'transparent'
      c.strokeStyle = dark ? '#3f5d89' : '#c5daf9'
      c.lineWidth = 1
      c.stroke()
      c.fillStyle = dark ? '#dceaff' : '#164d9e'
      c.textBaseline = 'middle'
      c.fillText(label, x + 37, y + 16)
      // Three strokes move even when the leading edge leaves the pane.
      c.fillStyle = dark ? '#88bdff' : '#3379ea'
      for (let i = 0; i < 3; i++) {
        const h = 5 + 9 * (.5 + .5 * Math.cos(2 * Math.PI * (age / cycle - .16 * i))) ** 2
        c.beginPath()
        c.roundRect(x + 14 + 5 * i, y + 16 - h / 2, 3, h, 1.5)
        c.fill()
      }
    }
    function draw() {
      const now = performance.now()
      let running = false
      for (const [id, lane] of lanes) {
        if (!lane.until) continue
        const { c, until, scale, start, cycle, dark } = lane
        const age = now - start
        const width = c.canvas.width / scale
        c.setTransform(scale, 0, 0, scale, 0, 0)
        c.clearRect(0, 0, width, 68)
        if (now >= until) {
          lane.until = 0
          if (until === start + 15000) self.postMessage({finished:id})
          continue
        }
        running = true
        const alpha = Math.min(1, age / 65, (until - now) / 80)
        const x = ((age / cycle) % 1 * 1.24 - .12) * width
        const band = c.createLinearGradient(x - width * .30, 0, x + width * .18, 0)
        band.addColorStop(0, 'rgba(77,134,255,0)')
        band.addColorStop(.42, dark ? '#7c8fff' : '#7378ed')
        band.addColorStop(.64, dark ? '#72ceff' : '#247cff')
        band.addColorStop(1, 'rgba(63,184,255,0)')
        c.globalAlpha = alpha
        c.fillStyle = band
        c.fillRect(0, 0, width, 3)
        c.globalAlpha = .19 * alpha
        c.save()
        c.translate(x, 0)
        c.scale(width * .26, 55)
        const halo = c.createRadialGradient(0, 0, 0, 0, 0, 1)
        halo.addColorStop(0, 'rgb(61,135,243)')
        halo.addColorStop(1, 'rgba(61,135,243,0)')
        c.fillStyle = halo
        c.fillRect(-1, 0, 2, 1)
        c.restore()
        drawLabel(lane, age, alpha, width)
      }
      frame = running ? requestAnimationFrame(draw) : 0
    }
    self.onmessage = ({ data }) => {
      if (data.canvas) {
        const c = data.canvas.getContext('2d', data.gpu ? {desynchronized:true, willReadFrequently:false} : undefined)
        if (!c) throw new Error('Missing canvas context')
        const lane = {c, scale:1, label:data.label}
        lanes.set(data.id, lane)
        if (opening) play(lane, opening)
        else if (data.initial) play(lane, scene(data))
        c.clearRect(0, 0, data.canvas.width, data.canvas.height)
        self.postMessage({ready:data.id})
      } else if (data.width) {
        const lane = lanes.get(data.id)
        if (!lane) return
        lane.scale = data.scale
        const canvas = lane.c.canvas
        if (canvas.width !== data.width) canvas.width = data.width
        const height = Math.round(68 * lane.scale)
        if (canvas.height !== height) canvas.height = height
      } else if (data.remove) {
        lanes.delete(data.remove)
      } else if (data.cycle) {
        opening = scene(data)
        for (const lane of lanes.values()) play(lane, opening)
      } else if (data.settled) {
        opening = null
      } else {
        const lane = lanes.get(data.done)
        if (!lane?.until) return
        const now = performance.now()
        // No minimum display time. Never introduce a new badge on completion.
        lane.quick = now - lane.start < 110
        lane.until = Math.min(lane.until, now + 80)
      }
    }
  }

  let worker, serial = 0, failed = false
  const lanes = new Map()
  const isDark = () => document.body.hasAttribute('data-ds-dark-theme')
  function historyHint(pane) {
    const first = pane?.querySelector('[data-chat-flow]')?.firstElementChild
    return first?.matches('[class$="_hint"]') ? first : null
  }
  function clearHint(lane) {
    lane.observer?.disconnect()
    lane.hint?.removeAttribute('data-dsp-progress')
    lane.hint = null
  }
  function syncHint(lane) {
    // Retain the original status for assistive technology and hosts without
    // the worker. Suppress only the duplicate visible label in this column.
    lane.hint?.toggleAttribute('data-dsp-progress', lane.width >= 160 && lane.node.hasAttribute('data-ready'))
  }
  function finish(id, lane) {
    clearHint(lane)
    worker?.postMessage({done:id})
  }
  function watchHistory(id, lane, hint) {
    if (hint === lane.hint) return
    clearHint(lane)
    const flow = hint.parentElement
    lane.hint = hint
    syncHint(lane)
    lane.observer = new MutationObserver(() => {
      if (hint.parentElement !== flow) finish(id, lane)
    })
    lane.observer.observe(flow, {childList:true})
  }
  function dispose() {
    worker?.terminate()
    worker = null
    for (const lane of lanes.values()) {
      lane.size.disconnect()
      clearHint(lane)
      lane.node.remove()
    }
    lanes.clear()
  }
  function unavailable() {
    failed = true
    dispose()
  }
  function mount(pane, gpu, label, cycle) {
    if (failed || !window.Worker || !HTMLCanvasElement.prototype.transferControlToOffscreen) return
    if (!pane || (pane.dataset.conversationVariant !== 'main' && !pane.closest('[data-sidechat]'))) return
    const id = ++serial
    const hint = historyHint(pane)
    const node = document.createElement('canvas')
    node.width = 1024
    node.height = 68
    node.className = 'dsp-session-rail'
    node.setAttribute('aria-hidden', 'true')
    try {
      if (!worker) {
        const url = URL.createObjectURL(new Blob(['(', drawRail.toString(), ')()'], {type:'text/javascript'}))
        try { worker = new Worker(url) } finally { URL.revokeObjectURL(url) }
        worker.onerror = unavailable
        worker.onmessage = ({ data }) => {
          const lane = lanes.get(data.ready ?? data.finished)
          if (!lane) return
          if (data.finished) clearHint(lane)
          else {
            lane.node.dataset.ready = ''
            syncHint(lane)
          }
        }
      }
      const canvas = node.transferControlToOffscreen()
      worker.postMessage({id, canvas, gpu, label, initial:!!hint, cycle, dark:isDark()}, [canvas])
    } catch {
      // Restricted Web hosts can disallow blob workers. Keep the CSS sweep.
      unavailable()
      return
    }
    // Observe the rail itself so the worker renders at the final pane width
    // and actual device scale without forcing layout during a session change.
    const size = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width
      if (!w || !lanes.has(id)) return
      lane.width = w
      syncHint(lane)
      const scale = Math.min(Math.max(2, devicePixelRatio), 5120 / w)
      worker?.postMessage({id, width:Math.round(w * scale), scale})
    })
    const lane = {node, size}
    lanes.set(id, lane)
    pane.append(node)
    size.observe(node)
    if (hint) watchHistory(id, lane, hint)
    return () => {
      size.disconnect()
      clearHint(lane)
      // React can unmount the outgoing editor midway through a long commit.
      // Its last frame is still on screen until the replacement is painted.
      // Keep that surface producing frames through the handoff.
      const remove = () => {
        clearHint(lane)
        node.remove()
        if (lanes.delete(id)) worker?.postMessage({remove:id})
      }
      requestAnimationFrame(() => {
        if (node.isConnected) remove()
        else requestAnimationFrame(remove)
      })
    }
  }
  return {
    mount, dispose,
    start(cycle) {
      for (const lane of lanes.values()) clearHint(lane)
      worker?.postMessage({cycle, dark:isDark()})
    },
    stop() {
      worker?.postMessage({settled:true})
      // Each pane can finish at a different time. Only watch the flow's
      // direct children while that column is actually loading.
      for (const [id, lane] of lanes) {
        const hint = historyHint(lane.node.parentElement)
        if (hint) watchHistory(id, lane, hint)
        else finish(id, lane)
      }
    },
  }
}
