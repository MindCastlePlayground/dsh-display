import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setImmediate as tick } from 'node:timers/promises'
import { gzipSync } from 'node:zlib'
import { createUpdater, registerUpdater } from '../src/updater/host.js'
import { checkRelease, download, verifyFile } from '../src/updater/release.js'

const version = '2.0.0'
const name = 'dsh-inkmotion'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const manifest = (pkgName = name) => ({ name: pkgName, version, dsh: { bundle: {} } })

// A single regular tar entry and the two end-of-archive blocks.
function archive(pkg = manifest()) {
  const data = Buffer.from(JSON.stringify(pkg))
  const header = Buffer.alloc(512)
  header.write('package/package.json')
  header.write(data.length.toString(8).padStart(11, '0') + '\0', 124, 'ascii')
  header[156] = 48
  return gzipSync(Buffer.concat([header, data, Buffer.alloc((512 - data.length % 512) % 512 + 1024)]))
}

function release(bytes) {
  return { version, name: name + '-' + version + '.tgz', sha256: hash(bytes), size: bytes.length }
}

function metadata(bytes, overrides = {}) {
  return {
    tag_name: 'v' + version,
    assets: [{ name: release(bytes).name, digest: 'sha256:' + hash(bytes), size: bytes.length }],
    ...overrides,
  }
}

function mockGet(bytes, calls = []) {
  return async (url, options) => {
    calls.push({ url, options })
    if (url.endsWith('/releases/latest')) return Response.json(metadata(bytes))
    const range = options.headers.Range
    if (range) {
      const start = Number(/bytes=(\d+)-/.exec(range)[1])
      return new Response(bytes.subarray(start), {
        status: 206, headers: { 'content-range': `bytes ${start}-${bytes.length - 1}/${bytes.length}` },
      })
    }
    return new Response(bytes)
  }
}

async function fixture(t, { spec = '1.0.0', manager, bytes = archive() } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-inkmotion-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const pkgDir = join(dir, 'node_modules', name)
  await mkdir(pkgDir, { recursive: true })
  await writeFile(join(dir, 'package.json'), JSON.stringify({ dependencies: { [name]: spec } }))
  await writeFile(join(pkgDir, 'package.json'), JSON.stringify({ name, version: '1.0.0' }))
  const calls = []
  const ctx = { get: key => ({ profileContext: { dir, name: 'test' }, pluginManager: manager })[key] }
  const updater = createUpdater(ctx, { version: '1.0.0', get: mockGet(bytes, calls) })
  t.after(() => updater.dispose())
  return { dir, pkgDir, updater, calls, ctx }
}

async function settled(updater, expected) {
  for (let i = 0; i < 2000; i++) {
    const state = updater.request('status')
    if (expected ? expected.includes(state.state) : !['checking', 'downloading', 'installing', 'diagnosing'].includes(state.state)) return state
    await tick()
  }
  assert.fail('Updater did not settle')
}

test('requests are user initiated and RPC rejects non-owners', async t => {
  const { updater, calls, ctx } = await fixture(t)
  assert.equal(updater.request('status').state, 'idle')
  assert.equal(calls.length, 0)
  assert.throws(() => updater.request('install'), /checkFirst/)
  let handler
  const web = { ...ctx, effect() {}, connection: { rpc: { handle: (path, fn) => {
    assert.equal(path, '/dsp-updater')
    handler = fn
  } } } }
  registerUpdater({ inject: (_keys, fn) => fn(web) }, { version: '1.0.0', get: mockGet(archive(), calls) })
  assert.equal((await handler('check', null, null, { principal: { kind: 'guest' } })).error.code, 'ownerOnly')
  assert.equal((await handler('status', null, null, null)).error.code, 'ownerOnly')
  assert.equal(calls.length, 0)
  assert.equal((await handler('status', null, null, { principal: { kind: 'owner' } })).value.state, 'idle')
  updater.request('check')
  assert.equal((await settled(updater)).state, 'available')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.github.com/repos/MindCastlePlayground/dsh-ink-motion/releases/latest')
})

test('only stable tagged releases with exactly one matching asset are accepted', async () => {
  const bytes = archive()
  const check = data => checkRelease({ get: async () => Response.json(data) })
  assert.equal((await check(metadata(bytes))).sha256, hash(bytes))
  for (const override of [
    { draft: true }, { prerelease: true }, { tag_name: 'v2.0.0-rc.1' },
    { tag_name: 'v02.0.0' }, { assets: [] },
    { assets: [...metadata(bytes).assets, ...metadata(bytes).assets] },
    { assets: [{ ...metadata(bytes).assets[0], digest: 'sha256:bad' }] },
  ]) await assert.rejects(check(metadata(bytes, override)), /invalidRelease|invalidAsset/)
})

test('a release published under the old name cannot be offered as an InkMotion update', async () => {
  const get = async () => Response.json({ tag_name: 'v0.4.0', assets: [{ name: 'dsh-display-0.4.0.tgz' }] })
  assert.equal((await checkRelease({ current: '0.4.0', get })).version, '0.4.0')
  await assert.rejects(checkRelease({ current: '0.3.0', get }), /invalidAsset/)
})

test('a current release does not offer a download or install', async t => {
  const { ctx } = await fixture(t)
  const calls = []
  const updater = createUpdater(ctx, { version, get: mockGet(archive(), calls) })
  t.after(() => updater.dispose())
  updater.request('check')
  const result = await settled(updater)
  assert.equal(result.state, 'current')
  assert.equal(result.available, false)
  assert.throws(() => updater.request('download'), /checkFirst/)
  assert.equal(calls.length, 1)
})

