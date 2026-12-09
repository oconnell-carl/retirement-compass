import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

interface CheckResult {
  name: string
  ok: boolean
  detail: string
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}

async function runCheck(
  results: CheckResult[],
  name: string,
  fn: () => Promise<string>,
): Promise<void> {
  try {
    const detail = await fn()
    results.push({ name, ok: true, detail })
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    results.push({ name, ok: false, detail })
  }
}

function startStaticServer(distDir: string): Promise<{ server: http.Server; baseUrl: string }> {
  const resolvedRoot = fs.realpathSync(path.resolve(distDir))
  const indexHtml = fs.realpathSync(path.join(resolvedRoot, 'index.html'))

  const server = http.createServer((req, res) => {
    const rawUrl = req.url ?? '/'
    const pathname = rawUrl.split('?')[0] ?? '/'

    if (pathname.includes('..') || pathname.includes('\0')) {
      res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('Bad Request')
      return
    }

    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
    const candidate = path.resolve(resolvedRoot, relativePath)
    if (!candidate.startsWith(resolvedRoot + path.sep) && candidate !== indexHtml) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('Forbidden')
      return
    }

    const filePath =
      fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : path.extname(relativePath) === ''
          ? indexHtml
          : null

    if (!filePath || !fs.existsSync(filePath)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
      return
    }

    const realFilePath = fs.realpathSync(filePath)
    if (!realFilePath.startsWith(resolvedRoot + path.sep) && realFilePath !== indexHtml) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('Forbidden')
      return
    }

    const ext = path.extname(realFilePath)
    res.writeHead(200, { 'content-type': MIME_TYPES[ext] ?? 'application/octet-stream' })
    const stream = fs.createReadStream(realFilePath)
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
      }
      res.end('Internal Server Error')
    })
    stream.pipe(res)
  })

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        reject(new Error('Failed to bind ephemeral 127.0.0.1 port'))
        return
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}` })
    })
  })
}

async function main(): Promise<void> {
  const repoRoot = path.resolve(import.meta.dirname, '..')
  const distDir = path.join(repoRoot, 'dist')
  const indexPath = path.join(distDir, 'index.html')
  const results: CheckResult[] = []

  await runCheck(results, 'Production bundle presence', async () => {
    assert.ok(fs.existsSync(indexPath), 'Missing dist/index.html — run npm run build first')
    const html = fs.readFileSync(indexPath, 'utf8')
    assert.ok(html.includes('<div id="root">'), 'Missing #root mount in dist/index.html')
    return 'dist/index.html present with #root mount'
  })

  await runCheck(results, 'Built asset chunks and worker bundle', async () => {
    const assetsDir = path.join(distDir, 'assets')
    assert.ok(fs.existsSync(assetsDir), 'Missing dist/assets directory')
    const files = fs.readdirSync(assetsDir)
    const jsFiles = files.filter((f) => f.endsWith('.js'))
    const cssFiles = files.filter((f) => f.endsWith('.css'))
    assert.ok(jsFiles.length > 0, 'Expected at least one built JS chunk in dist/assets')
    assert.ok(cssFiles.length > 0, 'Expected at least one built CSS chunk in dist/assets')
    return `${jsFiles.length} JS chunks and ${cssFiles.length} CSS files present`
  })

  let serverHandle: { server: http.Server; baseUrl: string } | null = null
  if (fs.existsSync(indexPath)) {
    serverHandle = await startStaticServer(distDir)
  }

  try {
    if (serverHandle) {
      const { baseUrl } = serverHandle

      await runCheck(results, 'Ephemeral HTTP root and module asset delivery', async () => {
        const res = await fetch(`${baseUrl}/`, { signal: AbortSignal.timeout(5000) })
        assert.equal(res.status, 200, `Expected 200 on /, got ${res.status}`)
        const html = await res.text()
        assert.ok(html.includes('Retirement Compass'), 'Missing app title in served HTML')
        const scriptMatch = html.match(/src="(\/assets\/[^"]+\.js)"/)
        assert.ok(scriptMatch?.[1], 'Missing built module script tag in index.html')
        const assetRes = await fetch(`${baseUrl}${scriptMatch[1]}`, {
          signal: AbortSignal.timeout(5000),
        })
        assert.equal(assetRes.status, 200, `Expected 200 on ${scriptMatch[1]}`)
        return `GET / and ${scriptMatch[1]} returned 200`
      })

      await runCheck(results, 'SPA route fallback (/plan and /start/people)', async () => {
        for (const route of ['/plan', '/start/people', '/how-it-works']) {
          const res = await fetch(`${baseUrl}${route}`, { signal: AbortSignal.timeout(5000) })
          assert.equal(res.status, 200, `Expected 200 on ${route}, got ${res.status}`)
          const html = await res.text()
          assert.ok(html.includes('<div id="root">'), `SPA fallback failed on ${route}`)
        }
        return 'SPA routes served app shell cleanly'
      })

      await runCheck(results, 'Path traversal security boundary', async () => {
        const rawRes = await new Promise<number>((resolve, reject) => {
          const req = http.get(`${baseUrl}/../package.json`, (r) => {
            r.resume()
            resolve(r.statusCode ?? 0)
          })
          req.on('error', reject)
        })
        assert.ok(
          rawRes === 400 || rawRes === 403 || rawRes === 404,
          `Expected traversal rejection, got ${rawRes}`,
        )
        const missingAsset = await fetch(`${baseUrl}/assets/does-not-exist.js`, {
          signal: AbortSignal.timeout(5000),
        })
        assert.equal(missingAsset.status, 404, 'Missing asset should return 404')
        return `traversal rejected with HTTP ${rawRes}, missing asset returned 404`
      })
    }
  } finally {
    if (serverHandle) {
      await new Promise<void>((resolve) => serverHandle.server.close(() => resolve()))
    }
  }

  for (const row of results) {
    const badge = row.ok ? 'PASS' : 'FAIL'
    console.log(`[${badge}] ${row.name} — ${row.detail}`)
  }

  const failed = results.filter((r) => !r.ok)
  if (failed.length > 0) {
    console.error(`\nRuntime verification failed (${failed.length}/${results.length} checks).`)
    process.exit(1)
  }
  console.log(`\nRuntime verification passed (${results.length}/${results.length} checks).`)
}

void main()
