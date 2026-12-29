import { createHash } from 'node:crypto'
import { mkdir, open, readFile, rename, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import { githubFetch } from './transport.js'
import { isNewerVersion, normalizeVersion } from './semver.js'

const unpack = promisify(gunzip)
export const NAME = 'dsh-inkmotion'
const repo = 'MindCastlePlayground/dsh-ink-motion'
export const releases = 'https://github.com/' + repo + '/releases'
const api = 'https://api.github.com/repos/' + repo + '/releases/latest'
const headers = { 'User-Agent': NAME + '-updater' }
const maxSize = 64 * 1024 * 1024

export class UpdateError extends Error {}

async function discard(response) {
  if (response.body?.cancel) await response.body.cancel()
  else response.body?.destroy()
}

async function metadata(response) {
  if (!response.ok) {
    await discard(response)
    throw new UpdateError('HTTP ' + response.status)
  }
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > 1024 * 1024) throw new UpdateError('invalidRelease')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function releaseFor(tag) {
  const version = normalizeVersion(tag)
  if (!version || !/^v\d+\.\d+\.\d+$/.test(tag) || tag !== 'v' + version) throw new UpdateError('invalidRelease')
  return { version, name: NAME + '-' + version + '.tgz', url: releases + '/tag/' + tag }
}

function asset(release, digest, size, notes = '', publishedAt = null) {
  const hash = /^sha256:([a-f0-9]{64})$/i.exec(digest)
  if (!hash || !Number.isSafeInteger(size) || size < 1 || size > maxSize) throw new UpdateError('invalidAsset')
  return { ...release, sha256: hash[1].toLowerCase(), size, notes: notes.slice(0, 12000), publishedAt }
}

const downloadUrl = release => releases + '/download/v' + release.version + '/' + release.name

// The public release page remains available when the API quota is exhausted.
// Bind the checksum to the same asset row, never to another archive in the list.
async function checkWeb(get, signal, onTrace, current) {
  const init = { headers, signal, onTrace, redirect: 'manual' }
  const latest = await get(releases + '/latest', init)
  const location = latest.headers.get('location')
  await discard(latest)
  if (!location) throw new UpdateError('rateLimit')
  const target = new URL(location, releases)
  const release = releaseFor(target.pathname.split('/').at(-1))
  if (target.href !== release.url) throw new UpdateError('invalidRelease')
  if (current && !isNewerVersion(release.version, current)) return release
  const html = await metadata(await get(releases + '/expanded_assets/v' + release.version, init))
  const path = new URL(downloadUrl(release)).pathname
  const rows = html.split(/<li\b/i).filter(row => row.includes('href="' + path + '"'))
  const digest = rows.length === 1 && /\bvalue="(sha256:[a-f0-9]{64})"/i.exec(rows[0].split('</li>')[0])
  if (!digest) throw new UpdateError('invalidAsset')
  const head = await get(downloadUrl(release), { headers, signal, onTrace, method: 'HEAD' })
  await discard(head)
  if (!head.ok) throw new UpdateError('HTTP ' + head.status)
  return asset(release, digest[1], Number(head.headers.get('content-length')))
}

export async function checkRelease({ signal, onTrace, get = githubFetch, current }) {
  const requestHeaders = { ...headers, Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) requestHeaders.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN
  const res = await get(api, { headers: requestHeaders, redirect: 'error', signal, onTrace })
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) {
    await discard(res)
    return checkWeb(get, signal, onTrace, current)
  }
  const raw = await metadata(res)
  let data
  try { data = JSON.parse(raw) } catch { throw new UpdateError('invalidRelease') }
  if (!data || data.draft || data.prerelease) throw new UpdateError('invalidRelease')
  const release = releaseFor(data.tag_name)
  if (current && !isNewerVersion(release.version, current)) return release
  const matches = Array.isArray(data.assets) ? data.assets.filter(item => item?.name === release.name) : []
  if (matches.length !== 1) throw new UpdateError('invalidAsset')
  const item = matches[0]
  return asset(release, item.digest, item.size, typeof data.body === 'string' ? data.body : '', data.published_at)
}

