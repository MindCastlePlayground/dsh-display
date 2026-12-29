import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import manifest from '../../package.json' with { type: 'json' }
import { isNewerVersion } from './semver.js'
import {
  NAME, releases, checkRelease, download, cachedDownload, diagnose, verifyFile, networkCode, UpdateError,
} from './release.js'

const pending = Symbol.for('dsh-inkmotion.installing')
const busy = ['checking', 'downloading', 'installing', 'diagnosing', 'analyzing']
const readManifest = dir => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))

function installBlock(dir, manager) {
  if (!dir || !manager?.installBundle) return 'manual'
  let spec
  try { spec = readManifest(dir).dependencies?.[NAME] }
  catch { return 'manual' }
  if (!spec) return 'manual'
  if (/^(link|workspace):/i.test(spec) || (/^file:/i.test(spec) && !/\.tgz$/i.test(spec))) return 'linked'
  return null
}

function diskVersion(dir) {
  const pkg = readManifest(join(dir, 'node_modules', NAME))
  return pkg.name === NAME ? pkg.version : null
}

function installCommand(profile, file) {
  if (!file || !['desktop', 'web'].includes(profile)) return null
  // Quote for PowerShell on Windows and the POSIX shell on other hosts.
  const windows = process.platform === 'win32'
  const program = windows && profile === 'desktop' ? 'dsh.cmd' : 'dsh'
  const path = file.replaceAll("'", windows ? "''" : "'\\''")
  return program + ' plugin --profile ' + profile + " add '" + path + "'"
}