test('the release page uses the exact asset row when GitHub limits API calls', async () => {
  const bytes = archive()
  const root = 'https://github.com/MindCastlePlayground/dsh-ink-motion/releases'
  const get = async (url, options) => {
    if (url.startsWith('https://api.github.com/')) return new Response(null, { status: 429 })
    assert.equal(options.headers.Authorization, undefined)
    if (url === root + '/latest') return Response.redirect(root + '/tag/v2.0.0')
    if (url === root + '/expanded_assets/v2.0.0') return new Response(
      '<li><a href="other.tgz"></a><input value="sha256:' + '0'.repeat(64) + '"></li>' +
      '<li><a href="/MindCastlePlayground/dsh-ink-motion/releases/download/v2.0.0/dsh-inkmotion-2.0.0.tgz"></a>' +
      '<clipboard-copy value="sha256:' + hash(bytes) + '"></clipboard-copy></li>')
    assert.equal(url, root + '/download/v2.0.0/dsh-inkmotion-2.0.0.tgz')
    assert.equal(options.method, 'HEAD')
    return new Response(null, { headers: { 'content-length': bytes.length } })
  }
  assert.equal((await checkRelease({ get })).sha256, hash(bytes))
})

test('archive identity and digest are checked before use', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-inkmotion-archive-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'test.tgz')
  const bytes = archive()
  await writeFile(file, bytes)
  await verifyFile(file, release(bytes))
  await assert.rejects(verifyFile(file, { ...release(bytes), sha256: '0'.repeat(64) }), /checksum/)
  for (const pkg of [manifest('dsh-display'), manifest('another-plugin'), { ...manifest(), version: '1.0.0' }, { name, version }]) {
    const other = archive(pkg)
    await writeFile(file, other)
    await assert.rejects(verifyFile(file, release(other)), /wrongPackage/)
  }
})

test('cancelled downloads retain a partial file and resume with Range', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-inkmotion-resume-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const bytes = archive()
  const controller = new AbortController()
  const get = async () => ({ status: 200, headers: new Headers(), body: (async function* () {
    yield bytes.subarray(0, 10)
    yield bytes.subarray(10)
  })() })
  await assert.rejects(download(dir, release(bytes), {
    get, signal: controller.signal, onProgress: () => controller.abort(),
  }), { name: 'AbortError' })
  const calls = []
  const file = await download(dir, release(bytes), {
    get: mockGet(bytes, calls), signal: new AbortController().signal, onProgress() {},
  })
  assert.equal(calls[0].options.headers.Range, 'bytes=10-')
  assert.deepEqual(await readFile(file), bytes)
})

test('download then install verifies the file again and passes expected identity', async t => {
  let fixtureData
  let installs = 0
  const manager = { async installBundle(file, options) {
    installs++
    assert.deepEqual(options, { enabled: true, expected: { name, version } })
    assert.ok((await readFile(file)).length)
    await writeFile(join(fixtureData.pkgDir, 'package.json'), JSON.stringify({ name, version }))
    return { application: 'restart-required' }
  } }
  fixtureData = await fixture(t, { manager })
  const { updater } = fixtureData
  updater.request('check')
  await settled(updater)
  updater.request('download')
  const downloaded = await settled(updater)
  assert.equal(downloaded.state, 'downloaded')
  assert.equal(installs, 0)
  await writeFile(downloaded.file, Buffer.alloc(downloaded.latest.size))
  updater.request('install')
  assert.throws(() => updater.request('install'), /busy/)
  const rejected = await settled(updater, ['error'])
  assert.equal(rejected.error, 'checksum')
  assert.equal(installs, 0)
  updater.request('download')
  await settled(updater)
  updater.request('install')
  const result = await settled(updater, ['restart', 'error'])
  assert.equal(result.state, 'restart')
  assert.equal(result.installed, version)
  assert.equal(installs, 1)
})

test('install can download immediately and source links remain protected', async t => {
  const linked = await fixture(t, { spec: 'link:../source', manager: { installBundle() { assert.fail() } } })
  linked.updater.request('check')
  assert.equal((await settled(linked.updater)).blocked, 'linked')
  assert.throws(() => linked.updater.request('install'), /linked/)
  let fixtureData
  const manager = { async installBundle() {
    await writeFile(join(fixtureData.pkgDir, 'package.json'), JSON.stringify({ name, version }))
    // The reloaded module receives the in-flight receipt with its new version.
    const reloaded = createUpdater(fixtureData.ctx, { version })
    assert.equal(reloaded.request('status').state, 'installing')
    return { application: 'applied' }
  } }
  fixtureData = await fixture(t, { manager })
  fixtureData.updater.request('check')
  await settled(fixtureData.updater)
  fixtureData.updater.request('install')
  const result = await settled(fixtureData.updater)
  assert.equal(result.state, 'installed')
  assert.equal(result.current, version)
})

test('an applied receipt without the expected disk version is rejected', async t => {
  let installs = 0
  const { updater } = await fixture(t, { manager: { async installBundle() {
    installs++
    return { application: 'applied' }
  } } })
  updater.request('check')
  await settled(updater)
  updater.request('install')
  const result = await settled(updater, ['error'])
  assert.equal(result.error, 'diskChanged')
  assert.equal(result.installed, undefined)
  assert.equal(installs, 1)
})
