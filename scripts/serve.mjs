// Serves the ready-built website (dist) on this computer only. No npm install needed.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { exec } from 'node:child_process'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = normalize(fileURLToPath(new URL('../dist', import.meta.url)))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
if (!existsSync(join(root, 'index.html'))) { console.error('The "dist" folder is missing. Extract the full zip first.'); process.exit(1) }

const open = url => { if (process.platform === 'win32') exec(`start "" "${url}"`) }
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const file = normalize(join(root, path === '/' ? 'index.html' : path))
    if (!file.startsWith(root + sep)) throw new Error('outside')
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(body)
  } catch { res.writeHead(404).end('Not found') }
})
let port = 5180
server.on('error', e => {
  if (e.code === 'EADDRINUSE' && port < 5190) server.listen(++port, '127.0.0.1')
  else { console.error(e.message); process.exit(1) }
})
server.on('listening', () => {
  const url = `http://localhost:${port}/`
  console.log(`\n  GymDesk is running:  ${url}\n\n  Keep this window open. Close it to stop the website.\n`)
  open(url)
})
server.listen(port, '127.0.0.1')
