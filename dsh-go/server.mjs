import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), 'web')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.m4a': 'audio/mp4',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
}

async function serveFile(url, request, response) {
  const pathname = decodeURIComponent(url.pathname)
  const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`)
  if (!file.startsWith(`${resolve(root)}${sep}`) && file !== resolve(root)) {
    response.writeHead(403).end()
    return
  }
  try {
    const info = await stat(file)
    if (!info.isFile()) throw new Error('not a file')
    const data = await readFile(file)
    const headers = {
      'Content-Type': mime[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }
    if ([ 'helix.webp', 'm83.webp', 'carina.webp', 'black-hole.jpg', 'black-hole.mp4' ]
      .some(name => file === join(root, 'assets', 'workbench', name))) {
      headers['Access-Control-Allow-Origin'] = '*'
      headers['Cache-Control'] = 'public, max-age=3600'
    }
    if (['.mp4', '.m4a'].includes(extname(file))) {
      headers['Accept-Ranges'] = 'bytes'
      const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '')
      if (range) {
        const start = Number(range[1])
        const end = Math.min(data.length - 1, range[2] ? Number(range[2]) : data.length - 1)
        if (start > end) {
          response.writeHead(416, { ...headers, 'Content-Range': `bytes */${data.length}` }).end()
          return
        }
        response.writeHead(206, {
          ...headers, 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Content-Length': end - start + 1,
        }).end(data.subarray(start, end + 1))
        return
      }
    }
    response.writeHead(200, { ...headers, 'Content-Length': data.length })
    response.end(data)
  }
  catch {
    response.writeHead(404).end('Not found')
  }
}

export function startEchoServer(port = 3145) {
  return new Promise((resolveServer, reject) => {
    const server = createServer((request, response) => {
      const url = new URL(request.url || '/', 'http://localhost')
      serveFile(url, request, response).catch(() => response.writeHead(400).end())
    })
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      resolveServer(server)
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  startEchoServer().then((server) => {
    process.stdout.write(`DSH Go Echo Archive: http://127.0.0.1:${server.address().port}\n`)
  }).catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
}
