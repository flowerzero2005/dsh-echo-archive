import { createPublicSiteLoader } from './loader.js'
import { initEchoRepair } from './repair.js'
import { animateRoleScene, playWorkbenchEntry, prepareRoleScenes, recordNumber, workbenches } from './workbench.js'

const stage = document.querySelector('#public-site-loader')
const repair = document.querySelector('#echo-repair')
const panel = document.querySelector('#echo-go-workbench')
const credits = panel.querySelector('.echo-go-workbench__credit')
const themeOptions = [...panel.querySelectorAll('[data-select-role]')]
const exit = document.querySelector('#echo-go-exit')
const start = stage.querySelector('.echo-go-opening-action')
const framed = window.parent !== window
const returnToChat = framed && new URLSearchParams(location.search).get('return') === 'chat'
const lightPhases = new Set(['collapse', 'safe', 'safe-form', 'white-pause', 'return', 'return-handoff', 'authorization'])
const preference = 'echo-archive:go-quiet'
let stopScene
let stopEntry
let role = ''
let quiet = false
try { quiet = localStorage.getItem(preference) === 'true' } catch {}

function notify(type, value) {
  if (framed) window.parent.postMessage({ type, role: value }, location.origin)
}

function syncTone() {
  const light = !role && (lightPhases.has(stage.dataset.phase)
    || stage.dataset.state === 'whiteout' || !repair.hidden)
  document.documentElement.dataset.tone = light ? 'light' : 'dark'
  notify('echo-archive:caption', light ? 'light' : 'dark')
}

function close() {
  if (framed) notify('echo-archive:cancel')
  else location.reload()
}

function showWorkbench(next) {
  if (!Object.hasOwn(workbenches, next) || role === next) return
  if (returnToChat) {
    role = next
    notify('echo-archive:role', next)
    return
  }
  const origin = performance.now()
  const info = workbenches[next]
  role = next
  panel.dataset.role = role
  panel.querySelector('h1').textContent = info.title
  panel.querySelector('[data-workbench-role]').textContent = info.name
  panel.querySelector('[data-workbench-record]').textContent = recordNumber(role)
  credits.textContent = info.credit
  for (const button of themeOptions) button.setAttribute('aria-pressed', String(button.dataset.selectRole === role))
  panel.hidden = false
  stopScene?.()
  stopEntry?.()
  stopScene = animateRoleScene(panel.querySelector('canvas'), role, {
    quiet: () => quiet, coveredUntil: origin + 5150, origin,
  })
  playIdentityEntry(origin)
  stage.remove()
  syncTone()
}

function playIdentityEntry(origin) {
  panel.inert = true
  stopEntry = playWorkbenchEntry(role, () => {
    panel.inert = false
    panel.querySelector('h1').focus({ preventScroll: true })
  }, { origin })
}

exit.textContent = returnToChat ? '返回聊天' : framed ? '退出' : '重播'
exit.setAttribute('aria-label', framed ? '退出回声档案' : '重播回声档案')
exit.addEventListener('click', close)
panel.querySelector('[data-replay]').addEventListener('click', () => location.reload())
panel.querySelector('[data-quiet]').addEventListener('change', event => {
  quiet = event.currentTarget.checked
  try { localStorage.setItem(preference, String(quiet)) } catch {}
})
panel.querySelector('[data-quiet]').checked = quiet
for (const button of themeOptions) button.addEventListener('click', () => showWorkbench(button.dataset.selectRole))
window.addEventListener('keydown', event => { if (event.key === 'Escape') close() })
window.addEventListener('echo-archive:role', event => showWorkbench(event.detail?.role))
window.addEventListener('echo-archive:finished', event => showWorkbench(event.detail?.role || 'listener'))

const loader = createPublicSiteLoader()
start.addEventListener('click', () => {
  start.disabled = true
  loader.start()
}, { once: true })
start.disabled = false
initEchoRepair(stage, loader)
if (!returnToChat) prepareRoleScenes()
const observer = new MutationObserver(syncTone)
observer.observe(stage, { attributes: true, attributeFilter: ['data-phase', 'data-skipped', 'data-state'] })
observer.observe(repair, { attributes: true, attributeFilter: ['hidden'] })
notify('echo-archive:ready')
syncTone()
if (framed) {
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin || event.data?.type !== 'echo-archive:probe') return
    notify('echo-archive:ready')
    syncTone()
  })
}
window.addEventListener('pagehide', () => {
  observer.disconnect()
  loader.dispose()
  stopScene?.()
  stopEntry?.()
}, { once: true })
