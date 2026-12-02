import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const resourcePath = '/echo-archive'
const webRoot = resolve(fileURLToPath(new URL('./web/', import.meta.url)))
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
}

export async function serveArchive(request, response) {
  const head = request.method === 'HEAD'
  if (!head && request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  let pathname
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  } catch {
    response.writeHead(400).end()
    return
  }
  if (pathname === resourcePath) {
    response.writeHead(307, { Location: resourcePath + '/' }).end()
    return
  }
  if (pathname.startsWith(resourcePath + '/')) pathname = pathname.slice(resourcePath.length)
  const file = resolve(webRoot, '.' + (pathname === '/' ? '/index.html' : pathname))
  const type = mime[extname(file)]
  if (!type || !file.startsWith(webRoot + sep)) {
    response.writeHead(404).end()
    return
  }
  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) {
    response.writeHead(404).end()
    return
  }
  const headers = {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'X-Echo-Archive': '1.0.0',
    'Cache-Control': 'no-cache',
  }
  let start = 0
  let end = info.size - 1
  let status = 200
  if (/^(audio|video)\//.test(type)) {
    headers['Accept-Ranges'] = 'bytes'
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || '')
    if (range && (range[1] || range[2])) {
      start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]))
      if (range[1] && range[2]) end = Math.min(end, Number(range[2]))
      if (start > end) {
        response.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + info.size }).end()
        return
      }
      status = 206
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size
    }
  }
  headers['Content-Length'] = end - start + 1
  response.writeHead(status, headers)
  if (head || info.size === 0) {
    response.end()
    return
  }
  const stream = createReadStream(file, { start, end })
  response.once('close', () => stream.destroy())
  stream.once('error', error => response.destroy(error))
  stream.pipe(response)
}

export function startEchoServer(port = 3145) {
  return new Promise((resolveServer, reject) => {
    const server = createServer(serveArchive)
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      resolveServer(server)
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  startEchoServer().then(server => {
    process.stdout.write('DSH Go Echo Archive: http://127.0.0.1:' + server.address().port + '/\n')
  }).catch(error => {
    process.stderr.write(error.message + '\n')
    process.exitCode = 1
  })
}
