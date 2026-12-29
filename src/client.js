import { createSessionRail } from './session-rail.js'

export function registerDisplay(React, display, css, settingsCSS, fontUrl, makeHeading, updates, clientVersion, iconUrl) {
  const h = React.createElement
  const ns = 'dsh-inkmotion'
  const strings = {
    zh: {
      ...updates.zh,
      nav:'InkMotion', glyph:'字印', gate:'合闸', caret:'落键', replay:'重播开屏', splash:'启动时播放',
      matrix:'点阵', ...Object.fromEntries(display.alternates.map(a=>[a.id,a.title])),
      motion:'交互动效', loading:'加载动效', text:'中文优先使用鸿蒙黑体', ink:'代码字体',
      gpu:'优先使用 GPU 合成动效',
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
      gpu:'Prefer GPU compositing for animations',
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
      function optimizeFontRules() {
        // Chromium invalidates both transcript subtrees for unrelated DOM
        // changes with this positional rule. The element after the first
        // child is the second child, with identical selector specificity.
        const sheet = document.querySelector('style[data-plugin="@deepseek-ai/dsh-client-ui-theme"][data-path="src/client/FontSettingsGroup.module.css"]')?.sheet
        const rule = Array.from(sheet?.cssRules ?? []).find(r =>
          /^(\.[\w-]+_group) > :only-child, \1 > :nth-child\(2\) > :last-child$/.test(r.selectorText))
        if (!rule) return
        const original = rule.selectorText
        const equivalent = original.replace(':nth-child(2)', ':first-child + *')
        rule.selectorText = equivalent
        return () => { if (rule.selectorText === equivalent) rule.selectorText = original }
      }
      function optimizeConversationRules() {
        // Keep :has() on its subject. A non-subject :has() on the scrollport
        // can invalidate every message when the composer or its selection changes.
        const sheet = document.querySelector('style[data-plugin="@deepseek-ai/dsh-client-ui-conversation"][data-path="src/client/skeleton/ConversationRoot.module.css"]')?.sheet
        const own = document.querySelector('style[data-dsp-style]')
        if (!sheet || !own || getComputedStyle(own).getPropertyValue('--dsp-style-query') !== '1') return
        const restore = []
        function insert(text, index = sheet.cssRules.length) {
          const added = sheet.cssRules[sheet.insertRule(text, index)]
          restore.push(() => {
            const at = Array.from(sheet.cssRules).indexOf(added)
            if (at !== -1) sheet.deleteRule(at)
          })
        }
        const marked = new Set()
        const overlay = ':has([data-conversation-composer-overlay])'
        for (const rule of Array.from(sheet.cssRules)) {
          const selector = rule.selectorText
          if (!selector?.includes(overlay)) continue
          const [first, ...other] = selector.split(', ')
          const [parent, child] = first.split(overlay)
          const root = /^\.[\w-]+_root$/.test(parent) && /^ \.[\w-]+_widthHandle$/.test(child)
          const scroll = /^\.[\w-]+_scrollBody$/.test(parent) &&
            /^ > (?:\.[\w-]+_composerSeat|\[data-slot="conversation\.session"\] > \.[\w-]+_viewArea)$/.test(child)
          if (!root && !scroll) continue
          const flag = root ? '--dsp-overlay-root' : '--dsp-overlay-scroll'
          if (!marked.has(parent)) {
            marked.add(parent)
            insert(parent + overlay + '{' + flag + ':1}')
          }
          // Repeating the class retains the specificity of the attribute
          // test. Leave the separate embedded-view selector as supplied.
          const replacement = '@container style(' + flag + ':1){' + parent + parent + child + '{' + rule.style.cssText + '}}'
          insert(replacement, Array.from(sheet.cssRules).indexOf(rule))
          const remaining = other.length ? other.join(', ') : ':not(*)'
          rule.selectorText = remaining
          restore.push(() => {
            if (rule.selectorText === remaining) rule.selectorText = selector
          })
        }
        return () => restore.forEach(fn => fn())
      }
      ctx.effect(() => {
        const sync = event => { if (event.key === display.key) publish(display.read()) }
        window.addEventListener('storage', sync)
        return () => window.removeEventListener('storage',sync)
      })

      const reduced = matchMedia('(prefers-reduced-motion: reduce)')
      const rail = createSessionRail()
      ctx.effect(() => rail.dispose)
      function SessionRail() {
        const ref = React.useRef()
        const {loading, gpu} = usePreferences()
        React.useLayoutEffect(() => {
          if (!loading) return
          let remove
          function sync() {
            remove?.()
            if (reduced.matches) rail.dispose()
            else remove = rail.mount(ref.current?.closest('[data-conversation-session]'), gpu)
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
        let layers = [], timer, frame, grid, restoreFrame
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
        function restore() {
          cancelAnimationFrame(restoreFrame)
          grid?.removeAttribute('data-dsp-opening')
          grid = null
        }
        function opening(event) {
          if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return
          if (!opensSession(event)) return
          restore()
          if (loading && !reduced.matches) rail.start(value.timings[value.mode].cycle / value.rate)
          grid = document.querySelector('[data-rightbar-col]')?.parentElement
          grid?.setAttribute('data-dsp-opening','')
          restoreFrame = requestAnimationFrame(() => {
            restoreFrame = requestAnimationFrame(() => {
              restore()
              rail.stop()
            })
          })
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
        const events = {pointerdown:press, pointerup:release, pointercancel:clear, dragstart:clear, click:opening, keydown:opening}
        for (const [name,handle] of Object.entries(events)) window.addEventListener(name,handle,true)
        return () => {
          clear()
          restore()
          rail.stop()
          for (const [name,handle] of Object.entries(events)) window.removeEventListener(name,handle,true)
        }
      }

      function Styles() {
        const s = usePreferences()
        React.useLayoutEffect(optimizeFontRules, [])
        React.useLayoutEffect(optimizeConversationRules, [])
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
