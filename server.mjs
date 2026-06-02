// EyePop Instant Vision — demo server
// Built by SideGuy (Encinitas) for Andy @ EyePop.ai.
//
// The API key stays SERVER-SIDE (per EyePop's own guidance: never put EYEPOP_API_KEY
// in a browser bundle). The browser sends raw image bytes here; this server runs them
// through the official @eyepop.ai/eyepop SDK and returns detection JSON.
//
// Run:
//   export EYEPOP_API_KEY=<your key from the EyePop dashboard>
//   npm install
//   npm start          # → http://localhost:3000
//
// Optional: export EYEPOP_SESSION_UUID=<uuid> to use a provisioned persistent worker.

import { createServer } from 'node:http'
import { readFile, writeFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EyePop } from '@eyepop.ai/eyepop'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 3000

if (!process.env.EYEPOP_API_KEY) {
  console.error('\n  ✗ EYEPOP_API_KEY is not set.')
  console.error('    Grab a key from your EyePop dashboard (Profile → API keys), then:')
  console.error('      export EYEPOP_API_KEY=<your key>')
  console.error('      npm start\n')
  process.exit(1)
}

// One worker session, reused across requests. Connected lazily on first detect.
let endpointPromise = null
async function getEndpoint() {
  if (!endpointPromise) {
    endpointPromise = (async () => {
      const endpoint = await EyePop.workerEndpoint().connect()
      // Default to the person model — no custom training required, works on any account.
      // Swap this for any Pop you've built (e.g. 'eyepop.object:latest' or a custom model).
      try {
        await endpoint.changePop({
          components: [
            { type: 'inference', model: 'eyepop.person:latest', categoryName: 'person' },
          ],
        })
      } catch (e) {
        // Persistent sessions are preconfigured; changePop may be disallowed — that's fine.
        console.warn('  · changePop skipped (using the session\'s configured Pop):', e.message)
      }
      return endpoint
    })()
  }
  return endpointPromise
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
      const html = await readFile(join(__dirname, 'public', 'index.html'))
      return send(res, 200, html, 'text/html; charset=utf-8')
    }

    if (req.method === 'POST' && req.url === '/detect') {
      const buf = await readBody(req)
      if (!buf.length) return send(res, 400, { error: 'empty image' })

      const ext = (req.headers['content-type'] || 'image/jpeg').split('/')[1].split(';')[0] || 'jpg'
      const tmp = join(tmpdir(), `eyepop-${Date.now()}-${Math.floor(performance.now())}.${ext}`)
      await writeFile(tmp, buf)

      try {
        const endpoint = await getEndpoint()
        const results = await endpoint.process({ source: { path: tmp } })
        const out = []
        for await (const r of results) out.push(r)
        // Most images return a single prediction object; videos return many frames.
        return send(res, 200, { predictions: out })
      } finally {
        unlink(tmp).catch(() => {})
      }
    }

    send(res, 404, { error: 'not found' })
  } catch (err) {
    console.error('  ✗ detect error:', err)
    send(res, 500, { error: String(err && err.message || err) })
  }
})

server.listen(PORT, () => {
  console.log(`\n  ✓ EyePop Instant Vision running → http://localhost:${PORT}`)
  console.log('    Drag an image into the browser to see live detection.\n')
})
