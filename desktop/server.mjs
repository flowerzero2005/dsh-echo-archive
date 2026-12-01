import { createServer } from 'node:http'
import { readFile, stat, readdir } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { homedir } from 'node:os'

const root = join(dirname(fileURLToPath(import.meta.url)), 'web')
const cacheDir = join(homedir(), '.dsh', 'storages', 'session_projcache', 'sessions')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
}

/** Read one session projection file and pull the fields the intro needs. */
async function readSession(file) {
  try {
    const raw = await readFile(join(cacheDir, file), 'utf8')
    const record = JSON.parse(raw)?.record
    if (!record?.rows) return null
    const rows = record.rows
    const createdAt = Number(record.identity?.createdAt) || 0
    const lastPromptAt = Number(rows.sessionListMetadata?.val?.lastPromptAt) || createdAt
    const turns = Number(rows.sessionStats?.val?.turns) || 0
    const tokens = Number(rows.tokenUsage?.val?.totals?.outputTokens) || 0
    const surfaceTokens = Number(rows.contextPressure?.val?.surfaceTokens) || 0
    const contextWindow = Number(rows.contextPressure?.val?.contextWindow) || 1
    const pressure = Math.max(0, Math.min(1, surfaceTokens / contextWindow))
    const stats = rows.sessionStats?.val ?? {}
    const usage = rows.tokenUsage?.val?.totals ?? {}
    const breakdown = rows.contextBreakdown?.val?.breakdown ?? {}
    const lastUsed = rows.modelSelection?.val?.lastUsed ?? null
    const outline = rows.turnOutline?.val?.turns
    let prompt = null
    if (Array.isArray(outline)) {
      for (let i = outline.length - 1; i >= 0; i--) {
        const value = outline[i]?.prompt
        if (typeof value !== 'string') continue
        const text = value.trim()
        if (text.length < 2) continue
        // Skip synthetic or foreign prompts so the intro only ever shows the user's own words.
        if (text.startsWith('[system]') || text.startsWith('[[') || text.startsWith('@')) continue
        prompt = text.replace(/\s+/g, ' ').slice(0, 90)
        break
      }
    }
    return {
      id: file.replace(/^session-/, '').replace(/\.json$/, ''),
      createdAt,
      lastPromptAt,
      turns,
      tokens,
      pressure,
      prompt,
      title: typeof rows.title?.val === 'string' ? rows.title.val.slice(0, 60) : null,
      model: lastUsed?.model ?? null,
      provider: lastUsed?.provider ?? null,
      cwd: record.identity?.cwd ?? null,
      preset: typeof rows.agentPreset?.val === 'string' ? rows.agentPreset.val : null,
      steps: Number(stats.steps) || 0,
      llmMs: Number(stats.llmMs) || 0,
      toolMs: Number(stats.toolMs) || 0,
      surfaceTokens,
      contextWindow,
      inputTokens: Number(usage.uncachedInputTokens) || 0,
      cacheReadTokens: Number(usage.cacheReadTokens) || 0,
      systemTokens: Number(breakdown.systemTokens) || 0,
      toolsTokens: Number(breakdown.toolsTokens) || 0,
      messageTokens: Number(breakdown.messageTokens) || 0,
      lastMessageAt: Number(rows.timeContext?.val?.lastMessageTime) || lastPromptAt,
      goal: rows.goal?.val?.current?.objective ?? rows.goal?.val?.current?.title ?? null,
      planActive: Boolean(rows.plan?.val?.active),
      todoCount: Array.isArray(rows.todos?.val) ? rows.todos.val.length : Number(rows.todos?.val?.items?.length) || 0,
      cacheReadTokens: Number(usage.cacheReadTokens) || 0,
    }
  }
  catch {
    return null
  }
}

/** Aggregate local session history into the numbers and the one line the intro displays. */
export async function summary() {
  const files = await readdir(cacheDir).catch(() => [])
  const rows = []
  for (const file of files) {
    if (!file.endsWith('.json')) continue
    const row = await readSession(file)
    if (row) rows.push(row)
  }
  rows.sort((a, b) => b.lastPromptAt - a.lastPromptAt)
  const active = rows.filter(row => row.turns > 0)
  const oldest = rows.reduce((min, row) => row.createdAt > 0 && (min === 0 || row.createdAt < min) ? row.createdAt : min, 0)
  const newest = active.find(row => row.prompt !== null) ?? null
  return {
    sessions: rows.length,
    activeSessions: active.length,
    days: oldest > 0 ? Math.max(1, Math.round((Date.now() - oldest) / 86400000)) : 0,
    turns: rows.reduce((sum, row) => sum + row.turns, 0),
    steps: rows.reduce((sum, row) => sum + row.steps, 0),
    tokens: rows.reduce((sum, row) => sum + row.tokens, 0),
    pressure: newest?.pressure ?? 0,
    lastPrompt: newest?.prompt ?? null,
    lastAt: newest?.lastPromptAt ?? null,
    lastSessionId: newest?.id ?? null,
    latest: newest
      ? {
          id: newest.id,
          title: newest.title,
          model: newest.model,
          provider: newest.provider,
          cwd: newest.cwd,
          preset: newest.preset,
          turns: newest.turns,
          steps: newest.steps,
          llmMinutes: Math.round(newest.llmMs / 60000),
          toolMinutes: Math.round(newest.toolMs / 60000),
          outputTokens: newest.tokens,
          inputTokens: newest.inputTokens,
          cacheReadTokens: newest.cacheReadTokens,
          surfaceTokens: newest.surfaceTokens,
          contextWindow: newest.contextWindow,
          pressure: newest.pressure,
          breakdown: {
            system: newest.systemTokens,
            tools: newest.toolsTokens,
            message: newest.messageTokens,
          },
          lastMessageAt: newest.lastMessageAt,
          goal: newest.goal,
          planActive: newest.planActive,
          todoCount: newest.todoCount,
          cacheReadTokens: newest.cacheReadTokens,
        }
      : null,
  }
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(body)
}

async function serve(request, response) {
  const url = new URL(request.url || '/', 'http://localhost')
  if (url.pathname === '/api/summary') {
    try {
      sendJson(response, 200, await summary())
    }
    catch (error) {
      sendJson(response, 500, { error: String(error?.message ?? error) })
    }
    return
  }
  await serveFile(url, request, response)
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
    if (extname(file) === '.mp4') {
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

export function startEchoServer(port = Number(process.env.ECHO_ARCHIVE_PORT || 3144)) {
  return new Promise((resolveServer, reject) => {
    const server = createServer(serve)
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      resolveServer(server)
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  startEchoServer().then((server) => {
    process.stdout.write(`Echo Archive slice: http://127.0.0.1:${server.address().port}\n`)
  }).catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
}
