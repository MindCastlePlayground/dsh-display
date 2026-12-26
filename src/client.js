export function registerDisplay(React, display, css, settingsCSS, fontUrl) {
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
