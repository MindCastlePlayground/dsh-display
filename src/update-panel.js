const messages = {
  check: ['检查更新', 'Check for updates'],
  checkAgain: ['重新检查', 'Check again'],
  pluginUpdate: ['插件更新', 'Plugin update'],
  checking: ['正在检查更新…', 'Checking for updates…'],
  current: ['已是最新版本', 'Up to date'],
  noUpdate: ['没有更高版本', 'No newer version available'],
  latestRelease: ['最新发布', 'Latest release'],
  available: ['发现新版本', 'Update available'],
  downloading: ['正在下载', 'Downloading'],
  downloaded: ['已下载', 'Downloaded'],
  installing: ['正在安装', 'Installing'],
  restart: ['已安装，请重启 DSH', 'Installed. Restart DSH to finish'],
  installed: ['已更新', 'Updated'],
  cancel: ['取消', 'Cancel'],
  download: ['仅下载', 'Download only'],
  resume: ['继续下载', 'Resume download'],
  redownload: ['重新下载', 'Download again'],
  install: ['下载并安装', 'Download and install'],
  resumeInstall: ['继续下载并安装', 'Resume and install'],
  installNow: ['立即安装', 'Install now'],
  releasePage: ['查看发布页', 'View release'],
  notes: ['更新日志', 'Release notes'],
  diagnose: ['网络诊断', 'Network diagnostics'],
  probe: ['当前网络检测', 'Current network check'],
  checkFailed: ['检查更新失败', 'Update check failed'],
  downloadFailed: ['下载失败', 'Download failed'],
  installationFailed: ['安装失败', 'Installation failed'],
  diagnosing: ['正在诊断…', 'Running diagnostics…'],
  logs: ['诊断日志', 'Diagnostic log'],
  copyLog: ['复制日志', 'Copy log'],
  copyFile: ['复制安装包路径', 'Copy package path'],
  copyCommand: ['复制安装命令', 'Copy install command'],
  copied: ['已复制', 'Copied'],
  copyFailed: ['复制失败，请手动选择内容。', 'Copy failed. Select the text manually.'],
  analyze: ['调用 DSH 分析日志', 'Analyze log with DSH'],
  analyzing: ['正在发送诊断日志…', 'Sending diagnostic log…'],
  sent: ['日志已发送到新会话。', 'Sent the log to a new conversation.'],
  copyPrompt: ['无法直接打开会话，可复制以下内容发给 DSH。', 'Copy the following text into a DSH conversation.'],
  analysisFailed: ['发送失败，请复制日志到 DSH 会话。', 'Could not send the log. Copy it to a DSH conversation.'],
  closeUpdate: ['收起更新详情', 'Hide update details'],
  ownerOnly: ['仅 DSH 所有者可以更新插件。', 'Only the DSH owner can update plugins.'],
  manual: ['当前环境仅支持下载。请在「插件」中添加下载好的安装包。', 'Download the package and add it in Plugins.'],
  linked: ['当前使用本地源码目录。为保留源码链接，仅提供下载。', 'Using a local source folder. Download only to keep the link intact.'],
  wrongPackage: ['安装包名称、版本或格式不符，已停止安装。', 'Package name, version or format does not match.'],
  checksum: ['安装包校验失败，请重新下载。', 'Package verification failed. Download it again.'],
  incomplete: ['下载中断，可继续下载。', 'Download interrupted. Resume to continue.'],
  missingFile: ['找不到安装包，请重新下载。', 'Package not found. Download it again.'],
  invalidRelease: ['无法识别正式版信息，请查看发布页。', 'Invalid release information. Check the release page.'],
  invalidAsset: ['发布页缺少匹配的安装包或校验信息。', 'The release has no matching package or checksum.'],
  rateLimit: ['GitHub 请求次数已达上限，请稍后重试。', 'GitHub rate limit reached. Try again later.'],
  timeout: ['连接超时，请重试或运行网络诊断。', 'Connection timed out. Retry or run network diagnostics.'],
  installFailed: ['安装未完成，请在「插件」中查看操作详情。', 'Installation did not finish. See Plugins for details.'],
  installCancelled: ['DSH 已取消安装。', 'DSH cancelled installation.'],
  diskChanged: ['磁盘上的版本与预期不符，请在「插件」中核对。', 'Unexpected version on disk. Check Plugins.'],
  unavailable: ['暂时无法连接更新服务，请重新检查。', 'Cannot reach the update service. Check again.'],
  busy: ['正在处理更新，请稍候。', 'An update is already in progress.'],
  checkFirst: ['请先检查更新。', 'Check for updates first.'],
  failed: ['更新失败', 'Update failed'],
}

export const updateStrings = Object.fromEntries(['zh','en'].map((locale, i) => [
  locale, Object.fromEntries(Object.entries(messages).map(([key, pair]) => [key, pair[i]])),
]))

export function createUpdateHeading(React, ctx, t, clientVersion, Icon) {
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
