window.__ModuleLoader__.load({
  id: 'dsh-display',
  factory(require) {
function createAlternates() {
  const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v)
  const mix = (a, b, p) => a + (b - a) * p
  const inv = (a, b, v) => clamp((v - a) / (b - a))
  const snap = t => 1 - (1 - clamp(t)) ** 4
  const expo = t => {
    const p = clamp(t)
    return p === 0 ? 0 : p === 1 ? 1 : (1 - Math.pow(2, -9 * p)) / (1 - Math.pow(2, -9))
  }
  const smoother = t => {
    const p = clamp(t)
    return p * p * p * (10 + p * (6 * p - 15))
  }
  const phase = (t, a, b, fn = smoother) => fn(inv(a, b, t))
  const tone = (l, a = 1) => {
    const n = Math.max(0, Math.min(252, Math.round(l)))
    return 'rgba(' + n + ',' + (n + 1) + ',' + (n + 3) + ',' + Math.max(0, Math.min(1, a)) + ')'
  }

  function resolveTarget(w, h, mobile, target) {
    if (target && target.width > 12 && target.height > 12) {
      const tw = target.width
      const th = target.height
      const tx = target.x
      const ty = target.y
      const tr = Math.min(Math.max(0, Number.isFinite(target.radius) ? target.radius : 16), tw / 2, th / 2)
      const ch = Math.max(10, Math.min(th - 8, Number.isFinite(target.caretHeight) && target.caretHeight > 0 ? target.caretHeight : th * 0.44))
      const rawCx = Number.isFinite(target.caretX) ? target.caretX : tx + Math.min(22, tw * 0.08)
      const rawCy = Number.isFinite(target.caretY) ? target.caretY : ty + (th - ch) / 2
      const cx = Math.max(tx + 6, Math.min(tx + tw - 6, rawCx))
      const cy = Math.max(ty + 4, Math.min(ty + th - ch - 4, rawCy))
      return { x: tx, y: ty, w: tw, h: th, r: tr, caretX: cx, caretY: cy, caretH: ch, real: true }
    }
    const tw = mobile ? Math.min(w * 0.86, 360) : Math.min(w * 0.56, 760)
    const th = mobile ? 44 : 52
    const tx = (w - tw) / 2
    const ty = h - th - Math.max(22, h * (mobile ? 0.065 : 0.085))
    const tr = Math.min(18, th / 2)
    const ch = Math.round(th * 0.42)
    return {
      x: tx,
      y: ty,
      w: tw,
      h: th,
      r: tr,
      caretX: tx + Math.min(20, tw * 0.07),
      caretY: ty + (th - ch) / 2,
      caretH: ch,
      real: false,
    }
  }

  function drawCornerBrackets(c, bx, by, bw, bh, br, armX, armY, lineWidth, strokeStyle, alpha) {
    if (alpha <= 0.002 || bw <= 2 || bh <= 2) return
    const hx = bw / 2
    const hy = bh / 2
    const cr = Math.min(Math.max(0, br), hx, hy)
    const ax = Math.max(cr, Math.min(hx * 0.94, armX))
    const ay = Math.max(cr, Math.min(hy * 0.94, armY))
    c.save()
    c.globalAlpha = alpha
    c.strokeStyle = strokeStyle
    c.lineWidth = lineWidth
    c.lineCap = 'square'
    c.lineJoin = 'miter'
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.save()
      c.translate(bx + hx, by + hy)
      c.scale(sx, sy)
      c.beginPath()
      c.moveTo(hx - ax, hy)
      if (cr > 0.35) {
        c.lineTo(hx - cr, hy)
        c.arcTo(hx, hy, hx, hy - cr, cr)
        c.lineTo(hx, hy - ay)
      } else {
        c.lineTo(hx, hy)
        c.lineTo(hx, hy - ay)
      }
      c.stroke()
      c.restore()
    }
    c.restore()
  }

  // Bespoke optical grotesque DSH (136 x 156 per glyph, pitch 162, total 460 x 156)
  let opticalGlyphs
  function getOpticalGlyphs() {
    opticalGlyphs ??= [
      new Path2D('M0 0H62C110 0 136 26 136 78C136 130 110 156 62 156H0ZM34 30V126H60C90 126 102 108 102 78C102 48 90 30 60 30Z'),
      new Path2D('M131 46H96C94 31 84 26 67 26C50 26 39 32 39 42C39 53 49 58 78 64C116 71 135 85 135 113C135 142 109 158 68 158C27 158 2 140 0 106H36C38 122 50 130 69 130C88 130 99 123 99 113C99 102 89 96 60 90C22 83 3 69 3 42C3 14 29 -2 67 -2C106 -2 129 15 131 46Z'),
      new Path2D('M0 0H34V63H102V0H136V156H102V93H34V156H0Z'),
    ]
    return opticalGlyphs
  }

  // Bespoke chamfered technical grotesque DSH (144 x 148 per glyph, pitch 172, total 488 x 148)
  let technicalGlyphs
  function getTechnicalGlyphs() {
    technicalGlyphs ??= [
      new Path2D('M0 0H112L144 32V116L112 148H0ZM34 30H99L110 41V107L99 118H34Z'),
      new Path2D('M0 26L26 0H118L144 26V42H110V34L106 30H38L34 34V56L38 60H118L144 86V122L118 148H26L0 122V106H34V114L38 118H106L110 114V92L106 88H26L0 62Z'),
      new Path2D('M0 0H34V59H110V0H144V148H110V89H34V148H0Z'),
    ]
    return technicalGlyphs
  }

  function drawFrame(c, { w, h, progress, exit, dark, mini, mobile, target }) {
    if (!w || !h) return
    const p = clamp(progress)
    const e = mini ? 0 : clamp(exit)
    const ink = dark ? 245 : 16
    const inkColor = tone(ink)
    const cx = w / 2
    const cy = mini ? h / 2 : h / 2 - h * (mobile ? 0.025 : 0.03)
    const u = mini
      ? Math.min(w / 620, h / 305)
      : mobile
        ? Math.min(w / 680, h / 560)
        : Math.min(w / 940, h / 485)

    const glyphs = getOpticalGlyphs()
    const baseHalfW = (mini ? 286 : 314) * u
    const baseHalfH = (mini ? 124 : 134) * u

    c.save()

    // 1. Optical viewfinder frame acquisition & morph to composer target
    const acquire = mini ? 1 : phase(p, 0, 0.29, expo)
    const expand = 1 + 0.26 * (1 - acquire)
    const heroW = baseHalfW * 2 * expand
    const heroH = baseHalfH * 2 * expand
    const heroX = cx - heroW / 2
    const heroY = cy - heroH / 2

    const dest = mini ? null : resolveTarget(w, h, mobile, target)
    const morph = mini ? 0 : phase(e, 0.08, 0.74, smoother)
    const bx = dest ? mix(heroX, dest.x, morph) : heroX
    const by = dest ? mix(heroY, dest.y, morph) : heroY
    const bw = dest ? mix(heroW, dest.w, morph) : heroW
    const bh = dest ? mix(heroH, dest.h, morph) : heroH
    const br = dest ? mix(0, dest.r, phase(e, 0.22, 0.74, smoother)) : 0

    // Perimeter hairline (connects brackets, then becomes the composer outline)
    const wireIn = mini ? 1 : phase(p, 0.06, 0.30, smoother)
    const wireOut = mini ? 0 : phase(e, 0.78, 0.99, smoother)
    const wireAlpha = wireIn * (1 - wireOut) * (mini ? 0.22 : mix(0.16, 0.46, phase(e, 0.24, 0.68, smoother)))
    if (wireAlpha > 0.002) {
      c.save()
      c.beginPath()
      c.roundRect(bx, by, bw, bh, br)
      c.strokeStyle = tone(ink, wireAlpha)
      c.lineWidth = Math.max(1, (mini ? 1.1 : 1.15))
      c.stroke()
      c.restore()
    }

    // Precision corner brackets (sharp 90deg viewfinder -> smoothly hug composer rounded corners)
    const bracketIn = mini ? 1 : phase(p, 0, 0.14, snap)
    const bracketOut = mini ? 0 : phase(e, 0.66, 0.94, smoother)
    const bracketAlpha = bracketIn * (1 - bracketOut) * (mini ? 0.96 : mix(0.94, 0.78, morph))
    const armHero = (mini ? 48 : 34) * u
    const armTarget = Math.max(br + 5, Math.min(26, bh * 0.44))
    const armX = mix(armHero, armTarget, morph)
    const armY = mix(armHero, armTarget, morph)
    const bracketW = mini ? Math.max(1.7, 13 * u) : mix(Math.max(1.8, 2.8 * u), 1.6, morph)
    drawCornerBrackets(c, bx, by, bw, bh, br, armX, armY, bracketW, inkColor, bracketAlpha)

    // Midpoint optical registration ticks on the 4 frame edges (fade as frame morphs)
    const ticksAlpha = (mini ? 0.45 : phase(p, 0.10, 0.34, smoother) * (1 - phase(e, 0.06, 0.42, smoother)) * 0.42)
    if (ticksAlpha > 0.005) {
      const tick = (mini ? 14 : 11) * u
      const midX = bx + bw / 2
      const midY = by + bh / 2
      c.save()
      c.strokeStyle = tone(ink, ticksAlpha)
      c.lineWidth = Math.max(1, 1.15)
      c.beginPath()
      // Top & bottom center ticks
      c.moveTo(midX, by - tick * 0.55)
      c.lineTo(midX, by + tick * 0.55)
      c.moveTo(midX, by + bh - tick * 0.55)
      c.lineTo(midX, by + bh + tick * 0.55)
      // Left & right center ticks
      c.moveTo(bx - tick * 0.55, midY)
      c.lineTo(bx + tick * 0.55, midY)
      c.moveTo(bx + bw - tick * 0.55, midY)
      c.lineTo(bx + bw + tick * 0.55, midY)
      c.stroke()
      c.restore()
    }

    // Subtle secondary calibration hairlines outside top-left & bottom-right corners (full mode)
    if (!mini) {
      const auxAlpha = phase(p, 0.14, 0.38, smoother) * (1 - phase(e, 0.02, 0.32, smoother)) * 0.24
      if (auxAlpha > 0.005) {
        c.save()
        c.strokeStyle = tone(ink, auxAlpha)
        c.lineWidth = 1
        const g = 10 * u
        const bar = 24 * u
        c.beginPath()
        // Short external scale marks on top edge
        for (let k = 0; k < 4; k++) {
          const sx = heroX + 46 * u + k * 9 * u
          const hTick = k === 0 ? 7 * u : 4 * u
          c.moveTo(sx, heroY - g)
          c.lineTo(sx, heroY - g - hTick)
        }
        // Bottom-right calibration bar
        c.moveTo(heroX + heroW - 46 * u - bar, heroY + heroH + g + 3 * u)
        c.lineTo(heroX + heroW - 46 * u, heroY + heroH + g + 3 * u)
        c.stroke()
        c.restore()
      }
    }

    // 2. Hero DSH glyphs with split-image rangefinder focus & symmetric optical shutter exit
    const textClear = mini ? 0 : phase(e, 0, 0.34, smoother)
    if (textClear < 0.995) {
      c.save()
      // Symmetric horizontal optical aperture closes cleanly toward the center axis on exit
      const halfAperture = baseHalfH * (1 - textClear)
      c.beginPath()
      c.rect(cx - baseHalfW - 40 * u, cy - halfAperture, (baseHalfW + 40 * u) * 2, Math.max(0, halfAperture * 2))
      c.clip()

      c.translate(cx, cy)
      c.scale(u, u)
      c.translate(-230, -78)

      for (let i = 0; i < 3; i++) {
        const start = 0.07 + i * 0.065
        const focus = mini ? 1 : phase(p, start, start + 0.31, snap)
        if (focus <= 0.001) continue
        const ox = i * 162
        const defocus = 1 - focus
        const alphaOut = 1 - textClear

        // Split-image rangefinder hairline registration ghosts converging into focus
        if (!mini && defocus > 0.015) {
          const split = 26 * defocus
          const ghostAlpha = Math.sin(Math.PI * clamp(focus * 1.15)) * 0.52 * alphaOut
          if (ghostAlpha > 0.004) {
            c.save()
            c.strokeStyle = tone(ink, ghostAlpha)
            c.lineWidth = 1.35 / Math.max(0.4, u)
            c.translate(ox - split, 0)
            c.stroke(glyphs[i])
            c.translate(split * 2, 0)
            c.stroke(glyphs[i])
            c.restore()
          }
        }

        // Solid optical fill revealed through a crisp center-out aperture slit
        const slit = mini ? 1 : phase(p, start + 0.04, start + 0.28, expo)
        if (slit > 0.002) {
          c.save()
          c.translate(ox, 0)
          if (!mini && slit < 0.999) {
            const halfBand = 84 * slit
            c.beginPath()
            c.rect(-6, 78 - halfBand, 148, halfBand * 2)
            c.clip()
          }
          c.fillStyle = tone(ink, clamp(focus * 1.35) * alphaOut)
          c.fill(glyphs[i], 'evenodd')
          c.restore()
        }
      }
      c.restore()

      // Clean architectural caption beneath the optical frame (full mode only)
      if (!mini) {
        const capIn = phase(p, 0.22, 0.48, smoother)
        const capOut = phase(e, 0, 0.28, smoother)
        const capAlpha = capIn * (1 - capOut) * 0.78
        if (capAlpha > 0.004) {
          const capY = cy + baseHalfH + (mobile ? 38 : 30) * u + (1 - capIn) * 8 * u - capOut * 10 * u
          const fontSize = Math.max(11, Math.round((mobile ? 23 : 16) * u))
          c.save()
          c.font = '600 ' + fontSize + 'px "Segoe UI", Arial, sans-serif'
          c.letterSpacing = (mobile ? 3.2 : 4.6) * Math.max(0.7, u) + 'px'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.fillStyle = tone(ink, capAlpha)
          c.fillText('DEEPSEEK HARNESS', cx, capY)
          c.restore()
        }
      }
    }

    // Crisp center optical shutter glint as aperture seals during exit
    if (!mini && e > 0.04 && e < 0.42) {
      const glint = Math.sin(Math.PI * inv(0.04, 0.42, e))
      const glintHalf = baseHalfW * 0.88 * (1 - phase(e, 0.16, 0.42, expo))
      if (glint > 0.01 && glintHalf > 2) {
        c.save()
        c.strokeStyle = tone(ink, glint * 0.36)
        c.lineWidth = 1.1
        c.beginPath()
        c.moveTo(cx - glintHalf, cy)
        c.lineTo(cx + glintHalf, cy)
        c.stroke()
        c.restore()
      }
    }

    // 3. Final optical caret focus lock inside the composer target
    if (!mini && dest && e > 0.42) {
      const lockIn = phase(e, 0.46, 0.74, expo)
      const lockOut = phase(e, 0.84, 1.0, smoother)
      const caretAlpha = lockIn * (1 - lockOut)
      if (caretAlpha > 0.004) {
        const caretMidY = dest.caretY + dest.caretH / 2
        // Converging horizontal hairline guides that collapse into the caret
        const guideSpread = (1 - lockIn) * 18
        const guideAlpha = Math.sin(Math.PI * lockIn) * 0.42 * (1 - lockOut)
        if (guideAlpha > 0.004) {
          c.save()
          c.strokeStyle = tone(ink, guideAlpha)
          c.lineWidth = 1
          c.beginPath()
          c.moveTo(dest.caretX - guideSpread - 8, caretMidY)
          c.lineTo(dest.caretX - guideSpread - 2, caretMidY)
          c.moveTo(dest.caretX + guideSpread + 2, caretMidY)
          c.lineTo(dest.caretX + guideSpread + 8, caretMidY)
          c.stroke()
          c.restore()
        }

        // Crisp vertical input caret aligned with target.caretX / caretY / caretHeight
        const ch = dest.caretH * mix(0.45, 1, lockIn)
        c.save()
        c.fillStyle = tone(ink, caretAlpha * 0.92)
        c.fillRect(dest.caretX - 1, caretMidY - ch / 2, 2, ch)
        c.restore()
      }
    }

    c.restore()
  }

  function drawVernier(c, { w, h, progress, exit, dark, mini, mobile, target }) {
    if (!w || !h) return
    const p = clamp(progress)
    const e = mini ? 0 : clamp(exit)
    const ink = dark ? 245 : 16
    const cx = w / 2
    const cy = mini ? h / 2 - h * 0.06 : h / 2 - h * (mobile ? 0.035 : 0.04)
    const u = mini
      ? Math.min(w / 620, h / 285)
      : mobile
        ? Math.min(w / 700, h / 560)
        : Math.min(w / 960, h / 475)

    const glyphs = getTechnicalGlyphs()
    const railHalf = (mini ? 268 : 302) * u
    const heroRailY = cy + (mini ? 96 : 106) * u
    const dest = mini ? null : resolveTarget(w, h, mobile, target)

    // Caliper horizontal scan progress: sweeps left->right during intro, right->left on exit
    const railIn = mini ? 1 : phase(p, 0, 0.21, expo)
    const scanForward = mini ? 0.70 : phase(p, 0.09, 0.49, snap)
    const scanBack = mini ? 0 : phase(e, 0, 0.42, smoother)
    const scanFrac = mini ? 0.70 : scanForward * (1 - scanBack)
    const heroLeft = cx - railHalf
    const heroRight = cx + railHalf
    const heroSpan = heroRight - heroLeft
    const heroBladeX = heroLeft + heroSpan * scanFrac

    c.save()

    // 1. Hero chamfered DSH: blueprint wireframe ahead of caliper, solid ink behind caliper
    const foldOut = mini ? 0 : phase(e, 0.16, 0.50, smoother)
    const wireBaseIn = mini ? 1 : phase(p, 0.03, 0.22, smoother)
    if (foldOut < 0.995) {
      const solidLeft = heroLeft - 24 * u
      const bladeW = Math.max(0, heroBladeX - solidLeft)
      const wireX = heroBladeX
      const wireW = Math.max(0, heroRight + 24 * u - wireX)

      // Subtle cap-height drafting guide lines (full mode, intro only)
      if (!mini) {
        const guideAlpha = wireBaseIn * (1 - phase(e, 0, 0.26, smoother)) * 0.11
        if (guideAlpha > 0.003) {
          c.save()
          c.strokeStyle = tone(ink, guideAlpha)
          c.lineWidth = 1
          const gHalf = railHalf * railIn
          c.beginPath()
          c.moveTo(cx - gHalf, cy - 74 * u)
          c.lineTo(cx + gHalf, cy - 74 * u)
          c.moveTo(cx - gHalf, cy + 74 * u)
          c.lineTo(cx + gHalf, cy + 74 * u)
          c.stroke()
          c.restore()
        }
      }

      // Wireframe region (right of the blade: un-scanned blueprint or trailing wake during return sweep)
      const wireAlpha = mini
        ? 0.62
        : wireBaseIn * (e > 0 ? (1 - phase(e, 0.22, 0.48, smoother)) * 0.46 : 0.36)
      if (wireW > 0.5 && wireAlpha > 0.004) {
        const clipW = e > 0 ? Math.min(wireW, 240 * u * (1 - phase(e, 0.26, 0.48, smoother))) : wireW
        if (clipW > 0.5) {
          c.save()
          c.beginPath()
          c.rect(wireX, cy - 110 * u, clipW, 220 * u)
          c.clip()
          c.translate(cx, cy)
          c.scale(u, u)
          c.translate(-244, -74)
          c.strokeStyle = tone(ink, wireAlpha)
          c.lineWidth = (mini ? 2.1 : 1.35) / Math.max(0.35, u)
          for (let i = 0; i < 3; i++) {
            c.save()
            c.translate(i * 172, 0)
            c.stroke(glyphs[i])
            c.restore()
          }
          c.restore()
        }
      }

      // Solid high-contrast region (left of the blade)
      if (bladeW > 0.5 && scanFrac > 0.002) {
        c.save()
        c.beginPath()
        c.rect(solidLeft, cy - 110 * u, bladeW, 220 * u)
        c.clip()
        c.translate(cx, cy)
        c.scale(u, u)
        c.translate(-244, -74)
        c.fillStyle = tone(ink, 1 - phase(e, 0.34, 0.48, smoother))
        for (let i = 0; i < 3; i++) {
          c.save()
          c.translate(i * 172, 0)
          c.fill(glyphs[i], 'evenodd')
          c.restore()
        }
        c.restore()

        // Crisp optical scan trail immediately behind the blade during motion
        if (!mini) {
          const moving = (p > 0.09 && p < 0.52) || (e > 0.01 && e < 0.43)
          if (moving) {
            const trailW = 46 * u
            const dir = e > 0 ? 1 : -1
            const x0 = heroBladeX
            const x1 = heroBladeX + dir * trailW
            const grad = c.createLinearGradient(x0, 0, x1, 0)
            const strength = e > 0 ? 0.11 * (1 - scanBack) : 0.13 * Math.sin(Math.PI * scanForward)
            grad.addColorStop(0, tone(ink, strength))
            grad.addColorStop(1, tone(ink, 0))
            c.save()
            c.fillStyle = grad
            c.fillRect(Math.min(x0, x1), cy - 84 * u, Math.abs(x1 - x0), 168 * u)
            c.restore()
          }
        }
      }

      // Tracked editorial caption revealed by the scanning blade beneath the rail (full mode)
      if (!mini) {
        const capAlpha = phase(p, 0.14, 0.34, smoother) * (1 - phase(e, 0, 0.28, smoother)) * 0.78
        if (capAlpha > 0.004 && bladeW > 0.5) {
          const capY = heroRailY + (mobile ? 36 : 28) * u
          const fontSize = Math.max(11, Math.round((mobile ? 23 : 16) * u))
          c.save()
          c.beginPath()
          c.rect(solidLeft, capY - fontSize, bladeW + 12 * u, fontSize * 2)
          c.clip()
          c.font = '600 ' + fontSize + 'px "Segoe UI", Arial, sans-serif'
          c.letterSpacing = (mobile ? 3.2 : 4.8) * Math.max(0.7, u) + 'px'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.fillStyle = tone(ink, capAlpha)
          c.fillText('DEEPSEEK HARNESS', cx, capY)
          c.restore()
        }
      }
    }

    // 2. Graduated vernier datum rail -> glides down to dock along the composer baseline
    const railMove = mini ? 0 : phase(e, 0.26, 0.74, smoother)
    const railRetract = mini ? 0 : phase(e, 0.68, 0.92, smoother)
    const heroCurHalf = railHalf * railIn
    const startL = cx - heroCurHalf
    const startR = cx + heroCurHalf
    const endL = dest ? dest.x + dest.r * 0.55 : startL
    const endR = dest ? dest.x + dest.w - dest.r * 0.55 : startR
    const endY = dest ? dest.y + dest.h : heroRailY

    const curY = mix(heroRailY, endY, railMove)
    const rawL = mix(startL, endL, railMove)
    const rawR = mix(startR, endR, railMove)
    const anchorX = dest ? dest.caretX : cx
    const railL = mix(rawL, anchorX, railRetract)
    const railR = mix(rawR, anchorX, railRetract)
    const railAlpha = (mini ? 0.88 : phase(p, 0, 0.14, snap) * (1 - phase(e, 0.74, 0.94, smoother)))

    if (railAlpha > 0.004 && railR - railL > 1) {
      c.save()
      c.strokeStyle = tone(ink, railAlpha * (mini ? 0.85 : mix(0.68, 0.45, railMove)))
      c.lineWidth = mini ? Math.max(1.3, 4.5 * u) : 1.2
      c.beginPath()
      c.moveTo(railL, curY)
      c.lineTo(railR, curY)
      c.stroke()

      // Graduated vernier tick marks + crisp end stops along the rail
      const tickFade = 1 - (mini ? 0 : phase(e, 0.34, 0.72, smoother))
      if (tickFade > 0.01) {
        const count = mini ? 16 : 30
        const majorStep = mini ? 4 : 5
        const tickBase = (mini ? 16 : 8) * u
        c.strokeStyle = tone(ink, railAlpha * tickFade * (mini ? 0.72 : 0.46))
        c.lineWidth = mini ? Math.max(1, 3.2 * u) : 1
        c.beginPath()
        for (let i = 0; i <= count; i++) {
          const tx = mix(railL, railR, i / count)
          const major = i % majorStep === 0
          const th = major ? tickBase : tickBase * 0.5
          c.moveTo(tx, curY - (i === 0 || i === count ? tickBase * 0.45 : 0))
          c.lineTo(tx, curY + th)
        }
        c.stroke()
      }
      c.restore()
    }

    // 3. Vertical caliper blade -> glides in sync with the rail and settles into the composer caret
    const bladeMove = railMove
    const bladeSettle = mini ? 0 : phase(e, 0.52, 0.80, smoother)
    const bladeIn = mini ? 1 : phase(p, 0.05, 0.16, snap)
    const bladeOut = mini ? 0 : phase(e, 0.85, 1.0, smoother)
    const bladeAlpha = bladeIn * (1 - bladeOut)

    if (bladeAlpha > 0.004) {
      const bx = dest ? mix(heroBladeX, dest.caretX, bladeMove) : heroBladeX
      const heroTop = cy - (mini ? 92 : 90) * u
      const bTop = dest ? mix(heroTop, dest.caretY, bladeMove) : heroTop
      const bBotRail = curY + (mini ? 8 : 5) * u * (1 - bladeMove)
      const bBot = dest ? mix(bBotRail, dest.caretY + dest.caretH, bladeSettle) : bBotRail
      const bWidth = mini ? Math.max(1.8, 7.5 * u) : mix(1.8, 2.0, bladeMove)

      c.save()
      c.fillStyle = tone(ink, bladeAlpha * 0.94)
      c.fillRect(bx - bWidth / 2, bTop, bWidth, Math.max(1, bBot - bTop))

      // Sharp vernier diamond/triangle index pointers riding along the rail (retract cleanly into caret)
      const ptrScale = 1 - phase(e, 0.40, 0.74, smoother)
      if (ptrScale > 0.04) {
        const s = (mini ? 12 : 6.2) * u * ptrScale
        c.beginPath()
        // Lower vernier pointer riding along the rail
        c.moveTo(bx, curY - s * 1.15)
        c.lineTo(bx + s * 0.85, curY + s * 0.25)
        c.lineTo(bx - s * 0.85, curY + s * 0.25)
        c.closePath()
        // Upper alignment notch
        c.moveTo(bx, bTop + s * 1.1)
        c.lineTo(bx + s * 0.7, bTop - s * 0.2)
        c.lineTo(bx - s * 0.7, bTop - s * 0.2)
        c.closePath()
        c.fill()
      }
      c.restore()
    }

    // 4. Composer perimeter calibration trace (sweeps cleanly around target box on arrival)
    if (!mini && dest && e > 0.44) {
      const trace = phase(e, 0.46, 0.84, expo)
      const traceOut = phase(e, 0.76, 0.96, smoother)
      const traceAlpha = Math.min(1, trace * 2.5) * (1 - traceOut) * 0.46
      if (traceAlpha > 0.004) {
        const perim = 2 * (dest.w + dest.h) - (8 - 2 * Math.PI) * dest.r
        c.save()
        c.beginPath()
        c.roundRect(dest.x, dest.y, dest.w, dest.h, dest.r)
        c.strokeStyle = tone(ink, traceAlpha)
        c.lineWidth = 1.25
        c.setLineDash([perim * trace, perim + 8])
        c.lineDashOffset = 0
        c.stroke()
        c.setLineDash([])
        c.restore()
      }
    }

    c.restore()
  }

  return [
    {
      id: 'frame',
      title: '取景',
      en: 'Viewfinder',
      idea: '光学取景框先合拢定焦，退场时四角柔化，直接落成输入区边框。',
      duration: 1460,
      draw: drawFrame,
      loader: [
        'box-sizing:border-box',
        'background-origin:content-box',
        'background-repeat:no-repeat',
        'background-image:' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(currentColor,currentColor)',
        'background-position:0 0,0 0,100% 0,100% 0,0 100%,0 100%,100% 100%,100% 100%,50% 50%,50% 50%',
        'background-size:32% 1.8px,1.8px 38%,32% 1.8px,1.8px 38%,32% 1.8px,1.8px 38%,32% 1.8px,1.8px 38%,24% 1.6px,1.6px 30%',
        'animation:dsp-frame 1.42s cubic-bezier(.22,1,.36,1) infinite',
      ].join(';'),
      keyframes: `@keyframes dsp-frame {
  0%, 100% { padding: 0; opacity: .58; }
  36%, 58% { padding: 2px 3px; opacity: 1; }
  78% { padding: 1px 1.5px; opacity: .76; }
}`,
    },
    {
      id: 'vernier',
      title: '游标',
      en: 'Vernier',
      idea: '标尺游标横扫显形，退场时收束为底轨，准线停在输入光标处。',
      duration: 1560,
      draw: drawVernier,
      loader: [
        'background-repeat:no-repeat',
        'background-image:' +
          'linear-gradient(currentColor,currentColor),' +
          'linear-gradient(90deg,color-mix(in srgb,currentColor 28%,transparent),color-mix(in srgb,currentColor 28%,transparent)),' +
          'linear-gradient(currentColor,currentColor),' +
          'repeating-linear-gradient(90deg,currentColor 0 1.4px,transparent 1.4px 4px)',
        'background-position:0% 8%,0 24%,0 100%,0 94%',
        'background-size:2px 66%,0% 38%,100% 1.5px,100% 4px',
        'animation:dsp-vernier 1.48s cubic-bezier(.32,0,.18,1) infinite',
      ].join(';'),
      keyframes: `@keyframes dsp-vernier {
  0%, 100% { background-position: 0% 8%, 0 24%, 0 100%, 0 94%; background-size: 2px 66%, 0% 38%, 100% 1.5px, 100% 4px; opacity: .72; }
  46%, 56% { background-position: 100% 8%, 0 24%, 0 100%, 0 94%; background-size: 2px 66%, 100% 38%, 100% 1.5px, 100% 4px; opacity: 1; }
}`,
    },
  ]
}
function createDisplay(alternates) {
  const key = 'dsh-display.v1'
  const additions=Object.fromEntries(alternates.map(item=>[item.id,item]))
  const durations = { glyph: 1420, gate: 1480, caret: 1680,
    ...Object.fromEntries(alternates.map(item=>[item.id,item.duration])), matrix: 1610 }
  const exitAt = .59
  const modes = Object.keys(durations)
  const sizes = [0,12,13,14,15,16]
  const defaults = { mode: 'caret', text: true, ink: 'color', minimum: 14, splash: true, motion: true, loading: true }
  function read() {
    const raw = localStorage.getItem(key)
    if (!raw) return { ...defaults }
    const state = JSON.parse(raw)
    return Object.fromEntries(Object.entries(defaults).map(([k, fallback]) => {
      const valid = k === 'mode' ? modes.includes(state?.mode)
        : k === 'minimum' ? sizes.includes(state?.minimum)
        : k === 'ink' ? ['color', 'plain', 'system'].includes(state?.ink) : typeof state?.[k] === 'boolean'
      return [k, valid ? state[k] : fallback]
    }))
  }

  const clamp = t => Math.max(0, Math.min(1, t))
  const ease = t => 1 - (1 - clamp(t)) ** 3
  const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))

  const mix = (a,b,p) => a+(b-a)*p
  const phase = (t,start,end) => smooth((t-start)/(end-start))
  const settle = t => { const p=clamp(t); return p*p*p*(10+p*(6*p-15)) }
  const gray = (l, a = 1) => {
    const n = Math.round(l)
    return 'rgba(' + n + ',' + (n + 1) + ',' + (n + 3) + ',' + a + ')'
  }

  // Custom letterforms with a shared cap height and stroke width.
  let letters
  function glyph(c,t,dark,exit) {
    letters ??= [
      new Path2D('M0 0H73C134 0 169 29 169 98S134 196 73 196H0ZM48 43V153H72Q119 153 119 98T72 43Z'),
      new Path2D('M163 60H114C112 43 99 36 80 36C61 36 51 43 51 55C51 67 65 71 96 77C145 86 166 102 166 137C166 179 133 199 82 199C33 199 2 177 0 133H50C53 153 67 161 85 161C106 161 117 154 117 142C117 131 104 126 73 120C25 111 3 94 3 59C3 20 36 -3 81 -3C132 -3 160 21 163 60Z'),
      new Path2D('M0 0H48V75H115V0H163V196H115V117H48V196H0Z'),
    ]
    const ink = dark ? 245 : 15
    const paper = dark ? 18 : 249
    const depth = (1 + (1-ease(t*1.6))*.95) * (1-phase(exit,0,.52))
    c.save()
    c.transform(.974,0,-.126,1,-224,-118)
    for (const i of [2,1,0]) {
      const k = ease((t-i*.072+.04)*2.45)
      const x = i*177
      c.save()
      const turn = settle((exit-.05*i)/.68)*Math.PI/2
      const face = Math.max(.007,Math.cos(turn))
      // Pivot around the actual baseline so the foot of the letter never skids.
      c.translate(x-21*(1-k), (1-k)*(i===1?-96:96)+196)
      c.transform(1,0,.064*Math.sin(turn),face,0,0)
      c.translate(0,-196)
      const opacity=1-phase(exit,.21+.05*i,.73+.05*i)
      // Spaced impressions of the same glyph turn into an inked edge.
      for(let j=17; depth>.015 && j>0; j--) {
        const z = j/17
        c.save()
        c.translate(-j*2.06*depth, j*2.48*depth)
        c.globalAlpha = opacity*clamp(k*2.6)*(.97-.46*z)
        c.fillStyle = gray(paper+(ink-paper)*(.42-.36*z))
        c.strokeStyle = gray(ink,.8)
        c.lineWidth=.95
        c.fill(letters[i],'evenodd')
        c.stroke(letters[i])
        c.restore()
      }
      c.strokeStyle = gray(ink,.85)
      c.globalAlpha = opacity*clamp(k*2)
      c.lineWidth = 1.1
      c.fillStyle = gray(paper)
      c.fill(letters[i],'evenodd')
      c.stroke(letters[i])
      c.clip(letters[i],'evenodd')
      const edge = smooth((t-i*.057+.04)*2.05)
      const thickness=2+6*smooth((t-.27-.07*i)*3.2)
      c.fillStyle = gray(ink)
      if (thickness===8) c.fillRect(-1,-4,172,206)
      else for(let j=0; j<26; j++) {
        c.fillRect(-1,j*8-4,172*clamp(edge*1.8-.64*j/25),thickness)
      }
      c.restore()
    }
    c.restore()
  }

  // Geometry is local to the canvas. Never move the editor, its selection or focus.
  function composerRect(canvas) {
    const root=canvas.getRootNode()
    const focused=root.activeElement?.closest('[data-composer-card]')
    const cards=focused ? [focused] : root.querySelectorAll('[data-composer-card]')
    if (!cards.length) return null
    const view=canvas.getBoundingClientRect()
    if(!view.width || !view.height) return null
    const sx=canvas.clientWidth/view.width, sy=canvas.clientHeight/view.height
    for(const card of cards) {
      const input=card.querySelector('[data-composer-input]')
      if (!input) continue
      const box=card.getBoundingClientRect(), r=input.getBoundingClientRect()
      if (!box.width || !box.height || !r.width || !r.height ||
          box.bottom<=view.top || box.top>=view.bottom || box.left>=view.right || box.right<=view.left) continue
      const style=getComputedStyle(input)
      if(style.visibility!=='visible') continue
      const n=value=>parseFloat(value)||0
      const size=n(style.fontSize)
      const firstLine=n(style.lineHeight)||size*1.3
      const single=input.tagName==='INPUT'
      let left=(r.left-view.left)*sx+n(style.paddingLeft)+n(style.borderLeftWidth)
      let top=(r.top-view.top)*sy+(single ? r.height*sy/2 : n(style.paddingTop)+n(style.borderTopWidth)+firstLine/2)
      let height=Math.min(size*1.25,firstLine)
      const selection=root===document && root.activeElement===input && document.getSelection()
      const range=selection?.isCollapsed && selection.rangeCount && selection.getRangeAt(0)
      const tip=range && input.contains(range.startContainer) && range.getBoundingClientRect()
      if (tip?.height && tip.top>=r.top && tip.bottom<=r.bottom) {
        left=(tip.left-view.left)*sx
        top=(tip.top+tip.height/2-view.top)*sy
        height=tip.height*sy
      }
      return {
        x:(box.left-view.left)*sx, y:(box.top-view.top)*sy,
        width:box.width*sx, height:box.height*sy,
        radius:Math.min(n(getComputedStyle(card).borderTopLeftRadius),box.height*sy/2),
        caretX:left, caretY:top-height/2, caretHeight:height,
        showCaret:single ? !input.value : input.isContentEditable && (tip?.height>0 || !input.textContent),
      }
    }
    return null
  }

  // The dash becomes the spine of the composer. Unfold its contour before
  // revealing the real input, then leave only the insertion point.
  function openComposer(c,exit,ink,start,target) {
    const dock=settle((exit-.156)/.375)
    const stretch=settle((exit-.197)/.386)
    const open=settle((exit-.39)/.32)
    const taper=settle((exit-.04)/.36)
    const cx=target.x+target.width/2, cy=target.y+target.height/2
    const x=mix(start.x,cx,dock)
    const y=mix(start.y,cy,dock)+Math.min(16,target.height*.2)*Math.sin(Math.PI*dock)
    const width=mix(start.width,target.width,stretch)
    const height=mix(mix(start.height,3,taper),target.height,open)
    const radius=mix(taper*1.5,target.radius,open)
    const contour=new Path2D()
    contour.roundRect(x-width/2,y-height/2,width,height,radius)
    c.save()
    c.fillStyle=c.strokeStyle=ink
    c.globalAlpha=1-phase(exit,.362,.498)
    c.fill(contour)
    c.globalAlpha=phase(exit,.335,.445)*(1-phase(exit,.5,.965))
    c.lineWidth=mix(2.4,1.05,open)
    c.stroke(contour)
    if (target.showCaret) {
      const land=settle((exit-.48)/.32)
      const cursorX=mix(x-width/2+radius,target.caretX,land)
      const cursorY=mix(y,target.caretY+target.caretHeight/2,land)
      const cw=mix(3,1.55,land), ch=mix(2,target.caretHeight,land)
      c.globalAlpha=phase(exit,.51,.675)*(1-phase(exit,.84,.998))
      c.fillRect(cursorX-cw/2,cursorY-ch/2,cw,ch)
    }
    c.restore()
  }

  // Both rows occupy eight cells. Their shared baseline spacing also leaves
  // clearance for the p above the n, including the inverted key while typing.
  const cell=600, cap=620, pitch=704
  let titleLines, promptMark
  function wordmark() {
    const paths={
      D: 'M26 0H280C470 0 578 104 578 279V341C578 516 470 620 280 620H26ZM207 158V462H268C354 462 392 418 392 330V290C392 202 354 158 268 158Z',
      e: 'M576 294H198C207 353 246 384 308 384Q376 384 404 343H570C542 450 448 508 300 508C126 508 22 411 22 250C22 97 127 -8 300 -8C475 -8 576 85 576 254ZM199 194H400Q385 111 300 111Q217 111 199 194Z',
      p: 'M26 0H196V55Q248 -8 348 -8C486 -8 578 96 578 250C578 404 486 508 348 508Q252 508 204 450V620H26ZM199 250C199 320 241 363 300 363C360 363 400 320 400 250C400 180 360 137 300 137C241 137 199 180 199 250Z',
      S: 'M570 194H384C380 153 352 131 295 131C245 131 217 148 217 177C217 207 245 219 304 230L387 246C510 269 578 321 578 431C578 562 475 630 299 630C118 630 22 556 18 413H205C210 462 241 487 304 487C363 487 390 470 390 438C390 412 365 398 308 387L215 369C93 345 31 289 31 187C31 61 136 -10 297 -10C471 -10 565 62 570 194Z',
      k: 'M26 0H204V311L363 120H574L388 330L586 620H368L264 450L204 515V620H26Z',
      H: 'M26 0H207V227H393V0H574V620H393V388H207V620H26Z',
      a: 'M574 0V500H404V445Q352 508 252 508C114 508 22 404 22 250C22 96 114 -8 252 -8Q352 -8 404 55V0ZM401 250C401 180 359 137 300 137C240 137 200 180 200 250C200 320 240 363 300 363C359 363 401 320 401 250Z',
      r: 'M26 0H196V79C228 21 282 -8 365 -8C490 -8 564 67 564 204H390Q386 137 306 137Q204 137 204 257V500H26Z',
      n: 'M26 0H196V64Q249 -8 365 -8C506 -8 574 70 574 210V500H396V243Q396 140 307 140Q204 140 204 257V500H26Z',
      s: 'M560 163H384Q376 111 295 111Q218 111 218 147Q218 172 279 178L389 191Q569 213 569 341C569 452 467 508 301 508C125 508 34 451 27 337H205Q214 390 305 390Q387 390 387 353Q387 327 326 321L219 308Q39 287 39 156C39 50 136 -8 299 -8Q545 -8 560 163Z',
    }
    return ['DeepSeek','Harness'].map(text => {
      const outline=new Path2D(), joins=[]
      for (let i=0; i<text.length; i++) {
        const ch=text[i]
        const y=/[eparns]/.test(ch) ? 120 : 0
        outline.addPath(new Path2D(paths[ch]),new DOMMatrix([1,0,0,1,i*cell,y]))
        if (ch==='e' && text[i-1]==='e') joins.push(i*cell)
      }
      return {text,outline,joins}
    })
  }

  function typeLine(c,line,ink,paper,n,highlight) {
    if (!n) return
    const width=n*cell
    function print(tone) {
      c.fillStyle=tone
      c.fill(line.outline,'evenodd')
      // Join the two e crossbars only after the second key arrives.
      for (const x of line.joins) if (x<width) c.fillRect(x-35,314,70,100)
    }
    c.save()
    c.beginPath()
    c.rect(0,-42,width,824)
    c.clip()
    print(ink)
    if (highlight>0) {
      const ch=line.text[n-1]
      const top=/[eparns]/.test(ch) ? 78 : -42
      const bottom=ch==='p' ? 782 : 662
      c.beginPath()
      c.rect(width-highlight,top,highlight,bottom-top)
      c.fill()
      c.clip()
      print(paper)
    }
    c.restore()
  }

  function caret(c,t,dark,exit,miniature,linked) {
    const ink=dark ? 246 : 16
    const paper=dark ? 18 : 247
    const retreat=settle(exit/.72)
    const indent=650
    const left=miniature ? -510 : -(indent+8*cell)/2+160*(1-smooth((t-.08)*2.35))
    promptMark ??= new Path2D('M0 -247L442 -76V76L0 247V85L220 0L0 -85Z')
    c.save()
    c.translate(left,0)
    c.fillStyle=gray(ink)
    c.save()
    c.translate(110*retreat,miniature ? 0 : -pitch/2+20-100*retreat)
    c.globalAlpha=1-phase(exit,.01,.35)
    c.scale(ease(t*6),1)
    c.fill(promptMark)
    c.restore()
    if (miniature) {
      c.fillRect(560,99,460,148)
      c.restore()
      return
    }

    titleLines ??= wordmark()
    c.translate(indent,0)
    let dash
    for (let i=0;i<titleLines.length;i++) {
      const line=titleLines[i]
      const start=.055+.245*i
      const n=Math.floor(clamp((t-start)/.245)*line.text.length)
      const top=(i-.5)*pitch-cap/2
      const release=phase(exit,.021*i,.29+.042*i)
      if (release<1) {
        c.save()
        c.translate(0,top-(linked?200:92)*release)
        typeLine(c,line,gray(mix(ink,paper,release)),gray(paper),n,cell*(1-phase(t,start+.22,start+.31)))
        c.restore()
      }
      if (i!==(t<.30 ? 0 : 1)) continue

      // The last key occupies the eighth column, directly beneath the k.
      const cursor=ease((t-.545)*6)
      const bar=i===0 ? cap : 524
      const w=mix(65,560,cursor), h=mix(bar,144,cursor)
      const x=n*cell+26+w/2, y=top+cap-h/2
      if (linked) {
        dash={x:left+indent+x,y,width:w,height:h}
        continue
      }
      const glide=settle((exit-.17)/.68)
      c.save()
      c.translate(mix(x,-left-indent,glide),mix(y,610,glide)+94*Math.sin(Math.PI*glide))
      c.globalAlpha=1-phase(exit,.59,.95)
      const cw=mix(w,20,phase(exit,.08,.68)), ch=mix(h,194,phase(exit,.35,.78))
      c.fillRect(-cw/2,-ch/2,cw,ch)
      c.restore()
    }
    c.restore()
    return dash
  }

  // A common split through the three stems lets the two slugs register as one.
  let slugs
  function gate(c,t,dark,exit,mini,mobile) {
    slugs ??= [
      new Path2D('M0 0H68Q154 0 154 84V212Q154 296 68 296H0ZM58 50V246H72Q96 246 96 218V78Q96 50 72 50Z'),
      new Path2D('M152 95H95V69Q95 46 76 46Q57 46 57 69V78C57 101 69 109 101 132C142 162 153 177 153 218Q153 300 76 300Q0 300 0 219V195H57V227Q57 250 77 250Q96 250 96 226V217C96 197 86 188 51 164C15 139 0 120 0 80Q0 -4 77 -4Q152 -4 152 73Z'),
      new Path2D('M0 0H57V121H96V0H153V296H96V175H57V296H0Z'),
    ]
    const ink=dark ? 245 : 15
    const pull=settle((exit-.08)/.63)
    const lock=phase(t,.32,.53)
    const arrive=phase(t,0,.27)
    const line=phase(t,.01,.24)*(1-phase(exit,.58,.94))
    const slit=mini?11:3+5*(1-lock)
    c.save()
    if (!mini) {
      const half=(339-215*settle(exit/.9))*ease(t*4.6)
      c.fillStyle=gray(ink,line*.76)
      c.fillRect(-half,-.63,2*half,1.26)
    }
    for(const side of [-1,1]) {
      const k=clamp((t-(side>0?.046:0))/.45)
      const push=1-(1-k)**3*(1-4.1*k)
      const dx=side*((1-push)*240+4*(1-lock))
      const dy=side*(slit*(1-phase(exit,0,.25))+(1-arrive)*17)
      for(let i=0;i<3;i++){
        const release=phase(exit,.08+i*.035,.63+i*.035)
        c.save()
        c.translate((i-1)*(165+9*pull)+dx,dy)
        c.scale(1-.042*pull,1-.13*pull)
        c.beginPath()
        c.rect(-81,side===-1?-154:0,162,154)
        c.clip()
        c.translate(-76.5,-148)
        for(let j=3;j>0 && k<1;j--){
          c.strokeStyle=gray(ink,(1-k)*arrive*(.58-j*.1))
          c.lineWidth=1.1
          c.save()
          c.translate(side*j*24*(1-k),0)
          c.stroke(slugs[i])
          c.restore()
        }
        c.fillStyle=gray(ink,arrive*(1-release))
        c.fill(slugs[i],'evenodd')
        c.restore()
      }
    }
    if (!mini) {
      const a=phase(t,.25,.62)*(1-phase(exit,0,.43))
      c.save()
      c.translate(277+14*(1-a),0)
      c.rotate(-Math.PI/2)
      c.font=mobile?'bold 22px Arial,sans-serif':'bold 17px Arial,sans-serif'
      c.letterSpacing=mobile?'1.6px':'4.9px'
      c.fillStyle=gray(ink,a)
      c.textAlign='right'
      c.fillText('DEEPSEEK',-8,0)
      c.textAlign='left'
      c.fillText('HARNESS',10,0)
      c.restore()
    }
    c.restore()
  }

  // Fixed-pitch samples for a 14 × 16 display face. Each row holds pairs of
  // inclusive x coordinates. The samples keep the same pitch as the type settles.
  const matrixRows=[
    ['09','0B','0C','0D','03AD','03AD','03AD','03AD','03AD','03AD','03AD','03AD','0D','0C','0B','09'],
    ['2B','1C','0D','0D','03AD','03','0B','0C','1D','2D','AD','03AD','0D','0D','1C','2B'],
    ['03AD','03AD','03AD','03AD','03AD','03AD','0D','0D','0D','0D','03AD','03AD','03AD','03AD','03AD','03AD'],
  ].map(letter=>letter.map(row=>[...row].map(x=>parseInt(x,16))))
  function matrix(c,t,dark,exit,mini,mobile) {
    const ink=dark?246:16
    const pitch=15
    const period=17*pitch
    c.save()
    c.fillStyle=gray(ink)
    for(let i=0;i<3;i++) {
      const x=(i-1)*period
      const close=settle((exit-.038*i)/.71)
      const anchor=mix(x,25*(i-1),close)
      for(let row=0;row<16;row++) {
        const ranges=matrixRows[i][row]
        for(let k=0;k<ranges.length;k+=2) {
          for(let col=ranges[k];col<=ranges[k+1];col++){
            const order=(i*17+col+row*.37)/53
            const distance=Math.abs(6.5-col)/6.5
            const start=order*.35+.036*Math.cos(row*.85+col*.63)
            const arrive=phase(t,start,start+.265)
            if (!arrive) continue
            const fall=settle((exit-.09*order-.009*(15-row))/.48)
            const lost=phase(exit,.14+.145*order+.01*(15-row),.49+.16*order+.01*(15-row))
            if(lost===1) continue
            const y=mix((row-7.5)*pitch,98,fall)
            const center=anchor+(col-6.5)*pitch*(1-.88*fall)
            const size=(mini?13:14.6-4.35*phase(row,3,15))*(1-.53*fall)*arrive
            const bend=phase(row,0,12)
            const travel=1-arrive
            const lead=Math.sin((row*1.7+col)*2)
            c.globalAlpha=arrive*(1-lost)
            c.beginPath()
            c.roundRect(center-size/2+travel*(42+lead*21),y-size/2-(1-fall)*travel*(19+54*distance),
              size,size,mini?size*.3:size*(.1+.4*bend))
            c.fill()
          }
        }
      }
      if(mini) continue
      const lit=phase(t,.32+.08*i,.56+.08*i)
      c.font='bold '+(mobile?31:18)+'px Consolas,monospace'
      c.letterSpacing='4px'
      c.textAlign='center'
      c.globalAlpha=lit*(1-phase(exit,0,.35))
      c.fillText(['DEEP','SEEK','HARNESS'][i],x,(mobile?186:175)+(1-lit)*9)
      c.globalAlpha=phase(exit,.46,.66)*(1-phase(exit,.71+.035*i,.92+.03*i))
      c.beginPath()
      c.arc(anchor,98-12*Math.sin(Math.PI*phase(exit,.53+.044*i,.88+.044*i)),6.4,0,Math.PI*2)
      c.fill()
    }
    c.restore()
  }

  // The ink resolves first. The paper then gives way to the running shell.
  function render(canvas,mode,progress,dark,miniature=false,destination) {
    const w=canvas.clientWidth, h=canvas.clientHeight
    if (!w || !h) return
    const dpr=Math.min(devicePixelRatio,2,2160/w)
    const width=Math.round(w*dpr), height=Math.round(h*dpr)
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width
      canvas.height=height
    }
    const c=canvas.getContext('2d')
    const ink=dark ? 246 : 16, paper=dark ? 18 : 247
    c.setTransform(width/w,0,0,height/h,0,0)
    c.clearRect(0,0,w,h)
    const exit=miniature ? 0 : clamp((progress-exitAt)/(1-exitAt))
    const t=miniature ? .83 : progress*1.44
    const mobile=w/h<1.35
    const alternate=additions[mode]
    const target=miniature || !(alternate || (mode==='caret' && exit>0)) ? null :
      destination===undefined ? composerRect(canvas) : destination
    const linked=mode==='caret' && !!target
    if (!miniature) {
      const fadeAt=mode==='caret' ? .34 : .28
      const dissolve=linked ? settle((exit-.54)/.425) : settle((exit-fadeAt)/(1-fadeAt))
      c.fillStyle=gray(paper,1-dissolve)
      c.fillRect(0,0,w,h)
    }
    c.save()
    if (alternate) {
      alternate.draw(c,{w,h,progress:miniature ? .54 : progress,exit,dark,mini:miniature,mobile,target})
      c.restore()
      return
    }
    c.translate(w/2,h/2)
    const fit=(a,b) => Math.min(w/a,h/b)
    if (miniature) {
      const [a,b]=({glyph:[620,354],gate:[640,387],caret:[1510,970],matrix:[795,352]})[mode]
      const u=fit(a,b)
      c.scale(u,u)
      const draw={glyph,gate,caret,matrix}[mode]
      draw(c,t,dark,0,true,mobile)
      c.restore()
      return
    }
    function caption(y,offset=0,size=17) {
      c.save()
      c.font='bold '+size+'px Arial,sans-serif'
      c.letterSpacing='3.6px'
      c.textAlign='center'
      const show=phase(t,.17,.48)
      c.fillStyle=gray(ink,show*(1-phase(exit,.02,.42)))
      c.fillText('DEEPSEEK HARNESS',offset,y+(1-show)*14-8*phase(exit,0,.44))
      c.restore()
    }
    if (mode==='glyph') {
      const u=mobile ? fit(692,576) : fit(950,546)
      const k=.94+.06*ease(t*2.15)+.014*t
      c.scale(u*k,u*k)
      c.translate(0,-22)
      glyph(c,t,dark,exit)
      caption(184)
    } else if (mode==='gate') {
      const u=mobile ? fit(798,668) : fit(1020,502)
      c.scale(u,u)
      c.translate(-12,0)
      gate(c,t,dark,exit,false,mobile)
    } else if (mode==='caret') {
      const u=fit(7120,3200)
      c.scale(u,u)
      const dash=caret(c,t,dark,exit,false,linked)
      c.restore()
      if (dash) openComposer(c,exit,gray(ink),{
        x:w/2+dash.x*u, y:h/2+dash.y*u, width:dash.width*u, height:dash.height*u,
      },target)
      return
    } else if (mode==='matrix') {
      const u=mobile ? fit(862,675) : fit(1024,496)
      c.scale(u,u)
      c.translate(0,-17)
      matrix(c,t,dark,exit,false,mobile)
    }
    c.restore()
  }
  function play(canvas,mode,onDone) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const start = performance.now()
    let frame, skipAt, finished = false, target
    function skip() {
      skipAt ??= performance.now()
    }
    function finish() {
      if (finished) return
      finished = true
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown',skip,true)
      window.removeEventListener('pointerdown',skip,true)
      onDone()
    }
    function tick(now) {
      const t = clamp((now-start)/durations[mode])
      const fade = skipAt == null ? 0 : smooth((now-skipAt)/140)
      if (t >= 1 || fade >= 1 || reduce.matches) return finish()
      if (fade > 0) canvas.style.opacity = String(1-fade)
      // Once the dash starts moving its destination must stay consistent.
      // If no editor mounted in time, retain the standalone cursor ending.
      if (mode==='caret' && t>exitAt && (target===undefined || target || t<exitAt+.025)) {
        target=composerRect(canvas) ?? target ?? null
      }
      render(canvas, mode, t, document.body.hasAttribute('data-ds-dark-theme'),false,target)
      frame = requestAnimationFrame(tick)
    }
    window.addEventListener('keydown',skip,true)
    window.addEventListener('pointerdown',skip,true)
    frame = requestAnimationFrame(tick)
    return finish
  }
  function boot() {
    const canvas = document.getElementById('dsp-boot')
    const state = read()
    if (!state.splash || matchMedia('(prefers-reduced-motion: reduce)').matches) return canvas.remove()
    Object.assign(canvas.style,{ position:'fixed', inset:'0', width:'100%', height:'100%', zIndex:'2147483646', pointerEvents:'none' })
    canvas.hidden = false
    play(canvas,state.mode,() => canvas.remove())
  }
  return { key, modes, durations, sizes, defaults, alternates, read, render, play, exitAt, boot }
}
function displayCSS(s, fontUrl, alternates) {
  const extra = alternates.find(a=>a.id===s.mode)
  const mono = '"DSH Inkline", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", monospace'
  const text = '"Segoe UI Variable Text", "Segoe UI", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif'
  const ink = s.ink !== 'system'
  const loader = '[data-chat-running]:not([data-holding]) > span:last-child > span[aria-hidden="true"]:first-child'
  const effects = {
    glyph: 'background:linear-gradient(105deg,transparent 8%, currentColor 41% 61%,transparent 96%) 100% 0 / 245% 100%;mask:repeating-linear-gradient(0deg,transparent 0 13%,#000 13% 30%);animation:dsp-pass 1.22s linear infinite',
    gate: 'background:linear-gradient(currentColor 0 44%,transparent 44% 56%,currentColor 56%);mask:repeating-linear-gradient(90deg,#000 0 26%,transparent 26% 37%);animation:dsp-lock 1.35s cubic-bezier(.4,0,.22,1) infinite',
    caret: 'background:currentColor;clip-path:polygon(3% 18%,45% 39%,45% 57%,3% 78%,3% 58%,24% 48%,3% 38%,3% 18%,55% 60%,98% 60%,98% 78%,55% 78%,55% 60%);animation:dsp-type .9s steps(2,end) infinite',
    matrix: 'background:radial-gradient(circle,currentColor 0 32%,transparent 36%) 0 0 / 20% 33.333%;animation:dsp-pixels 1.6s ease-in-out infinite',
  }
  const focus = {glyph:'inset 2px 0 0', gate:'inset 0 -2px 0',caret:'inset 0 0 0 1px',
    matrix:'inset -2px 0 0'}[s.mode] ?? 'inset 0 -1px 0'
  const enter = {glyph:'0 5px',gate:'0 0',caret:'5px 0',matrix:'-5px 0'}[s.mode] ?? '0 3px'
  const duration = {glyph:210,gate:165,caret:125,matrix:210}[s.mode] ?? 180
  return `
@font-face {
  font-family: "DSH Inkline"; src: url("${fontUrl}") format("woff2"); font-display: swap;
  font-variation-settings: "THME" ${s.ink === 'color' ? 1 : 0}, "DPTH" 75;
}
body {
  ${s.text ? '--dsh-font-family-text:'+text+' !important; --dsw-font-family:'+text+' !important; font-family:var(--dsw-font-family);' : ''}
  ${ink ? '--dsh-font-family-code:'+mono+' !important;--ds-font-family-code:'+mono+' !important;' : ''}
  --dsp-palette:light;
  --dsp-size:max(var(--dsh-code-font-size,11px),${ink ? s.minimum : 0}px);
}
body[data-ds-dark-theme] { --dsp-palette:dark }
${ink ? `
${s.minimum ? `
body [data-code-block-content] pre {
  font-size:var(--dsp-size);
  line-height:calc(var(--dsp-size) + 8px);
}` : ''}
body :is(pre,code,kbd,samp,[data-code-block-content]) {
  font-family:var(--ds-font-family-code) !important;
  font-kerning:none; font-feature-settings:"rlig" 1; text-autospace:no-autospace;
  font-variation-settings:"THME" ${s.ink === 'color' ? 1 : 0},"DPTH" 75;
  font-palette:var(--dsp-palette);
}
body :is(pre.shiki, code:has([style*="--shiki-"]), [data-code-block-banner] code) :is(code,span) {
  font-variation-settings:"THME" 0;
}
` : ''}
@media(prefers-reduced-motion:no-preference) {
${s.motion ? `
[data-sidebar-scrollport] :is(button,[role="button"],[role="treeitem"],a), [data-composer-card] button, .dsp-settings button {
  transition-property:background-color,color,translate,box-shadow;
  transition-duration:${duration}ms;
  transition-timing-function:cubic-bezier(.2,.75,.2,1);
}
@media(hover:hover) {
  [data-sidebar-scrollport] :is(button,[role="button"],[role="treeitem"],a):not(:disabled):hover {
    translate:${s.mode==='gate'?'0':'2px'} 0;
    box-shadow:${focus} color-mix(in srgb,currentColor 38%,transparent);
  }
}
[data-composer-card] button:active:not(:disabled), .dsp-settings button:active {translate:0 1px;transition-duration:50ms}
[data-composer-card]:focus-within {
  outline:1px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 34%,transparent);
  outline-offset:1px;
}
[data-conversation-session], [data-streaming="true"]:not(span), [data-submission-echo], .dsp-settings {
  animation:dsp-appear ${duration}ms cubic-bezier(.2,.75,.2,1) both;
}
@keyframes dsp-appear { from {opacity:.1;translate:${enter}} to {opacity:1;translate:none} }
` : ''}
${s.loading ? `
${loader} > * {display:none}
${loader}::after, .dsp-load::after {content:"";display:block;width:100%;height:100%;${extra ? extra.loader : effects[s.mode]}}
@keyframes dsp-pass { from {background-position:100% 0} to {background-position:0 0} }
@keyframes dsp-lock {
  0%,100%{scale:.75 .48;opacity:.6}
  30%,62%{scale:.75 .94;opacity:1}
  78%{scale:1 .66;opacity:.72}
}
@keyframes dsp-type {0%,100%{opacity:.55}50%{opacity:1}}
${extra?.keyframes ?? ''}
@keyframes dsp-pixels {
  0%,100% {scale:1 .46;opacity:.55}
  32%,58% {scale:1 1;opacity:1}
  72% {scale:.77 .8}
}
` : ''}
}
.dsp-load {display:inline-block; width:20px; height:16px; color:var(--dsw-alias-label-deep-diving)}
${!s.loading ? '.dsp-load::after { content:"···" }' : ''}
@media(prefers-reduced-motion:reduce){.dsp-load::after { content:"···" }}
`
}
function registerDisplay(React, display, css, settingsCSS, fontUrl) {
  const h = React.createElement
  const ns = 'dsh-display'
  const strings = {
    zh: {
      nav:'显示与动效', glyph:'字印', gate:'合闸', caret:'落键', replay:'重播开屏', splash:'启动时播放',
      matrix:'点阵', ...Object.fromEntries(display.alternates.map(a=>[a.id,a.title])),
      motion:'交互动效', loading:'加载动效', text:'中文优先使用鸿蒙黑体', ink:'代码字体',
      color:'Inkline Duo · 彩色', plain:'Inkline Duo · 单色', system:'跟随 DSH',
      reset:'恢复默认', error:'无法保存到当前浏览器，请允许本地存储。', reduced:'系统已开启减少动态效果。',
      sample:'中英混排', start:'开屏方案', run:'加载预览', preview:'字体预览', minimum:'代码块最小字号',
    },
    en: {
      nav:'Display and motion', glyph:'Letterforms', gate:'Interlock', caret:'Keystroke', replay:'Replay intro', splash:'Play at startup',
      matrix:'Dot matrix', ...Object.fromEntries(display.alternates.map(a=>[a.id,a.en])),
      motion:'Interaction motion', loading:'Loading animation', text:'Prefer HarmonyOS Sans for Chinese', ink:'Code typeface',
      color:'Inkline Duo · Color', plain:'Inkline Duo · Plain', system:'Use DSH font',
      reset:'Restore defaults', error:'Enable browser storage to save these settings.', reduced:'Reduced motion is on.',
      sample:'中英混排', start:'Intro', run:'Loading preview', preview:'Font preview', minimum:'Minimum code block size',
    },
  }
  return {
    inject:['slots','locale'],
    apply(ctx) {
      let value = display.read()
      const listeners = new Set()
      function subscribe(update) {
        listeners.add(update)
        return () => listeners.delete(update)
      }
      function publish(next) {
        value = next
        for (const update of listeners) update()
      }
      const usePreferences = () => React.useSyncExternalStore(subscribe, () => value)
      const t = ctx.locale.bind(ns)
      ctx.effect(() => ctx.locale.register(ns,strings))
      ctx.effect(() => {
        const sync = event => { if (event.key === display.key) publish(display.read()) }
        window.addEventListener('storage', sync)
        return () => window.removeEventListener('storage',sync)
      })

      function Styles() {
        const s = usePreferences()
        return h('style', { 'data-dsp-style':'' }, css(s,fontUrl,display.alternates)+settingsCSS)
      }
      function Drawing({mode,playing,finish}) {
        const canvas = React.useRef()
        React.useLayoutEffect(() => {
          const el = canvas.current
          if (playing) {
            // Match the viewport used at startup, even inside a scrolling settings dialog.
            el.showPopover()
            return display.play(el,mode,finish)
          }
          const draw = () => display.render(el,mode,.72,document.body.hasAttribute('data-ds-dark-theme'),true)
          const resize = new ResizeObserver(draw)
          const theme = new MutationObserver(draw)
          resize.observe(el)
          theme.observe(document.body,{attributes:true,attributeFilter:['data-ds-dark-theme']})
          draw()
          return () => { resize.disconnect(); theme.disconnect() }
        },[mode,playing,finish])
        return h('canvas', { ref:canvas, 'aria-hidden':true, popover:playing?'manual':undefined, className: playing ? 'dsp-preview' : 'dsp-art' })
      }
      function Settings() {
        const s = usePreferences()
        const [error,setError] = React.useState(false)
        const [playing,setPlaying] = React.useState(false)
        const finish = React.useCallback(() => setPlaying(false),[])
        function save(changes) {
          const next = { ...value,...changes }
          try {
            localStorage.setItem(display.key,JSON.stringify(next))
          } catch {
            setError(true)
            return
          }
          setError(false)
          publish(next)
        }
        function toggle(id) {
          return h('label',{className:'dsp-row'},t(id),h('input',{
            type:'checkbox',role:'switch',checked:s[id],'aria-checked':s[id],onChange: e=>save({[id]:e.target.checked}),
          }))
        }
        return h('section',{className:'dsp-settings','aria-label':t('nav')},
          h('div',{className:'dsp-row dsp-heading'},h('h2',null,t('nav')),
            h('button',{type:'button',onClick:()=>save(display.defaults)},t('reset'))),
          error && h('div',{role:'alert'},t('error')),
          h('div',{className:'dsp-choices',role:'group','aria-label':t('start')},
            display.modes.map(mode => h('button',{ key:mode,type:'button','aria-pressed':s.mode===mode,onClick:()=>save({mode})},
              h(Drawing,{mode}), h('span',null,t(mode)),h('small',null,display.durations[mode]+' ms')))),
          h('div',{className:'dsp-row dsp-actions'},
            h('span', null,h('i',{className:'dsp-load','aria-hidden':true}),t('run')),
            h('span',{className:'dsp-reduced'},t('reduced')),
            h('button',{type:'button',className:'dsp-replay',onClick:()=>setPlaying(true)},t('replay'))),
          h('div',{className:'dsp-group'},toggle('splash'),toggle('motion'),toggle('loading')),
          h('div',{className:'dsp-group'},toggle('text'),
            h('label',{className:'dsp-row'},t('ink'),h('select',{value:s.ink,onChange:e=>save({ink:e.target.value})},
              ['color','plain','system'].map(id=>h('option',{key:id,value:id},t(id))))),
            s.ink!=='system' && h('label',{className:'dsp-row'},t('minimum'),
              h('select',{value:s.minimum,onChange:e=>save({minimum:Number(e.target.value)})},
                display.sizes.map(n=>h('option',{key:n,value:n},n ? n+' px' : t('system')))))),
          h('pre',{'aria-label':t('preview')},h('code',null,'const scale = 2;\nreturn "return";\n'+t('sample')+' | 中文\nABCDEFGH | Latin')),
          playing && h(Drawing,{mode:s.mode,playing,finish}))
      }
      function Icon({size}) {
        return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.6,'aria-hidden':true},
          h('path',{d:'M2.5 8 12 3l9.5 5L12 13zM2.5 12 12 17l9.5-5M2.5 16 12 21l9.5-5'}))
      }
      for (const [name,component,extra] of [
        ['shell.overlay',Styles,{}], ['settings.section',Settings,{label:()=>t('nav'),order:85}], ['settings.section.icon',Icon,{}],
      ]) {
        ctx.slots.inject(name,()=>ctx.slots.register({name,id:ns,...extra},component))
      }
    },
  }
}
    return registerDisplay(require('react'),createDisplay(createAlternates()),displayCSS,".dsp-settings {\n  --line:var(--dsw-alias-border-l2);\n  --fill:var(--dsw-alias-bg-module-platform);\n  --accent:var(--dsw-alias-state-business-primary);\n  --fg:var(--dsw-alias-label-primary);\n  box-sizing:border-box; width:100%; max-width:760px; margin:0 auto;\n  color:var(--fg); font:14px/1.55 var(--dsw-font-family); padding:4px 0 22px;\n  container-type:inline-size;\n}\n.dsp-settings :is(button,select) {\n  color:inherit; background:var(--dsw-alias-bg-layer-2); border:1px solid var(--line); padding:6px 12px;\n  border-radius:9px; cursor:pointer; font:inherit;\n}\n.dsp-settings button:hover { background:var(--fill) }\n.dsp-settings :focus-visible { outline:2px solid var(--accent);outline-offset:2px }\n.dsp-settings h2 { font:600 18px/1.25 var(--dsw-font-family); margin:0 }\n.dsp-settings .dsp-heading { padding:0 0 16px }\n.dsp-row { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:42px }\n.dsp-choices { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px }\n.dsp-choices button { padding:10px 8px; border-radius:13px }\n.dsp-choices button[aria-pressed=true] { border-color:var(--fg); box-shadow:inset 0 0 0 1px var(--fg) }\n.dsp-choices small { color:var(--dsw-alias-label-secondary); margin-left:8px; font-variant-numeric:tabular-nums }\n.dsp-art { display:block; width:100%; height:clamp(48px,12cqw,68px); margin:0 0 5px }\n.dsp-actions { padding:12px 0 4px; color:var(--dsw-alias-label-deep-diving) }\n.dsp-actions > span:first-child { display:flex; align-items:center; gap:7px }\n.dsp-actions .dsp-replay { background:var(--fg); color:var(--dsw-alias-bg-base) }\n.dsp-actions .dsp-replay:hover { background:var(--dsw-alias-label-secondary) }\n.dsp-group { margin-top:14px; padding:2px 16px; border-radius:14px; border:1px solid var(--line) }\n.dsp-group .dsp-row { min-height:46px; cursor:pointer }\n.dsp-group .dsp-row + .dsp-row { border-top:1px solid var(--line) }\n.dsp-group input { appearance:none; width:34px; height:20px; flex:none; cursor:pointer; background:var(--dsw-alias-label-tertiary); border-radius:20px; margin:0 }\n.dsp-group input:checked { background:var(--accent) }\n.dsp-group input::before { content:\"\"; display:block; margin:3px; width:14px; height:14px; border-radius:50%; background:white }\n.dsp-group input:checked::before { translate:14px 0 }\n.dsp-settings pre { padding:14px 16px; margin:14px 0 0; border-radius:12px; font-size:var(--dsp-size); line-height:1.52; overflow:auto; background:var(--fill) }\n.dsp-settings [role=alert] { color:var(--dsw-alias-state-error-primary) }\n.dsp-preview:popover-open {\n  position:fixed; inset:0; width:100%; height:100%; max-width:none; max-height:none;\n  background:transparent; padding:0; margin:0; border:0; pointer-events:none;\n}\n.dsp-reduced { display:none }\n@container (width < 460px) {\n  .dsp-choices { gap:6px }\n  .dsp-choices button { padding:8px 3px }\n  .dsp-choices small { display:block; margin:3px 0 0 }\n  .dsp-group { padding:0 12px; margin-top:10px }\n  .dsp-group .dsp-row { flex-wrap:wrap; padding:6px 0; min-height:44px }\n  .dsp-settings pre { margin-top:10px; padding:10px 12px; line-height:1.4 }\n  .dsp-settings select { min-width:0; max-width:100%; padding:5px 7px; font-size:13px }\n}\n@media(prefers-reduced-motion:no-preference){.dsp-group input::before { transition:translate .16s }}\n@media(prefers-reduced-motion:reduce){.dsp-reduced {display:inline;color:var(--dsw-alias-label-secondary)} .dsp-replay {display:none}}\n",'plugins/dsh-display/assets/InklineDuo-e2b9242ff255.woff2')
  },
})
