import { startEchoServer } from '../server.mjs'

export const name = 'dsh-go-echo-archive'

export function apply(ctx) {
  let server
  let disposed = false
  startEchoServer().then(opened => {
    if (disposed) opened.close()
    else server = opened
  }).catch(error => ctx.logger?.error?.(error))
  ctx.on('dispose', () => {
    disposed = true
    server?.close()
  })
}
