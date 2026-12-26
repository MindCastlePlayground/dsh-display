/** Self-contained alternate intro & loading schemes (Viewfinder and Vernier). */
export function createAlternates() {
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
