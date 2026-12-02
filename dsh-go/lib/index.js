import { resourcePath, serveArchive } from '../server.mjs'

export const name = 'dsh-go-echo-archive'

export function apply(ctx) {
  ctx.inject(['webServer'], host => {
    host.effect(() => host.webServer.register({
      kind: 'prefix',
      path: resourcePath,
      handler: serveArchive,
    }))
  })
}
