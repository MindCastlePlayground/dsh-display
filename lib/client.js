window.__ModuleLoader__.load({
  id: "dsh-inkmotion",
  factory(require) {
    const clientVersion = "0.6.1"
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
        'animation:dsp-frame var(--dsp-cycle) cubic-bezier(.22,1,.36,1) infinite',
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
        'animation:dsp-vernier var(--dsp-cycle) cubic-bezier(.32,0,.18,1) infinite',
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
  // Boundaries belong to the original drawing, not the user's playback clock.
  // Keeping them in source milliseconds makes 1× an exact identity mapping.
  const out = p => exitAt + (1-exitAt)*p
  const cuts = {
    glyph: [['imprint',.24],['fill',.51],['hold',exitAt],['turn',out(.53)],['reveal',1]],
    gate: [['approach',.22],['lock',.44],['hold',exitAt],['split',out(.64)],['reveal',1]],
    caret: [
      ['prompt',.055/1.44],['firstLine',.30/1.44],['secondLine',.545/1.44],
      ['underline',.5],['hold',exitAt],['release',out(.19)],['glide',out(.48)],
      ['unfold',out(.71)],['reveal',1],
    ],
    frame: [['brackets',.21],['focus',.51],['hold',exitAt],['dock',out(.48)],['align',out(.8)],['reveal',1]],
    vernier: [['ruler',.14],['scan',.52],['hold',exitAt],['returnScan',out(.42)],['align',out(.8)],['reveal',1]],
    matrix: [['scatter',.25],['assemble',.5],['hold',exitAt],['collapse',out(.61)],['reveal',1]],
  }
  const cycles = {glyph:1220,gate:1350,caret:900,frame:1420,vernier:1480,matrix:1600}
  const fields = {}
  const timings = {}
  for (const mode of modes) {
    const appear = {glyph:210,gate:165,caret:125,matrix:210}[mode] ?? 180
    let start = 0
    const phases = cuts[mode].map(([id,point]) => {
      const end = Math.round(point*durations[mode])
      const field = {id, start, base:end-start, min:id==='hold'?0:16, max:id==='hold'?5000:2000}
      start = end
      return field
    })
    const effects = [
      ['cycle',cycles[mode],200,5000], ['hover',appear,0,1000], ['press',50,0,500],
      ['toggle',160,0,1000], ['session',appear,0,2000], ['send',appear,0,2000],
      ['stream',appear,0,2000], ['skip',140,0,500],
    ].map(([id,base,min,max])=>({id,base,min,max}))
    fields[mode] = {phases,effects}
    timings[mode] = Object.fromEntries([...phases,...effects].map(f=>[f.id,f.base]))
  }
  const defaults = { mode: 'caret', text: true, ink: 'color', minimum: 14, splash: true, motion: true, loading: true, gpu: false, rate:1, timings }
  const rate = {id:'rate',base:1,min:.25,max:4}
  function normalize(state) {
    const next = {...defaults,timings:{}}
    if (modes.includes(state?.mode)) next.mode = state.mode
    if (sizes.includes(state?.minimum)) next.minimum = state.minimum
    if (['color','plain','system'].includes(state?.ink)) next.ink = state.ink
    for (const k of ['text','splash','motion','loading','gpu']) {
      if (typeof state?.[k] === 'boolean') next[k] = state[k]
    }
    if (Number.isFinite(state?.rate) && state.rate>=rate.min && state.rate<=rate.max)
      next.rate = Math.round(state.rate*100)/100
    for (const mode of modes) {
      const entry = next.timings[mode] = {...timings[mode]}
      for (const {id,min,max} of [...fields[mode].phases,...fields[mode].effects]) {
        const ms = state?.timings?.[mode]?.[id]
        if (Number.isInteger(ms) && ms>=min && ms<=max) entry[id] = ms
      }
    }
    return next
  }
  function read() {
    try {
      return normalize(JSON.parse(localStorage.getItem(key)))
    } catch {
      // A corrupt preference or blocked storage must not strand the boot overlay.
      return normalize(null)
    }
  }
  function clock(state,mode=state.mode) {
    const values = state.timings[mode]
    const phases = fields[mode].phases.map(f=>({...f,ms:values[f.id]}))
    const total = phases.reduce((sum,f)=>sum+f.ms,0)
    const duration = total/state.rate
    function at(elapsed) {
      if (elapsed<=0) return 0
      if (elapsed>=duration) return 1
      let remaining = elapsed*state.rate
      for (const {ms,start,base} of phases) {
        if (remaining<ms) return (start + base*remaining/ms)/durations[mode]
        remaining -= ms
      }
      return 1
    }
    return {phases,total,duration,at}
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
  function render(canvas,mode,progress,dark,miniature=false,destination,gpu=false) {
    const w=canvas.clientWidth, h=canvas.clientHeight
    if (!w || !h) return
    // Keep 1440p at native resolution. Bound the backing store on large HiDPI monitors.
    const dpr=Math.min(devicePixelRatio,2,4096/w,Math.sqrt(8294400/(w*h)))
    const width=Math.round(w*dpr), height=Math.round(h*dpr)
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width
      canvas.height=height
    }
    const c=canvas.getContext('2d',gpu ? {desynchronized:true,willReadFrequently:false} : undefined)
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
  function play(canvas,mode,onDone,state=read()) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const timeline = clock(state,mode)
    const skipMs = state.timings[mode].skip
    const start = performance.now()
    let frame, skipAt, finished = false, target
    canvas.style.opacity = ''
    function skip() {
      if (!skipMs) return finish()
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
      const t = timeline.at(now-start)
      const fade = skipAt == null ? 0 : smooth((now-skipAt)/skipMs)
      if (t >= 1 || fade >= 1 || reduce.matches) return finish()
      if (fade > 0) canvas.style.opacity = String(1-fade)
      // Once the dash starts moving its destination must stay consistent.
      // If no editor mounted in time, retain the standalone cursor ending.
      if (mode==='caret' && t>exitAt && (target===undefined || target || t<exitAt+.025)) {
        target=composerRect(canvas) ?? target ?? null
      }
      render(canvas, mode, t, document.body.hasAttribute('data-ds-dark-theme'),false,target,state.gpu)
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
    play(canvas,state.mode,() => canvas.remove(),state)
  }
  return { key, modes, durations, sizes, defaults, alternates, rate, fields, normalize, read, clock, render, play, exitAt, boot }
}
function displayCSS(s, fontUrl, alternates) {
  const extra = alternates.find(a=>a.id===s.mode)
  const mono = '"DSH Inkline Text", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", monospace'
  const text = '"Segoe UI Variable Text", "Segoe UI", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif'
  const textUrl = fontUrl.replace(/[^/]*$/, 'InklineDuoText.woff2')
  const ink = s.ink !== 'system'
  const loader = '[data-chat-running]:not([data-holding]) > span:last-child > span[aria-hidden="true"]:first-child'
  const effects = {
    glyph: 'background:linear-gradient(105deg,transparent 8%, currentColor 41% 61%,transparent 96%) 100% 0 / 245% 100%;mask:repeating-linear-gradient(0deg,transparent 0 13%,#000 13% 30%);animation:dsp-pass var(--dsp-cycle) linear infinite',
    gate: 'background:linear-gradient(currentColor 0 44%,transparent 44% 56%,currentColor 56%);mask:repeating-linear-gradient(90deg,#000 0 26%,transparent 26% 37%);animation:dsp-lock var(--dsp-cycle) cubic-bezier(.4,0,.22,1) infinite',
    caret: 'background:currentColor;clip-path:polygon(3% 18%,45% 39%,45% 57%,3% 78%,3% 58%,24% 48%,3% 38%,3% 18%,55% 60%,98% 60%,98% 78%,55% 78%,55% 60%);animation:dsp-type var(--dsp-cycle) steps(2,end) infinite',
    matrix: 'background:radial-gradient(circle,currentColor 0 32%,transparent 36%) 0 0 / 20% 33.333%;animation:dsp-pixels var(--dsp-cycle) ease-in-out infinite',
  }
  const focus = {glyph:'inset 2px 0 0', gate:'inset 0 -2px 0',caret:'inset 0 0 0 1px',
    matrix:'inset -2px 0 0'}[s.mode] ?? 'inset 0 -1px 0'
  const enter = {glyph:'0 5px',gate:'0 0',caret:'5px 0',matrix:'-5px 0'}[s.mode] ?? '0 3px'
  const ms = id => (s.timings[s.mode][id]/s.rate)+'ms'
  return `
@font-face {
  font-family:"DSH Inkline Text"; src:url("${textUrl}") format("woff2"); font-display:swap;
}
@font-face {
  font-family:"DSH Inkline"; src:url("${fontUrl}") format("woff2"); font-display:swap;
  font-feature-settings:"rlig" 1;
  font-variation-settings:"THME" 1, "DPTH" 75;
}
body {
  ${s.text ? '--dsh-font-family-text:'+text+' !important; --dsw-font-family:'+text+' !important; font-family:var(--dsw-font-family);' : ''}
  ${ink ? '--dsh-font-family-code:'+mono+' !important;--ds-font-family-code:'+mono+' !important;' : ''}
  --dsp-palette:light;
  --dsp-cycle:${ms('cycle')};
  --dsp-switch:${s.motion ? ms('toggle') : '0ms'};
  --dsp-size:max(var(--dsh-code-font-size,11px),${ink ? s.minimum : 0}px);
}
body[data-ds-dark-theme] { --dsp-palette:dark }
${s.text ? `
/* Medium CJK stems merge in the small text presets. Use the regular face
   at that size without changing the user's text scale or heading weight. */
@font-face {
  font-family:"DSH Harmony Regular";
  src:local("HarmonyOS Sans SC Regular"),local("HarmonyOS_Sans_SC_Regular");
}
@container style(--dsh-content-font-size: 10px) or style(--dsh-content-font-size: 11px)
        or style(--dsh-content-font-size: 12px) or style(--dsh-content-font-size: 13px) {
  [data-conversation-session] :is([class*="_markdown"],[data-composer-input]) {
    font-family:"Segoe UI", "DSH Harmony Regular", "Microsoft YaHei UI", sans-serif;
  }
}` : ''}
${ink ? `
${s.minimum ? `
body [data-code-block-content] pre {
  font-size:var(--dsp-size);
  line-height:calc(var(--dsp-size) + 8px);
}
/* Tool cards render rows, not pre elements. Leave their toolbar and
   native diff and syntax colours to the host. */
body [data-chat-flow] :is([data-diff],[data-read]) > :last-child {
  --dsw-font-markdown-code-block:400 var(--dsp-size)/calc(var(--dsp-size) + 8px) var(--ds-font-family-code);
  font-variation-settings:"THME" 0;
  font-feature-settings:"rlig" 0;
}` : ''}
body :is(pre,code,kbd,samp,[data-code-block-content]) {
  font-family:var(--ds-font-family-code) !important;
  font-kerning:none; font-feature-settings:"rlig" 0; text-autospace:no-autospace;
  font-variation-settings:"THME" 0,"DPTH" 75;
  font-palette:var(--dsp-palette);
}
/* Override Markdown's 0.875em even in nested list items. Keep the inline
   advance on the text baseline and allow a long filename to wrap in SideChat. */
body [data-conversation-session] [class*="_markdown"] :not(pre) > code {
  display:inline;
  font-size:max(1em,min(14px,var(--dsp-size),calc(1em + 2px))) !important;
  line-height:inherit;
  overflow-wrap:anywhere;
  box-decoration-break:clone;
}
${s.ink === 'color' ? `
/* Reuse the scrollport's tiles when painted code moves. A transform on
   the text itself can soften small glyphs and change positioned children. */
[data-conversation-scroll] { will-change:scroll-position }
body code[data-dsp-ink], .dsp-settings pre code {
  font-family:"DSH Inkline",var(--ds-font-family-code) !important;
  font-feature-settings:"rlig" 1 !important;
  font-variation-settings:"THME" 1,"DPTH" 75 !important;
}
code::highlight(dsp-comment) { color:#747474 }
code::highlight(dsp-string) { color:#297a3a }
code::highlight(dsp-number), code::highlight(dsp-type) { color:#0068d6 }
code::highlight(dsp-keyword) { color:#bd2864 }
code::highlight(dsp-call) { color:#7820bc }
body[data-ds-dark-theme] code::highlight(dsp-comment) { color:#b5b5b5 }
body[data-ds-dark-theme] code::highlight(dsp-string) { color:#62c073 }
body[data-ds-dark-theme] code::highlight(dsp-number), body[data-ds-dark-theme] code::highlight(dsp-type) { color:#52a8ff }
body[data-ds-dark-theme] code::highlight(dsp-keyword) { color:#f75f8f }
body[data-ds-dark-theme] code::highlight(dsp-call) { color:#bf7af0 }
` : ''}
` : ''}
@media(prefers-reduced-motion:no-preference) {
${s.motion ? `
[data-sidebar-scrollport] :is(button,[role="button"],[role="treeitem"],a), [data-composer-card] button, .dsp-settings button {
  transition-property:background-color,color,box-shadow;
  transition-duration:${ms('hover')};
  transition-timing-function:cubic-bezier(.2,.75,.2,1);
}
[data-composer-card] button, .dsp-settings button { transition-property:background-color,color,translate,box-shadow }
@media(hover:hover) {
  [data-sidebar-scrollport] :is(button,[role="button"],[role="treeitem"],a):not(:disabled):hover {
    box-shadow:${focus} color-mix(in srgb,currentColor 38%,transparent);
  }
}
[data-composer-card] button:active:not(:disabled), .dsp-settings button:active {translate:0 1px;transition-duration:${ms('press')}}
[data-composer-card]:focus-within {
  outline:1px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 34%,transparent);
  outline-offset:1px;
}
[data-conversation-session] [data-composer-card] {
  animation:dsp-session ${ms('session')} cubic-bezier(.2,.75,.2,1);
}
@keyframes dsp-session { from {opacity:.82} to {opacity:1} }
[data-streaming="true"]:not(span), [data-submission-echo], .dsp-settings {
  animation:dsp-appear ${ms('session')} cubic-bezier(.2,.75,.2,1) backwards;
}
[data-streaming="true"]:not(span) { animation-duration:${ms('stream')} }
[data-submission-echo] { animation-duration:${ms('send')} }
@keyframes dsp-appear { from {opacity:.1;translate:${enter}} to {opacity:1;translate:none} }
` : ''}
${s.loading ? `
${s.gpu ? `
.dsp-session-rail {will-change:transform}
.dsp-session-sweep, [data-chat-flow] > [class$="_hint"]:first-child::after {
  will-change:opacity;
}
.dsp-session-sweep::after, ${loader}::after, .dsp-load::after {
  will-change:transform,opacity;
}` : ''}
.dsp-session-rail {
  position:absolute;inset:0 auto auto 0;width:calc(100% - var(--dsh-chat-end-inset,0px));
  height:68px;z-index:8;pointer-events:none;contain:strict;
}
.dsp-session-sweep[data-rail]::after {display:none}
/* The sweep lives inside each pane, above the old transcript and below
   the sticky composer. Only transform and opacity change while Chat is busy. */
.dsp-session-sweep {
  position:absolute;inset:0 var(--dsh-chat-end-inset,0px) 120px 0;
  z-index:8;pointer-events:none;overflow:hidden;contain:strict;
  color:var(--dsw-alias-state-business-primary);
  background:linear-gradient(180deg,color-mix(in srgb,currentColor 5%,var(--dsw-alias-bg-base)),var(--dsw-alias-bg-base) 52%);
  animation:dsp-page-out 265ms ease-out both;
}
.dsp-session-sweep::after {
  content:"";position:absolute;inset:0 auto 0 0;width:56%;
  background:linear-gradient(90deg,transparent,currentColor 56%,transparent) top / 100% 2px no-repeat,
    radial-gradient(ellipse 48% 56% at 50% 0%,color-mix(in srgb,currentColor 14%,transparent),transparent);
  animation:dsp-scan-page calc(var(--dsp-cycle)*.6) cubic-bezier(.33,0,.67,1) infinite;
}
@keyframes dsp-page-out { 0%,45%{opacity:0} 100%{opacity:.62} }
@keyframes dsp-scan-page { from{transform:translateX(-100%)} to{transform:translateX(185%)} }

/* The native history hint is local to its flow. Its removal also ends the
   animation, independently in main, embedded and right-hand conversations. */
[data-chat-flow] > [class$="_hint"]:first-child {
  position:relative;overflow:hidden;isolation:isolate;
  padding-bottom:clamp(0px,calc(var(--dsh-conversation-viewport-height,100vh) - var(--dsh-composer-height,0px) - 80px),166px);
}
[data-chat-flow] > [data-dsp-progress]:first-child { color:transparent }
[data-chat-flow] > [class$="_hint"]:first-child::before,
[data-chat-flow] > [class$="_hint"]:first-child::after {
  content:"";position:absolute;inset:46px 0 0;pointer-events:none;
  mask:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 120' preserveAspectRatio='none'><path d='M4 4H355 M4 26H432 M4 48H274 M4 88H394 M4 110H206' stroke='white' stroke-width='8' stroke-linecap='round'/></svg>") left top / 100% 120px no-repeat;
}
[data-chat-flow] > [class$="_hint"]:first-child::before {
  background:color-mix(in srgb,var(--dsw-alias-label-secondary) 13%,transparent);
}
[data-chat-flow] > [class$="_hint"]:first-child::after {
  background:linear-gradient(95deg,transparent 5%,color-mix(in srgb,var(--dsw-alias-state-business-primary) 17%,transparent),transparent 95%);
  animation:dsp-ink-lines var(--dsp-cycle) ease-in-out infinite;
}
@keyframes dsp-ink-lines { 0%,100%{opacity:.16} 48%{opacity:1} }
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
${s.gpu ? '#dsp-boot, .dsp-preview:popover-open {will-change:opacity}' : ''}
}
.dsp-load {display:inline-block; width:20px; height:16px; color:var(--dsw-alias-label-deep-diving)}
@media(prefers-reduced-motion:reduce){.dsp-session-sweep{display:none}}
${!s.loading ? '.dsp-load::after { content:"···" }' : ''}
@media(prefers-reduced-motion:reduce){.dsp-load::after { content:"···" }}
`
}
function createCodeColor() {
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
function createSessionRail() {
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
function createUpdateHeading(React, ctx, t, clientVersion, Icon) {
  const h = React.createElement
  const api = (action) => ctx.connection.rpc.call('/dsp-updater', action, {})
  const busy = ['checking','downloading','installing','diagnosing','analyzing']
  const bytes = n => (n / 1024 / 1024).toFixed(2) + ' MB'
  const errorText = code => /^[a-z]/.test(code) ? t(code) : code

  return function UpdateHeading({ reset }) {
    const [status, setStatus] = React.useState({})
    const [open, setOpen] = React.useState(false)
    const [error, setError] = React.useState('')
    const [note, setNote] = React.useState('')
    const [prompt, setPrompt] = React.useState('')
    const [pending, setPending] = React.useState(false)
    const request = React.useRef(0)
    const { latest, received, file, blocked, available } = status
    const state = status.state === 'installed' && clientVersion !== status.current ? 'installing' : status.state
    const running = busy.includes(state)
    const partial = !file && received > 0
    const locked = running || pending
    const problem = error || status.error

    const load = React.useCallback(async (action, initial = false) => {
      const id = ++request.current
      if (action !== 'status') {
        setPending(true)
        setOpen(true)
        setNote('')
        setPrompt('')
      }
      try {
        const res = await api(action)
        if (id !== request.current) return
        if (!res.ok) {
          setError(res.error.code)
          return
        }
        setError('')
        if (action === 'analyze') {
          if (res.value.prompt) setPrompt(res.value.prompt)
          else {
            setNote('sent')
            const ui = ctx.get('uiWorkspace')
            if (ui?.openSession) ui.openSession(res.value.sessionId)
          }
        } else {
          setStatus(res.value)
          if (initial && (busy.includes(res.value.state) || ['installed','restart'].includes(res.value.state))) setOpen(true)
        }
      } catch {
        if (id === request.current) setError('unavailable')
      } finally {
        if (id === request.current) setPending(false)
      }
    }, [])
    React.useEffect(() => {
      load('status', true)
      return () => { request.current++ }
    }, [load])
    // Poll only during an operation, with at most one read in flight.
    React.useEffect(() => {
      if (!running || pending || error) return
      const timer = setTimeout(() => load('status'), 350)
      return () => clearTimeout(timer)
    }, [status, running, pending, error, load])

    async function copy(text) {
      try { await navigator.clipboard.writeText(text); setNote('copied') }
      catch { setNote('copyFailed') }
    }
    const button = (label, onClick, primary = false, disabled = false) =>
      h('button', { type:'button', className:primary ? 'dsp-primary' : undefined, onClick, disabled }, t(label))
    const run = (label, action, primary) => button(label, () => load(action), primary, locked)
    const details = (label, text, extra) => h('details',null,h('summary',null,t(label)),h('pre',null,text),extra)
    const ahead = state === 'current' && latest.version !== status.current
    const title = state === 'error'
      ? ({checking:'checkFailed',downloading:'downloadFailed',installing:'installationFailed'}[status.failedAt] || 'failed')
      : ahead ? 'noUpdate' : state
    const showVersion = ['available','downloaded','downloading','installing','installed','restart'].includes(state)
    const canDismiss = !locked || error
    const visible = open && (state !== 'idle' || problem || pending)
    const canCheck = !state || ['idle','current','installed'].includes(state)
    const trigger = canCheck ? t('check') : visible ? t('pluginUpdate') : t(title)+(showVersion ? ' v'+latest.version : '')
    return h(React.Fragment,null,
      h('div',{className:'dsp-row dsp-heading'},
        h('h2',null,h(Icon,{size:30}),t('nav'), clientVersion && h('small',null,'v'+clientVersion)),
        h('div',{className:'dsp-heading-actions'},
          h('button',{type:'button',className:'dsp-check','aria-expanded':!!visible,
            onClick:()=>canCheck ? load('check') : setOpen(!visible),
            disabled:pending || (!!visible && locked)},
            h('svg',{width:15,height:15,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
              h('path',{d:'M16 8a6.3 6.3 0 1 0-.7 5M16 3v5h-5'})),
            trigger),
          button('reset',reset))),
      visible && h('section',{className:'dsp-update','aria-label':t('pluginUpdate'),'data-state':state},
        h('div',{className:'dsp-update-top'},
          h('strong',{role:'status'},title && title !== 'idle' ? t(title) : t('pluginUpdate'),showVersion && ' v'+latest.version),
          canDismiss && h('button',{type:'button','aria-label':t('closeUpdate'),onClick:()=>setOpen(false)},'×')),
        h('div',{className:'dsp-update-meta'},
          status.profile && h('span',null,status.profile),
          ahead && h('span',null,t('latestRelease')+' v'+latest.version),
          latest?.publishedAt && h('span',null,new Date(latest.publishedAt).toLocaleDateString()),
          latest && h('span',null,partial && bytes(received)+' / ',bytes(latest.size)),
          status.releases && h('a',{href:latest?.url || status.releases+'/latest',target:'_blank',rel:'noreferrer'},t('releasePage'))),
        state === 'downloading' && h('progress',{max:latest.size,value:received,'aria-label':t('downloading')}),
        problem && h('div',{role:'alert'},errorText(problem)),
        available && blocked && h('div',null,t(blocked)),
        file && !status.installed && h('div',{className:'dsp-file'},h('code',null,status.command || file),
          status.command ? button('copyCommand',()=>copy(status.command)) : button('copyFile',()=>copy(file))),
        h('div',{className:'dsp-update-actions'},
          error ? button('checkAgain',()=>load('status',true)) :
          running ? (state === 'checking' || state === 'downloading') && button('cancel',()=>load('cancel'),false,pending) :
          !status.installed && h(React.Fragment,null,
            available && !blocked && run(file ? 'installNow' : partial ? 'resumeInstall' : 'install','install',true),
            available && !file && run(partial ? 'resume' : 'download','download',!!blocked),
            available && (file || partial) && run('redownload','redownload'),
            run('checkAgain','check'),
            run('diagnose','diagnose'))),
        status.diagnostic && h('div',{role:'status'},t('probe'),' · ',status.diagnostic),
        status.log && (problem || status.diagnostic) && details('logs',status.log,
          h('div',{className:'dsp-update-actions'},button('copyLog',()=>copy(status.log)),run('analyze','analyze'))),
        prompt && h('div',null,t('copyPrompt'),h('pre',null,prompt)),
        note && h('div',{role:'status'},t(note)),
        latest?.notes && h('details',null,h('summary',null,t('notes')),h('div',{className:'dsp-update-notes'},latest.notes))))
  }
}
function registerDisplay(React, display, css, settingsCSS, fontUrl, makeHeading, updates, clientVersion, iconUrl) {
  const h = React.createElement
  const ns = 'dsh-inkmotion'
  const strings = {
    zh: {
      ...updates.zh,
      nav:'InkMotion', glyph:'字印', gate:'合闸', caret:'落键', replay:'重播开屏', splash:'启动时播放',
      matrix:'点阵', ...Object.fromEntries(display.alternates.map(a=>[a.id,a.title])),
      motion:'交互动效', loading:'加载动效', text:'中文优先使用鸿蒙黑体', ink:'代码字体',
      gpu:'优先使用 GPU 合成动效', openMain:'载入会话', openSide:'载入侧聊',
      color:'Inkline Duo · 彩色', plain:'Inkline Duo · 单色', system:'跟随 DSH',
      reset:'恢复默认', error:'无法保存到当前浏览器，请允许本地存储。', reduced:'系统已开启减少动态效果。',
      sample:'中英混排', start:'开屏方案', run:'加载预览', preview:'字体预览', minimum:'代码块最小字号',
      rate:'全局倍速', details:'精细调节', intro:'开屏', effects:'交互与加载', resetGroup:'重置本组', resetOne:'重置',
      original:'原速时长', actual:'实际播放', precise:'精确值', skipNote:'各方案单独保存。跳过淡出不受全局倍速影响。',
      prompt:'提示符入场', firstLine:'首行打字', secondLine:'次行打字', underline:'光标横置',
      hold:'字标停留', release:'字标退场', glide:'光标移位', unfold:'输入框展开', reveal:'界面淡入',
      imprint:'字印入场', fill:'墨层合拢', turn:'字母翻落', approach:'上下滑入', lock:'中线扣合', split:'字形分离',
      brackets:'取景框入场', focus:'字母对焦', dock:'边框归位', align:'光标对齐', ruler:'标尺展开',
      scan:'向前扫描', returnScan:'反向回扫', scatter:'点阵入场', assemble:'字形聚合', collapse:'收成三点',
      cycle:'加载周期', hover:'按钮悬停', press:'按钮按下', toggle:'开关切换', session:'会话入场',
      send:'消息发出', stream:'回复入场', skip:'跳过淡出',
    },
    en: {
      ...updates.en,
      nav:'InkMotion', glyph:'Letterforms', gate:'Interlock', caret:'Keystroke', replay:'Replay intro', splash:'Play at startup',
      matrix:'Dot matrix', ...Object.fromEntries(display.alternates.map(a=>[a.id,a.en])),
      motion:'Interaction motion', loading:'Loading animation', text:'Prefer HarmonyOS Sans for Chinese', ink:'Code typeface',
      gpu:'Prefer GPU compositing for animations', openMain:'Opening chat', openSide:'Opening side chat',
      color:'Inkline Duo · Color', plain:'Inkline Duo · Plain', system:'Use DSH font',
      reset:'Restore defaults', error:'Enable browser storage to save these settings.', reduced:'Reduced motion is on.',
      sample:'中英混排', start:'Intro', run:'Loading preview', preview:'Font preview', minimum:'Minimum code block size',
      rate:'Global speed', details:'Fine tune', intro:'Intro', effects:'Interactions & loading', resetGroup:'Reset group', resetOne:'Reset',
      original:'At 1×', actual:'Playback', precise:'Exact value', skipNote:'Saved per style. Global speed does not affect the skip fade.',
      prompt:'Prompt in', firstLine:'First line', secondLine:'Second line', underline:'Underline',
      hold:'Logo hold', release:'Logo out', glide:'Cursor glide', unfold:'Input unfolds', reveal:'Fade into app',
      imprint:'Stamp in', fill:'Ink settles', turn:'Letters turn', approach:'Slide in', lock:'Interlock', split:'Split apart',
      brackets:'Brackets in', focus:'Focus', dock:'Frame docks', align:'Cursor aligns', ruler:'Ruler opens',
      scan:'Scan forward', returnScan:'Scan back', scatter:'Dots enter', assemble:'Letters form', collapse:'Dots collapse',
      cycle:'Loading cycle', hover:'Button hover', press:'Button press', toggle:'Switch slide', session:'Session in',
      send:'Message sent', stream:'Reply in', skip:'Skip fade',
    },
  }
  return {
    inject:['slots','locale','connection'],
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
      const UpdateHeading = makeHeading(React, ctx, t, clientVersion, Icon)
      ctx.effect(() => ctx.locale.register(ns,strings))
      ctx.effect(() => {
        const sync = event => { if (event.key === display.key) publish(display.read()) }
        window.addEventListener('storage', sync)
        return () => window.removeEventListener('storage',sync)
      })

      const reduced = matchMedia('(prefers-reduced-motion: reduce)')
      const color = createCodeColor()
      const rail = createSessionRail()
      const cycle = () => value.timings[value.mode].cycle / value.rate
      ctx.effect(() => rail.dispose)
      function SessionRail() {
        const ref = React.useRef()
        const {loading, gpu, ink} = usePreferences()
        React.useEffect(() => {
          if (ink === 'color') return color.watch(ref.current?.closest('[data-conversation-session]'))
        }, [ink])
        React.useLayoutEffect(() => {
          if (!loading) return
          let remove
          function sync() {
            remove?.()
            if (reduced.matches) rail.dispose()
            else {
              const pane = ref.current?.closest('[data-conversation-session]')
              remove = rail.mount(pane, gpu, t(pane?.closest('[data-sidechat]') ? 'openSide' : 'openMain'), cycle())
            }
          }
          sync()
          reduced.addEventListener('change', sync)
          return () => {
            reduced.removeEventListener('change', sync)
            remove?.()
          }
        }, [loading, gpu])
        return h('span', {ref, hidden:true, 'aria-hidden':true})
      }
      function sessionSweep(loading) {
        if (!loading) return
        let layers = [], timer, frame, finishFrame, intent
        function clear() {
          clearTimeout(timer)
          cancelAnimationFrame(frame)
          for (const layer of layers) layer.remove()
          layers = []
        }
        function opensSession(event) {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false
          const target = event.target
          const row = target.closest?.('[role="treeitem"][data-row-key^="session:"]')
          if (event.type === 'keydown' && row !== target) return false
          return row?.closest('[data-slot="sidebar"]') && row.getAttribute('aria-selected') !== 'true' &&
            !target.closest('button,a,input,[role="button"],[contenteditable="true"]')
        }
        function begin() {
          if (reduced.matches) return
          cancelAnimationFrame(finishFrame)
          rail.start(cycle())
          finishFrame = requestAnimationFrame(() => {
            finishFrame = requestAnimationFrame(() => {
              intent = null
              rail.stop()
            })
          })
        }
        function opening(event) {
          if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return
          if (!opensSession(event)) return
          intent = event.target.closest('[data-row-key]').dataset.rowKey.slice('session:'.length)
          begin()
        }
        // A synchronous session switch can occupy the first frame after click.
        // Give the compositor a head start without delaying or replaying input.
        function press(event) {
          if (layers.length) clear()
          if (!loading || reduced.matches || !event.isPrimary || event.button !== 0 || !opensSession(event)) return

          for (const pane of document.querySelectorAll('[data-conversation-session][data-content-phase="active"]')) {
            if (pane.closest('[inert],[hidden]') || (pane.dataset.conversationVariant !== 'main' && !pane.closest('[data-sidechat]'))) continue
            const scroll = pane.querySelector('[data-conversation-scroll]')
            if (!scroll?.querySelector('[data-chat-flow]')) continue
            const layer = document.createElement('div')
            layer.className = 'dsp-session-sweep'
            if (pane.querySelector(':scope > .dsp-session-rail[data-ready]')) layer.dataset.rail = ''
            layer.setAttribute('aria-hidden', 'true')
            layer.style.bottom = scroll.style.getPropertyValue('--dsh-composer-height')
            pane.appendChild(layer)
            layers.push(layer)
          }
          // Don't paint a loading state on a long press or a drag.
          if (layers.length) timer = setTimeout(clear, 120)
        }
        function release() {
          if (!layers.length) return
          clearTimeout(timer)
          frame = requestAnimationFrame(clear)
        }
        // Search, history navigation and programmatic opens have no sidebar
        // click. Observe selection as a second entry point, never replay it.
        const selected = ctx.get?.('sidebarRight')?.mounted
        const unsubscribe = selected?.subscribe(() => {
          const id = selected.getSnapshot()
          if (id && id !== intent) begin()
          intent = null
        })
        const events = {pointerdown:press, pointerup:release, pointercancel:clear, dragstart:clear, click:opening, keydown:opening}
        for (const [name,handle] of Object.entries(events)) window.addEventListener(name,handle,true)
        return () => {
          clear()
          unsubscribe?.()
          cancelAnimationFrame(finishFrame)
          rail.stop()
          for (const [name,handle] of Object.entries(events)) window.removeEventListener(name,handle,true)
        }
      }

      function Styles() {
        const s = usePreferences()
        React.useEffect(() => { if (!s.loading) rail.dispose() }, [s.loading])
        React.useEffect(() => sessionSweep(s.loading), [s.loading])
        return h('style', { 'data-dsp-style':'' }, css(s,fontUrl,display.alternates)+settingsCSS)
      }
      function Drawing({mode,playing,finish}) {
        const canvas = React.useRef()
        React.useLayoutEffect(() => {
          const el = canvas.current
          if (playing) {
            // Match the viewport used at startup, even inside a scrolling settings dialog.
            el.showPopover()
            return display.play(el,mode,finish,value)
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
      function TimingField({field,amount,change,highlight}) {
        const {id,base,min,max} = field
        const rate = id==='rate'
        const unit = rate ? '×' : 'ms'
        const label = t(id)
        const [draft,setDraft] = React.useState(null)
        const limits = {min,max,step:rate ? .01 : 1}
        function commit(input) {
          if (draft!==null && input.value!=='') {
            const scale = rate ? 100 : 1
            const n = Math.round(input.valueAsNumber*scale)/scale
            if (Number.isFinite(n)) change(Math.min(max,Math.max(min,n)))
          }
          setDraft(null)
        }
        const reset = t('resetOne')+' · '+label+' ('+base+' '+unit+')'
        return h('div',{className:'dsp-field','data-param':id,'data-changed':amount!==base || undefined,
          onPointerEnter:()=>highlight?.(id),onFocus:()=>highlight?.(id)},
          h('label',{htmlFor:'dsp-'+id},label),
          h('input',{...limits,type:'range',id:'dsp-'+id,value:amount,'aria-valuetext':amount+' '+unit,
            style:{'--value':100*(amount-min)/(max-min)+'%','--base':100*(base-min)/(max-min)+'%'},
            onChange:e=>change(e.target.valueAsNumber)}),
          h('label',{className:'dsp-number'},
            h('input',{...limits,type:'number',inputMode:rate?'decimal':'numeric',
              'aria-label':label+' · '+t('precise')+' ('+unit+')',
              value:draft ?? (rate?amount.toFixed(2):amount),
              onChange:e=>setDraft(e.target.value),onBlur:e=>commit(e.target),
              onKeyDown:e=>{
                if (e.key==='Enter') { e.preventDefault(); e.currentTarget.blur() }
                if (e.key==='Escape' && draft!==null) { e.stopPropagation(); setDraft(null) }
              }}),unit),
          h('button',{className:'dsp-undo',type:'button',title:reset,'aria-label':reset,disabled:amount===base,
            onClick:()=>change(base)},
            h('svg',{width:15,height:15,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.6,
              strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
              h('path',{d:'M3 3v5h5M3.5 7.5a7 7 0 1 1 .3 5.8'}))))
      }
      function SpeedPanel({s,save}) {
        const [open,setOpen] = React.useState(false)
        const [group,setGroup] = React.useState('intro')
        const [active,highlight] = React.useState(null)
        const {mode} = s
        const timeline = display.clock(s)
        const intro = group==='intro'
        const fields = intro ? timeline.phases : display.fields[mode].effects
        const values = s.timings[mode]
        const selected = fields.find(f=>f.id===active)
        const update = patch => save({timings:{...value.timings,[mode]:{...value.timings[mode],...patch}}})
        const reset = () => update(Object.fromEntries(fields.map(f=>[f.id,f.base])))
        const ms = n => Math.round(n)+' ms'
        const sample = selected?.id ?? 'cycle'
        return h('div',{className:'dsp-tempo'},
          h('div',{className:'dsp-speed'},
            h(TimingField,{field:display.rate,amount:s.rate,change:rate=>save({rate})}),
            h('button',{type:'button',className:'dsp-expand','aria-expanded':open,onClick:()=>setOpen(!open)},
              t('details'),h('svg',{width:14,height:14,viewBox:'0 0 16 16','aria-hidden':true},
                h('path',{d:'M3 6l5 5 5-5',stroke:'currentColor',fill:'none',strokeWidth:1.6})))),
          open && h('div',{className:'dsp-tuning'},
            h('div',{className:'dsp-tools'},
              h('div',{className:'dsp-tabs',role:'group','aria-label':t('details')},
                ['intro','effects'].map(key=>h('button',{key,type:'button','aria-pressed':group===key,
                  onClick:()=>{setGroup(key);highlight(null)}},key==='intro'?t(mode)+' · '+t(key):t(key)))),
              h('button',{type:'button',className:'dsp-reset-group',onClick:reset,
                disabled:fields.every(f=>values[f.id]===f.base)},t('resetGroup'))),
            h('div',{className:'dsp-summary'},
              h('span',null,intro ? t('original')+' '+ms(timeline.total) : t(mode)+' · '+t(sample)+' '+ms(values[sample])),
              h('span',null,t('actual'),' ',h('b',null,ms(intro?timeline.duration:values[sample]/(sample==='skip'?1:s.rate))))),
            intro && h('div',{className:'dsp-timeline'},
              fields.map(f=>h('button',{type:'button',key:f.id,style:{flexGrow:f.ms},
                title:t(f.id)+' · '+ms(f.ms/s.rate),'aria-label':t(f.id)+' · '+ms(f.ms/s.rate),
                'data-active':active===f.id||undefined,onPointerEnter:()=>highlight(f.id),onFocus:()=>highlight(f.id),
                onClick:e=>e.currentTarget.closest('.dsp-tuning').querySelector('#dsp-'+f.id).focus()}))),
            h('div',{className:'dsp-params'},
              fields.map(field=>h(TimingField,{key:mode+field.id,field,amount:values[field.id],
                change:ms=>update({[field.id]:ms}),highlight}))),
            !intro && h('div',{className:'dsp-note'},t('skipNote'))))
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
          h(UpdateHeading,{reset:()=>save(display.defaults)}),
          error && h('div',{role:'alert'},t('error')),
          h('div',{className:'dsp-choices',role:'group','aria-label':t('start')},
            display.modes.map(mode => h('button',{ key:mode,type:'button','aria-pressed':s.mode===mode,onClick:()=>save({mode})},
              h(Drawing,{mode}), h('span',null,t(mode)),h('small',null,Math.round(display.clock(s,mode).duration)+' ms')))),
          h('div',{className:'dsp-row dsp-actions'},
            h('span', null,h('i',{className:'dsp-load','aria-hidden':true}),t('run')),
            h('span',{className:'dsp-reduced'},t('reduced')),
            h('button',{type:'button',className:'dsp-replay',onClick:()=>setPlaying(true)},t('replay'))),
          h(SpeedPanel,{s,save}),
          h('div',{className:'dsp-group'},toggle('splash'),toggle('motion'),toggle('loading'),toggle('gpu')),
          h('div',{className:'dsp-group'},toggle('text'),
            h('label',{className:'dsp-row'},t('ink'),h('select',{value:s.ink,onChange:e=>save({ink:e.target.value})},
              ['color','plain','system'].map(id=>h('option',{key:id,value:id},t(id))))),
            s.ink!=='system' && h('label',{className:'dsp-row'},t('minimum'),
              h('select',{value:s.minimum,onChange:e=>save({minimum:Number(e.target.value)})},
                display.sizes.map(n=>h('option',{key:n,value:n},n ? n+' px' : t('system')))))),
          h('pre',{'aria-label':t('preview')},h('code',null,'const scale = 2;\nreturn "return";\n'+t('sample')+' | 中文\nABCDEFGH | Latin')),
          playing && h(Drawing,{mode:s.mode,playing,finish}))
      }
      function Icon({size = 20}) {
        return h('img',{src:iconUrl,width:size,height:size,alt:'',draggable:false,'aria-hidden':true})
      }
      for (const [name,component,extra] of [
        ['conversation.input.overlay',SessionRail,{}],
        ['shell.overlay',Styles,{}], ['settings.section',Settings,{label:()=>t('nav'),order:85}], ['settings.section.icon',Icon,{}],
      ]) {
        ctx.slots.inject(name,()=>ctx.slots.register({name,id:ns,...extra},component))
      }
    },
  }
}
    return registerDisplay(require('react'),createDisplay(createAlternates()),displayCSS,".dsp-settings {\n  --line:var(--dsw-alias-border-l2);\n  --fill:var(--dsw-alias-bg-module-platform);\n  --accent:var(--dsw-alias-state-business-primary);\n  --fg:var(--dsw-alias-label-primary);\n  box-sizing:border-box; width:100%; max-width:760px; margin:0 auto;\n  color:var(--fg); font:14px/1.55 var(--dsw-font-family); padding:4px 0 22px;\n  container-type:inline-size;\n}\n.dsp-settings :is(button,select) {\n  color:inherit; background:var(--dsw-alias-bg-layer-2); border:1px solid var(--line); padding:6px 12px;\n  border-radius:9px; cursor:pointer; font:inherit;\n}\n.dsp-settings button:hover { background:var(--fill) }\n.dsp-settings :focus-visible { outline:2px solid var(--accent);outline-offset:2px }\n.dsp-settings h2 { font:650 20px/1.2 var(--dsw-font-family); letter-spacing:-.035em; margin:0 }\n.dsp-settings .dsp-heading { padding:0 0 16px; flex-wrap:wrap }\n.dsp-heading h2,.dsp-heading-actions,.dsp-update-top,.dsp-update-actions,.dsp-update-meta,.dsp-file {\n  display:flex; align-items:center; gap:8px; flex-wrap:wrap;\n}\n.dsp-heading h2 small,.dsp-update-meta { letter-spacing:normal; font:400 12px/1.5 var(--dsw-font-family); color:var(--dsw-alias-label-secondary) }\n.dsp-heading-actions { margin-left:auto }\n.dsp-settings .dsp-check { display:inline-flex; align-items:center; justify-content:center; gap:6px; color:var(--accent) }\n.dsp-settings button:disabled { opacity:.58; cursor:default }\n.dsp-update {\n  display:grid; grid-template-columns:minmax(0,1fr); gap:9px; margin-bottom:16px;\n  padding:12px 16px; border:1px solid var(--line); border-radius:14px;\n  font-size:13px; font-variant-numeric:tabular-nums; overflow-wrap:anywhere;\n}\n.dsp-update-top { justify-content:space-between; font-size:14px }\n.dsp-update-top button { border:0; background:transparent; font-size:19px; line-height:28px; padding:0; width:28px }\n.dsp-update-meta { margin-top:-6px; column-gap:14px }\n.dsp-update-meta a { color:var(--accent); text-decoration:none }\n.dsp-update-meta a:hover { text-decoration:underline }\n.dsp-update summary { cursor:pointer; color:var(--dsw-alias-label-secondary) }\n.dsp-update progress { accent-color:var(--accent); width:100%; height:8px }\n.dsp-update .dsp-primary { color:var(--dsw-alias-bg-base); background:var(--fg) }\n.dsp-update .dsp-primary:hover { background:var(--dsw-alias-label-secondary) }\n.dsp-update pre,.dsp-update-notes {\n  margin:6px 0; padding:10px; font-size:12px; white-space:pre-wrap; background:var(--fill);\n  max-height:140px; overflow:auto; border-radius:8px;\n}\n.dsp-file code { font-size:12px; flex:1 1 200px; min-width:0; color:var(--dsw-alias-label-secondary) }\n.dsp-row { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:42px }\n.dsp-choices { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px }\n.dsp-choices button { padding:10px 8px; border-radius:13px }\n.dsp-choices button[aria-pressed=true] { border-color:var(--fg); box-shadow:inset 0 0 0 1px var(--fg) }\n.dsp-choices small { color:var(--dsw-alias-label-secondary); margin-left:8px; font-variant-numeric:tabular-nums }\n.dsp-art { display:block; width:100%; height:clamp(48px,12cqw,68px); margin:0 0 5px }\n.dsp-actions { padding:12px 0 4px; color:var(--dsw-alias-label-deep-diving) }\n.dsp-actions > span:first-child { display:flex; align-items:center; gap:7px }\n.dsp-actions .dsp-replay { background:var(--fg); color:var(--dsw-alias-bg-base) }\n.dsp-actions .dsp-replay:hover { background:var(--dsw-alias-label-secondary) }\n.dsp-tempo {\n  --quiet:var(--dsw-alias-label-secondary);\n  --track:color-mix(in srgb,var(--fg) 14%,transparent);\n  margin-top:14px; padding:0 16px; border:1px solid var(--line); border-radius:14px;\n  font-variant-numeric:tabular-nums;\n}\n.dsp-speed,.dsp-tools,.dsp-summary { display:flex;align-items:center;justify-content:space-between;gap:10px }\n.dsp-speed { min-height:56px }\n.dsp-speed .dsp-field { flex:1; grid-template-columns:auto 1fr 78px 24px; min-width:0 }\n.dsp-field {\n  display:grid; align-items:center; grid-template-columns:108px minmax(0,1fr) 78px 24px;\n  min-height:40px; gap:10px; font-size:13px;\n}\n.dsp-speed .dsp-field label[for] { font-size:14px;font-weight:500;margin-right:6px }\n.dsp-field label[for] { cursor:pointer }\n.dsp-field:focus-within label[for],.dsp-field[data-changed] label[for] { color:var(--dsw-alias-label-deep-diving) }\n.dsp-field input { margin:0;min-width:0;width:100%;background:none;border:0;box-shadow:none;color:var(--fg);font:inherit;padding:0 }\n.dsp-field input[type=range] {\n  --rail:linear-gradient(to right,var(--accent) 0 var(--value),var(--track) var(--value) 100%);\n  display:block;appearance:none;cursor:pointer; height:30px; border-radius:5px;\n  background:linear-gradient(var(--quiet),var(--quiet)) var(--base) center / 1px 9px no-repeat,\n    var(--rail) center / 100% 3px no-repeat;\n}\n.dsp-field input[type=range]::-webkit-slider-thumb {\n  appearance:none; width:13px;height:13px;border-radius:50%;background:var(--accent);\n  box-shadow:0 0 0 2px var(--dsw-alias-bg-layer-2);\n}\n.dsp-field input[type=range]::-moz-range-thumb {\n  width:13px;height:13px;border-radius:50%;background:var(--accent);border:2px solid var(--dsw-alias-bg-layer-2)\n}\n.dsp-number {\n  display:flex; align-items:center; gap:5px; height:29px; padding:0 8px;cursor:text;\n  font-size:12px; color:var(--quiet); border-radius:7px; border:1px solid var(--line);\n}\n.dsp-number:focus-within { border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) }\n.dsp-number input[type=number] { font-size:13px;appearance:textfield; text-align:right;outline:none }\n.dsp-number input::-webkit-inner-spin-button,.dsp-number input::-webkit-outer-spin-button { appearance:none;margin:0 }\n.dsp-tempo .dsp-undo,.dsp-tempo .dsp-expand,.dsp-tempo .dsp-reset-group {\n  display:inline-flex;justify-content:center;align-items:center;background:none;border:0;\n  color:var(--dsw-alias-label-deep-diving); font-size:13px; padding:4px; gap:4px; white-space:nowrap;\n}\n.dsp-tempo .dsp-undo { width:24px; height:28px; color:var(--quiet) }\n.dsp-tempo .dsp-undo:disabled { visibility:hidden }\n.dsp-tempo .dsp-expand[aria-expanded=true] svg { transform:rotate(180deg) }\n.dsp-tuning { border-top:1px solid var(--line); padding:14px 0 12px }\n.dsp-tools { flex-wrap:wrap }\n.dsp-tabs { display:flex; flex-wrap:wrap; gap:2px; padding:3px; background:var(--fill);border-radius:10px }\n.dsp-tabs button { padding:5px 12px; font-size:13px; border-radius:7px; background:transparent; border:none; color:var(--quiet) }\n.dsp-tabs button[aria-pressed=true] { background:var(--fg);color:var(--dsw-alias-bg-base);font-weight:500 }\n.dsp-tempo .dsp-reset-group:disabled { color:var(--quiet);cursor:default;background:none;opacity:.6 }\n.dsp-summary,.dsp-note { margin-top:12px; font-size:12px; color:var(--quiet) }\n.dsp-summary { flex-wrap:wrap; gap:3px 10px }\n.dsp-summary b { color:var(--fg);font-weight:600 }\n.dsp-timeline { display:flex; gap:3px; margin:1px 0 5px }\n.dsp-timeline button {\n  flex:0 1 0; height:22px; min-width:5px; border:0; padding:0; border-radius:3px;\n  background:none; color:var(--fg);\n}\n.dsp-timeline button::before { content:''; display:block; height:7px; border-radius:2px; background:currentColor; opacity:.62 }\n.dsp-timeline button:nth-child(even)::before { opacity:.36 }\n.dsp-timeline button:hover { background:none }\n.dsp-timeline button:is([data-active],:focus-visible)::before { background:var(--accent);opacity:1 }\n.dsp-params { margin-top:7px }\n.dsp-timeline + .dsp-params { margin-top:0 }\n.dsp-group { margin-top:14px; padding:2px 16px; border-radius:14px; border:1px solid var(--line) }\n.dsp-group .dsp-row { min-height:46px; cursor:pointer }\n.dsp-group .dsp-row + .dsp-row { border-top:1px solid var(--line) }\n.dsp-group input { appearance:none; width:34px; height:20px; flex:none; cursor:pointer; background:var(--dsw-alias-label-tertiary); border-radius:20px; margin:0 }\n.dsp-group input:checked { background:var(--accent) }\n.dsp-group input::before { content:\"\"; display:block; margin:3px; width:14px; height:14px; border-radius:50%; background:white }\n.dsp-group input:checked::before { translate:14px 0 }\n.dsp-settings pre { padding:14px 16px; margin:14px 0 0; border-radius:12px; font-size:var(--dsp-size); line-height:1.52; overflow:auto; background:var(--fill) }\n.dsp-settings [role=alert] { color:var(--dsw-alias-state-error-primary) }\n.dsp-preview:popover-open {\n  position:fixed; inset:0; width:100%; height:100%; max-width:none; max-height:none;\n  background:transparent; padding:0; margin:0; border:0; pointer-events:none;\n}\n.dsp-reduced { display:none }\n@container (width < 460px) {\n  .dsp-heading-actions { margin:0; width:100%; justify-content:space-between }\n  .dsp-update { padding:10px 12px }\n  .dsp-heading-actions button,.dsp-update-actions button { font-size:13px; padding:6px 9px }\n  .dsp-choices { gap:6px }\n  .dsp-choices button { padding:8px 3px }\n  .dsp-choices small { display:block; margin:3px 0 0 }\n  .dsp-group { padding:0 12px; margin-top:10px }\n  .dsp-tempo { margin-top:10px; padding:0 10px }\n  .dsp-field,.dsp-speed .dsp-field { grid-template-columns:82px minmax(0,1fr) 68px 30px; gap:6px; min-height:42px }\n  .dsp-speed { gap:4px; flex-wrap:wrap; padding:6px 0; min-height:42px }\n  .dsp-speed .dsp-field { flex-basis:222px; grid-template-columns:auto minmax(50px,1fr) 62px 30px }\n  .dsp-speed .dsp-field label[for] { font-size:13px; margin:0 }\n  .dsp-number { padding:0 5px; gap:3px; height:33px }\n  .dsp-tempo .dsp-undo { width:32px; height:36px }\n  .dsp-tempo .dsp-expand { margin-left:auto; gap:2px; padding:4px 0 }\n  .dsp-tools { gap:6px }\n  .dsp-tabs button { padding:5px 8px }\n  .dsp-field label,.dsp-tempo .dsp-expand,.dsp-tempo .dsp-reset-group,.dsp-tabs button { font-size:12px }\n  .dsp-group .dsp-row { flex-wrap:wrap; padding:6px 0; min-height:44px }\n  .dsp-settings pre { margin-top:10px; padding:10px 12px; line-height:1.4 }\n  .dsp-settings select { min-width:0; max-width:100%; padding:5px 7px; font-size:13px }\n}\n@media(prefers-reduced-motion:no-preference){.dsp-group input::before { transition:translate var(--dsp-switch) }}\n@media(prefers-reduced-motion:reduce){.dsp-reduced {display:inline;color:var(--dsw-alias-label-secondary)} .dsp-replay {display:none}}\n",'plugins/dsh-inkmotion/assets/InklineDuo-e2b9242ff255.woff2',createUpdateHeading,{"zh":{"check":"检查更新","checkAgain":"重新检查","pluginUpdate":"插件更新","checking":"正在检查更新…","current":"已是最新版本","noUpdate":"没有更高版本","latestRelease":"最新发布","available":"发现新版本","downloading":"正在下载","downloaded":"已下载","installing":"正在安装","restart":"已安装，请重启 DSH","installed":"已更新","cancel":"取消","download":"仅下载","resume":"继续下载","redownload":"重新下载","install":"下载并安装","resumeInstall":"继续下载并安装","installNow":"立即安装","releasePage":"查看发布页","notes":"更新日志","diagnose":"网络诊断","probe":"当前网络检测","checkFailed":"检查更新失败","downloadFailed":"下载失败","installationFailed":"安装失败","diagnosing":"正在诊断…","logs":"诊断日志","copyLog":"复制日志","copyFile":"复制安装包路径","copyCommand":"复制安装命令","copied":"已复制","copyFailed":"复制失败，请手动选择内容。","analyze":"调用 DSH 分析日志","analyzing":"正在发送诊断日志…","sent":"日志已发送到新会话。","copyPrompt":"无法直接打开会话，可复制以下内容发给 DSH。","analysisFailed":"发送失败，请复制日志到 DSH 会话。","closeUpdate":"收起更新详情","ownerOnly":"仅 DSH 所有者可以更新插件。","manual":"当前环境仅支持下载。请在「插件」中添加下载好的安装包。","linked":"当前使用本地源码目录。为保留源码链接，仅提供下载。","wrongPackage":"安装包名称、版本或格式不符，已停止安装。","checksum":"安装包校验失败，请重新下载。","incomplete":"下载中断，可继续下载。","missingFile":"找不到安装包，请重新下载。","invalidRelease":"无法识别正式版信息，请查看发布页。","invalidAsset":"发布页缺少匹配的安装包或校验信息。","rateLimit":"GitHub 请求次数已达上限，请稍后重试。","timeout":"连接超时，请重试或运行网络诊断。","installFailed":"安装未完成，请在「插件」中查看操作详情。","installCancelled":"DSH 已取消安装。","diskChanged":"磁盘上的版本与预期不符，请在「插件」中核对。","unavailable":"暂时无法连接更新服务，请重新检查。","busy":"正在处理更新，请稍候。","checkFirst":"请先检查更新。","failed":"更新失败"},"en":{"check":"Check for updates","checkAgain":"Check again","pluginUpdate":"Plugin update","checking":"Checking for updates…","current":"Up to date","noUpdate":"No newer version available","latestRelease":"Latest release","available":"Update available","downloading":"Downloading","downloaded":"Downloaded","installing":"Installing","restart":"Installed. Restart DSH to finish","installed":"Updated","cancel":"Cancel","download":"Download only","resume":"Resume download","redownload":"Download again","install":"Download and install","resumeInstall":"Resume and install","installNow":"Install now","releasePage":"View release","notes":"Release notes","diagnose":"Network diagnostics","probe":"Current network check","checkFailed":"Update check failed","downloadFailed":"Download failed","installationFailed":"Installation failed","diagnosing":"Running diagnostics…","logs":"Diagnostic log","copyLog":"Copy log","copyFile":"Copy package path","copyCommand":"Copy install command","copied":"Copied","copyFailed":"Copy failed. Select the text manually.","analyze":"Analyze log with DSH","analyzing":"Sending diagnostic log…","sent":"Sent the log to a new conversation.","copyPrompt":"Copy the following text into a DSH conversation.","analysisFailed":"Could not send the log. Copy it to a DSH conversation.","closeUpdate":"Hide update details","ownerOnly":"Only the DSH owner can update plugins.","manual":"Download the package and add it in Plugins.","linked":"Using a local source folder. Download only to keep the link intact.","wrongPackage":"Package name, version or format does not match.","checksum":"Package verification failed. Download it again.","incomplete":"Download interrupted. Resume to continue.","missingFile":"Package not found. Download it again.","invalidRelease":"Invalid release information. Check the release page.","invalidAsset":"The release has no matching package or checksum.","rateLimit":"GitHub rate limit reached. Try again later.","timeout":"Connection timed out. Retry or run network diagnostics.","installFailed":"Installation did not finish. See Plugins for details.","installCancelled":"DSH cancelled installation.","diskChanged":"Unexpected version on disk. Check Plugins.","unavailable":"Cannot reach the update service. Check again.","busy":"An update is already in progress.","checkFirst":"Check for updates first.","failed":"Update failed"}},clientVersion,"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNiIgaGVpZ2h0PSIzNiIgdmlld0JveD0iMCAwIDM2IDM2IiBmaWxsPSIjMTAxMDEyIiBzdHlsZT0iY29sb3Itc2NoZW1lOmxpZ2h0IGRhcms7ZmlsbDpsaWdodC1kYXJrKCMxMDEwMTIsI2Y2ZjZmNikiPgogIDx0aXRsZT5JbmtNb3Rpb248L3RpdGxlPgogIDxwYXRoIGQ9Ik00IDVIMTBWMTdINFpNMTIgNUgxOUwyMyAxNUwyNyA1SDM0VjE3SDEyWiIvPgogIDxwYXRoIGQ9Ik0yIDE5SDhWMzFIMlpNMTAgMTlIMTZWMzFIMTBaTTE3LjggMTlIMjQuMkwyMi4yIDI1SDE5LjhaTTI2IDE5SDMyVjMxSDI2WiIvPgo8L3N2Zz4=")
  },
})