export async function diagnose({ signal, onTrace, get = githubFetch }) {
  const results = await Promise.all([api, releases + '/latest'].map(async url => {
    const host = new URL(url).hostname
    try {
      const res = await get(url, { method: 'HEAD', redirect: 'manual', signal, onTrace, headers })
      await discard(res)
      return host + ' HTTP ' + res.status
    } catch (err) {
      return host + ' ' + (signal.aborted ? 'TIMEOUT' : networkCode(err))
    }
  }))
  return results.join(' · ')
}

export function networkCode(err) {
  const code = err?.cause?.code || err?.code
  return typeof code === 'string' && /^[A-Z0-9_]{2,48}$/.test(code) ? code : 'NETWORK_ERROR'
}

// Read only the npm manifest, without extracting any archive paths.
export async function verifyFile(file, release) {
  const info = await stat(file)
  if (!info.isFile() || info.size !== release.size) throw new UpdateError('checksum')
  const bytes = await readFile(file)
  if (createHash('sha256').update(bytes).digest('hex') !== release.sha256) throw new UpdateError('checksum')
  try {
    const tar = await unpack(bytes, { maxOutputLength: 128 * 1024 * 1024 })
    let found = false
    for (let pos = 0; pos + 512 <= tar.length && tar[pos];) {
      const path = tar.toString('utf8', pos, pos + 100).split('\0')[0]
      const size = parseInt(tar.toString('ascii', pos + 124, pos + 136), 8)
      if (!Number.isSafeInteger(size) || size < 0 || pos + 512 + size > tar.length) throw new Error()
      if (path === 'package/package.json') {
        if (found || size > 1024 * 1024 || ![0, 48].includes(tar[pos + 156])) throw new Error()
        const pkg = JSON.parse(tar.toString('utf8', pos + 512, pos + 512 + size))
        if (pkg.name !== NAME || pkg.version !== release.version || !pkg.dsh?.bundle) throw new Error()
        found = true
      }
      pos += 512 + Math.ceil(size / 512) * 512
    }
    if (!found) throw new Error()
  } catch { throw new UpdateError('wrongPackage') }
}

async function lengthOf(file) {
  try { return (await stat(file)).size }
  catch (err) { if (err.code === 'ENOENT') return 0; throw err }
}

export async function cachedDownload(dir, release) {
  const file = join(dir, release.name)
  if (await lengthOf(file)) {
    try {
      await verifyFile(file, release)
      return { file, received: release.size }
    } catch (err) { if (!(err instanceof UpdateError)) throw err }
  }
  const size = await lengthOf(file + '.part')
  return { file: null, received: size <= release.size ? size : 0 }
}

export async function download(dir, release, { signal, onTrace, onProgress, get = githubFetch, force = false }) {
  await mkdir(dir, { recursive: true })
  const file = join(dir, release.name)
  const part = file + '.part'
  if (force) await rm(part, { force: true })
  let received = await lengthOf(part)
  if (received > release.size) received = 0
  if (received < release.size) {
    const request = { ...headers, Accept: 'application/octet-stream' }
    if (received) request.Range = 'bytes=' + received + '-'
    const res = await get(downloadUrl(release), { headers: request, signal, onTrace })
    if (res.status === 200) received = 0
    else if (res.status !== 206 || res.headers.get('content-range') !== 'bytes ' + received + '-' + (release.size - 1) + '/' + release.size) {
      await discard(res)
      if (received && [206, 416].includes(res.status)) {
        return download(dir, release, { signal, onTrace, onProgress, get, force: true })
      }
      throw new UpdateError('HTTP ' + res.status)
    }
    const fd = await open(part, received ? 'a' : 'w')
    try {
      for await (const chunk of res.body) {
        signal.throwIfAborted()
        if (received + chunk.length > release.size) throw new UpdateError('checksum')
        await fd.writeFile(chunk)
        received += chunk.length
        onProgress(received)
      }
    } finally { await fd.close() }
    if (received !== release.size) throw new UpdateError('incomplete')
  }
  signal.throwIfAborted()
  try { await verifyFile(part, release) }
  catch (err) {
    if (err instanceof UpdateError) await rm(part, { force: true })
    throw err
  }
  signal.throwIfAborted()
  await rename(part, file)
  return file
}
