/** Shared between the index script, settings preview and standalone player. */
export function createDisplay(alternates) {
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
