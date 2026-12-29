// Attach a small transparent surface before the click. A CSS layer first
// inserted during pointerdown cannot be committed if click blocks that frame.
export function createSessionRail() {
  function drawRail() {
    const lanes = new Map()
    let frame, start, cycle, deadline = 0
    function draw() {
      const now = performance.now()
      const age = now - start
      let running = false
      for (const lane of lanes.values()) {
        if (!lane.until) continue
        const { c, until } = lane
        const { width, height } = c.canvas
        c.clearRect(0, 0, width, height)
        if (now >= until) {
          lane.until = 0
          continue
        }
        running = true
        const alpha = Math.min(1, (age - 70) / 90, (until - now) / 100)
        if (alpha <= 0) continue
        // The leading edge of each column moves in lockstep, even when
        // one of the conversations was replaced partway through a switch.
        const x = ((age / cycle) % 1 * 1.34 - .17) * width
        const band = c.createLinearGradient(x - width * .30, 0, x + width * .17, 0)
        band.addColorStop(0, 'rgba(67,134,225,0)')
        band.addColorStop(.64, 'rgb(61,135,243)')
        band.addColorStop(1, 'rgba(67,134,225,0)')
        c.globalAlpha = alpha
        c.fillStyle = band
        c.fillRect(0, 0, width, 3)
        c.globalAlpha = .14 * alpha
        c.save()
        c.translate(x, 0)
        c.scale(width * .23, height)
        const halo = c.createRadialGradient(0, 0, 0, 0, 0, 1)
        halo.addColorStop(0, 'rgb(61,135,243)')
        halo.addColorStop(1, 'rgba(61,135,243,0)')
        c.fillStyle = halo
        c.fillRect(-1, 0, 2, 1)
        c.restore()
      }
      frame = running ? requestAnimationFrame(draw) : 0
    }
    self.onmessage = ({ data }) => {
      if (data.canvas) {
        const c = data.canvas.getContext('2d', data.gpu ? {desynchronized:true, willReadFrequently:false} : undefined)
        if (!c) throw new Error('Missing canvas context')
        lanes.set(data.id, {c, until:deadline})
        if (!frame && deadline > performance.now()) frame = requestAnimationFrame(draw)
        // Commit the transparent backing store before the first interaction.
        c.clearRect(0, 0, data.canvas.width, data.canvas.height)
        self.postMessage(data.id)
      } else if (data.remove) {
        lanes.delete(data.remove)
      } else if (data.cycle) {
        start = performance.now()
        cycle = data.cycle
        deadline = start + 15000
        for (const lane of lanes.values()) lane.until = deadline
        if (!frame) frame = requestAnimationFrame(draw)
      } else {
        deadline = 0
        const lane = lanes.get(data.done)
        const now = performance.now()
        if (lane?.until) lane.until = Math.min(lane.until, now - start <= 70 ? now : now + 100)
      }
    }
  }

  let worker, serial = 0, failed = false
  const lanes = new Map()
  function dispose() {
    worker?.terminate()
    worker = null
    for (const { node, observer } of lanes.values()) {
      observer?.disconnect()
      node.remove()
    }
    lanes.clear()
  }
  function unavailable() {
    failed = true
    dispose()
  }
  function mount(pane, gpu) {
    if (failed || !window.Worker || !HTMLCanvasElement.prototype.transferControlToOffscreen) return
    if (!pane || (pane.dataset.conversationVariant !== 'main' && !pane.closest('[data-sidechat]'))) return
    const id = ++serial
    const node = document.createElement('canvas')
    node.width = 1024
    node.height = 48
    node.className = 'dsp-session-rail'
    node.setAttribute('aria-hidden', 'true')
    try {
      if (!worker) {
        const url = URL.createObjectURL(new Blob(['(', drawRail.toString(), ')()'], {type:'text/javascript'}))
        try { worker = new Worker(url) } finally { URL.revokeObjectURL(url) }
        worker.onerror = unavailable
        worker.onmessage = ({ data }) => {
          const lane = lanes.get(data)
          if (lane) lane.node.dataset.ready = ''
        }
      }
      const canvas = node.transferControlToOffscreen()
      worker.postMessage({id, canvas, gpu}, [canvas])
    } catch {
      // Restricted Web hosts can disallow blob workers. Keep the CSS sweep.
      unavailable()
      return
    }
    const lane = {node}
    lanes.set(id, lane)
    pane.append(node)
    return () => {
      lane.observer?.disconnect()
      // React can unmount the outgoing editor midway through a long commit.
      // Its last frame is still on screen until the replacement is painted.
      // Keep that surface producing frames through the handoff.
      const remove = () => {
        lane.observer?.disconnect()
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
      for (const lane of lanes.values()) lane.observer?.disconnect()
      worker?.postMessage({cycle})
    },
    stop() {
      // A switch to the home page can leave no editor mounted.
      if (!lanes.size) worker?.postMessage({done:0})
      for (const [id, lane] of lanes) {
        const flow = lane.node.parentElement?.querySelector('[data-chat-flow]')
        const done = () => {
          lane.observer?.disconnect()
          worker?.postMessage({done:id})
        }
        // History may still be loading after the new split is in place.
        // Watch only the children of that column, never the message subtree.
        const hint = flow?.firstElementChild
        if (!hint?.matches('[class$="_hint"]')) {
          done()
        } else {
          lane.observer?.disconnect()
          lane.observer = new MutationObserver(() => {
            if (hint.parentElement !== flow) done()
          })
          lane.observer.observe(flow, {childList:true})
        }
      }
    },
  }
}