// installBundle may replace this module while the original call is awaiting
// its result. Only that in-flight receipt needs to cross the module boundary.
export function createUpdater(ctx, { version = manifest.version, get } = {}) {
  const profile = ctx.get('profileContext')
  const dir = profile?.dir
  const cache = join(dir || process.env.DSH_HOME || join(homedir(), '.dsh'), NAME, 'updates')
  const installs = globalThis[pending] ??= new Map()
  const status = installs.get(dir) || { state: 'idle', log: '', received: 0 }
  status.current = version
  const blocked = () => installBlock(dir, ctx.get('pluginManager'))
  const trace = line => { status.log = (status.log + line + '\n').slice(-8192) }
  function snapshot() {
    const reason = blocked()
    return {
      ...status, profile: profile?.name, blocked: reason, releases,
      command: reason === 'manual' ? installCommand(profile?.name, status.file) : null,
      available: Boolean(status.latest && isNewerVersion(status.latest.version, status.current) && !status.installed),
    }
  }
  let abort
  let disposed = false

  async function install(signal) {
    status.state = 'installing'
    const { latest, file } = status
    const manager = ctx.get('pluginManager')
    const reason = installBlock(dir, manager)
    if (reason) throw new UpdateError(reason)
    try { await verifyFile(file, latest) }
    catch (err) {
      status.file = null
      status.received = 0
      throw err instanceof UpdateError ? err : new UpdateError('missingFile')
    }
    signal.throwIfAborted()
    if (diskVersion(dir) !== version) throw new UpdateError('diskChanged')
    installs.set(dir, status)
    try {
      const expected = { name: NAME, version: latest.version }
      const result = await manager.installBundle(file, { enabled: true, expected })
      const outcome = result?.application
      if (outcome !== 'applied' && outcome !== 'restart-required') {
        throw new UpdateError(outcome === 'cancelled' ? 'installCancelled' : 'installFailed')
      }
      if (diskVersion(dir) !== latest.version) throw new UpdateError('diskChanged')
      status.installed = latest.version
      status.state = outcome === 'applied' && status.current === latest.version ? 'installed' : 'restart'
      trace('DSH ' + outcome + ' · v' + latest.version)
    } catch (err) {
      throw err instanceof UpdateError ? err : new UpdateError('installFailed')
    } finally { installs.delete(dir) }
  }

  async function execute(action, signal) {
    const options = { signal, onTrace: trace, get }
    if (action === 'diagnose') {
      const previous = status.state
      status.state = 'diagnosing'
      status.diagnostic = await diagnose(options)
      trace(status.diagnostic)
      status.state = previous
      return
    }
    status.error = null
    if (action === 'check') {
      delete status.installed
      delete status.failedAt
      Object.assign(status, { state: 'checking', latest: null, diagnostic: null, file: null, received: 0, log: '' })
      trace(NAME + ' v' + version + ' · ' + process.platform + ' · Node ' + process.version)
      const latest = await checkRelease({ ...options, current: version })
      signal.throwIfAborted()
      status.latest = latest
      if (!isNewerVersion(latest.version, version)) {
        status.state = 'current'
        return
      }
      Object.assign(status, await cachedDownload(cache, latest))
      status.state = status.file ? 'downloaded' : 'available'
      return
    }
    if (!status.file || action === 'redownload') {
      status.state = 'downloading'
      status.file = null
      if (action === 'redownload') status.received = 0
      status.file = await download(cache, status.latest, {
        ...options, force: action === 'redownload', onProgress: n => { status.received = n },
      })
      status.received = status.latest.size
    }
    signal.throwIfAborted()
    if (action === 'install') await install(signal)
    else status.state = 'downloaded'
  }

  function request(action) {
    if (action === 'status') return snapshot()
    if (action === 'cancel') {
      if (['checking', 'downloading'].includes(status.state)) abort?.abort()
      return snapshot()
    }
    if (disposed || busy.includes(status.state) || !['check', 'download', 'redownload', 'install', 'diagnose'].includes(action)) {
      throw new UpdateError('busy')
    }
    if (status.state === 'restart' || (!['check', 'diagnose'].includes(action) && !snapshot().available)) {
      throw new UpdateError('checkFirst')
    }
    if (action === 'install') {
      const reason = blocked()
      if (reason) throw new UpdateError(reason)
    }
    const control = abort = new AbortController()
    const timeout = AbortSignal.timeout(['check', 'diagnose'].includes(action) ? 20000 : 180000)
    const signal = AbortSignal.any([control.signal, timeout])
    void execute(action, signal).catch(err => {
      if (control.signal.aborted) {
        status.state = status.file ? 'downloaded' : status.latest ? 'available' : 'idle'
        return
      }
      const code = timeout.aborted && status.state !== 'installing' ? 'timeout'
        : err instanceof UpdateError ? err.message : networkCode(err)
      trace(action + ' · ' + code)
      status.failedAt = status.state
      if (['checksum', 'wrongPackage'].includes(code)) status.received = 0
      status.error = code
      status.state = 'error'
    })
    return snapshot()
  }

  async function analyze() {
    if (busy.includes(status.state) || !status.log) throw new UpdateError('busy')
    const previous = status.state
    status.state = 'analyzing'
    try {
      const sessions = ctx.get('sessionController')
      const workspace = ctx.get('workspaceRegistry')?.list()?.[0]
      const prompt = '请分析「InkMotion」的更新日志，解释失败原因并给出修复建议。\n' + status.log
      if (!sessions?.create || !sessions.resolveAgent || !workspace) return { prompt }
      const created = await sessions.create({ workspaceId: workspace.id, sessionId: 'session-' + randomUUID() })
      const { agent } = await sessions.resolveAgent(created.sessionId)
      if (!agent?.followup) return { prompt }
      await agent.followup({ id: randomUUID(), role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: prompt }] })
      return { sessionId: created.sessionId }
    } finally { status.state = previous }
  }

  return {
    request, analyze,
    dispose() {
      disposed = true
      if (status.state !== 'installing') abort?.abort()
    },
  }
}

export function registerUpdater(ctx, options) {
  ctx.inject(['connection', 'webServer'], web => {
    const updater = createUpdater(web, options)
    web.effect(() => () => updater.dispose())
    web.connection.rpc.handle('/dsp-updater', async (action, _payload, _signal, peer) => {
      const fail = code => ({ ok: false, error: { code, message: code, details: {} } })
      if (peer?.principal?.kind !== 'owner') return fail('ownerOnly')
      try {
        return { ok: true, value: action === 'analyze' ? await updater.analyze() : updater.request(action) }
      } catch (err) {
        return fail(err instanceof UpdateError ? err.message : action === 'analyze' ? 'analysisFailed' : 'unavailable')
      }
    })
  })
}
