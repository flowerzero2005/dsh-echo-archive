import { startEchoServer } from '../server.mjs'

export const name = 'dsh-echo-archive'

export function apply(ctx) {
  let localServer
  let disposed = false
  startEchoServer(3144).catch(async (error) => {
    if (error?.code !== 'EADDRINUSE') throw error
    const response = await fetch('http://127.0.0.1:3144/', { signal: AbortSignal.timeout(1500) })
    if (!response.ok || !(await response.text()).includes('name="echo-archive-workbenches" content="4"')) throw error
    return { close() {} }
  }).then((server) => {
    if (disposed) server.close()
    else localServer = server
  }).catch((error) => { ctx.logger?.error?.(error) })

  ctx.on?.('dispose', () => {
    disposed = true
    localServer?.close()
  })
}
