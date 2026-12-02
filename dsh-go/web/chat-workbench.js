import { animateRoleScene, ENTRY_UNCOVER_MS, playWorkbenchEntry, prepareRoleScenes, workbenches } from './workbench.js'
import { playWorkbenchSwitch } from './workbench-switch.js'

const roleKey = 'echo-archive:go-chat-role'
const motionKey = 'echo-archive:go-chat-motion'
const darkThemeId = 'echo-archive-go-dark'
const roleMarks = {
  listener: '<path d="M1.8 12c5.4-7.9 14.8-7.9 20.4 0-5.6 7.9-15 7.9-20.4 0Z"/><path opacity=".55" d="M5.6 6.6a9 9 0 0 1 12.8 0M5.6 17.4a9 9 0 0 0 12.8 0"/><circle cx="12" cy="12" r="3.1"/>',
  navigator: '<circle cx="12" cy="12" r="5.7"/><ellipse cx="12" cy="12" rx="10.8" ry="3.65" transform="rotate(-33 12 12)"/><path opacity=".62" d="M13.8 3.9a8.4 8.4 0 0 1 5.4 3.5M4.7 16.7a8.4 8.4 0 0 0 5.5 3.4"/>',
  weaver: '<path d="m12 3.6 5.4 3.1v6.2L12 16l-5.4-3.1V6.7L12 3.6Z"/><path d="m6.6 6.7 5.4 3.1 5.4-3.1M12 9.8V16m-8 2.3v-3.7m0 3.7 5 2.9m10.9-2.9v-3.7m0 3.7-5 2.9"/>',
}
const markSource = role => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#e1eeff" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${roleMarks[role]}</svg>`,
)
const modules = {
  AppFrame: ['layout', { frame: 'frame', center: 'centerCol', sidebar: 'sidebarCol' }],
  SidebarRoot: ['sidebar', {
    'new-session': 'newSession', 'panel-button': 'panelRow', 'panel-active': 'panelEntryActive',
    'brand-mark': 'brandMark', 'rail-mark': 'railMark', brand: 'brand',
    'sidebar-root': 'root', 'sidebar-footer': 'footArea', 'sidebar-navigation': 'panelList',
  }],
  WorkspaceBrowser: ['workspace', { 'workspace-list': 'listArea', 'workspace-header': 'sectionHeader', 'workspace-tree': 'treeBody' }],
  Rows: ['workspace', { 'session-row': 'sessionRow', 'session-selected': 'selected', 'project-row': 'projectRow', 'session-title': 'title' }],
  ConversationRoot: ['conversation', { 'conversation-root': 'root', 'composer-hero': 'composerHero', header: 'header' }],
  InputBar: ['conversation', { send: 'primary', add: 'add', placeholder: 'placeholder', modes: 'modes' }],
  UserText: ['conversation', { 'user-text': 'root' }],
  ModelSelect: ['model-selection', { model: 'trigger' }],
  PermissionSelect: ['permission-presets', { permission: 'trigger' }],
}

function hostSelectors() {
  const selectors = { frame: '[data-slot="root"] > [class*="_frame"]' }
  for (const [file, [plugin, parts]] of Object.entries(modules)) {
    const ns = `@deepseek-ai/dsh-client-ui-${plugin}/${file}.module.css`
    const css = document.head.querySelector(`style[data-plugin-css="${ns}"]`)?.textContent ?? ''
    for (const [part, name] of Object.entries(parts)) {
      const match = css.match(new RegExp(`\\.[a-zA-Z0-9_-]+_${name}(?![a-zA-Z0-9_-])`))
      if (match) selectors[part] = match[0]
    }
  }
  return selectors
}

export async function loadChatWorkbench() {
  return Promise.all(['chat-workbench.css', 'workbench.css'].map(async file => {
    const response = await fetch(new URL(file, import.meta.url))
    if (!response.ok) throw Error('工作台样式加载失败')
    return response.text()
  }))
}

export function attachChatWorkbench([themeCSS, entryCSS], replay, ctx) {
  const root = document.documentElement
  const decorations = new Set()
  const materials = { sand: 'star-sand.webp', helix: 'helix.webp', disc: 'black-hole.jpg', carina: 'carina.webp' }
  const style = document.createElement('style')
  let role, frame, canvas, stopScene, stopTransition, selectors, scheduled
  let unregisterDark
  let quiet = false
  try {
    role = localStorage.getItem(roleKey)
    quiet = localStorage.getItem(motionKey) === 'quiet'
  } catch { /* available for this launch */ }
  if (!Object.hasOwn(workbenches, role)) role = null
  root.toggleAttribute('data-echo-quiet', quiet)
  for (const [name, file] of Object.entries(materials)) {
    root.style.setProperty('--echo-' + name, `url("${new URL('assets/workbench/' + file, import.meta.url)}")`)
  }
  style.id = 'echo-go-chat-workbench'
  document.head.append(style)
  prepareRoleScenes()

  const trigger = document.createElement('button')
  trigger.className = 'echo-workbench-trigger'
  trigger.type = 'button'
  trigger.textContent = '工作台'
  trigger.setAttribute('aria-haspopup', 'dialog')
  const menu = document.createElement('dialog')
  menu.className = 'echo-workbench-menu echo-go-chat-menu'
  menu.setAttribute('aria-label', '工作台设置')
  const choices = document.createElement('div')
  choices.className = 'echo-workbench-choices'
  for (const [id, info] of Object.entries(workbenches)) {
    const choice = document.createElement('button')
    choice.type = 'button'
    choice.dataset.choice = id
    const mark = document.createElement('i')
    mark.setAttribute('aria-hidden', 'true')
    const icon = document.createElement('img')
    icon.alt = ''
    icon.src = markSource(id)
    mark.append(icon)
    const name = document.createElement('span')
    name.textContent = info.name
    const title = document.createElement('small')
    title.textContent = info.title
    choice.append(mark, name, title)
    choice.onclick = () => { menu.close(); switchRole(id) }
    choices.append(choice)
  }
  const controls = document.createElement('div')
  controls.className = 'echo-workbench-options'
  for (const [text, action] of [
    ['恢复默认主题', () => switchRole(null)],
    ['重播回声档案', replay],
    ['关闭', () => {}],
  ]) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = text
    button.onclick = () => { menu.close(); action() }
    controls.append(button)
  }
  const quietLabel = document.createElement('label')
  const quietToggle = document.createElement('input')
  quietToggle.type = 'checkbox'
  quietToggle.checked = quiet
  quietToggle.onchange = () => {
    quiet = quietToggle.checked
    root.toggleAttribute('data-echo-quiet', quiet)
    try { localStorage.setItem(motionKey, quiet ? 'quiet' : 'animated') } catch {}
  }
  quietLabel.append(quietToggle, '静止背景')
  controls.prepend(quietLabel)
  menu.append(choices, controls)
  document.body.append(menu)
  trigger.onclick = () => {
    for (const option of choices.children) option.setAttribute('aria-pressed', String(option.dataset.choice === role))
    const rect = trigger.getBoundingClientRect()
    menu.style.setProperty('--echo-menu-top', (rect.bottom + 6) + 'px')
    menu.style.setProperty('--echo-menu-right', Math.max(10, innerWidth - rect.right) + 'px')
    menu.showModal()
  }

  function mountScene(origin) {
    stopScene?.()
    canvas?.remove()
    canvas = null
    if (!frame || !role) return
    canvas = document.createElement('canvas')
    canvas.id = 'echo-workbench-scene'
    canvas.setAttribute('aria-hidden', 'true')
    frame.prepend(canvas)
    stopScene = animateRoleScene(canvas, role, {
      origin, coveredUntil: origin === undefined ? undefined : origin + ENTRY_UNCOVER_MS,
      light: () => !document.body.hasAttribute('data-ds-dark-theme'), quiet: () => quiet,
    })
  }

  function decorate(parent, name, children) {
    if (!parent || parent.querySelector(':scope > .' + name)) return
    const layer = document.createElement('div')
    layer.className = name
    layer.setAttribute('aria-hidden', 'true')
    layer.innerHTML = children
    parent.prepend(layer)
    decorations.add(layer)
  }

  function sync() {
    scheduled = 0
    const next = document.querySelector('[data-shell-overlay]')?.parentElement
    if (frame !== next) {
      frame = next
      mountScene()
    }
    if (!frame) return
    const tools = frame.querySelector('[data-conversation-header-corner]')
    const sidebar = frame.querySelector(selectors['sidebar-root'] ?? '[data-slot="sidebar"]')
    const composer = frame.querySelector('[data-composer-card]')
    const actions = tools ?? composer
    if (actions && trigger.parentElement !== actions) actions.prepend(trigger)
    trigger.toggleAttribute('data-composer-fallback', !tools)
    if (role) {
      decorate(sidebar, 'echo-side-atmosphere', '<div class="echo-side-instruments"><i></i></div><div class="echo-side-observatory"><i></i><i></i><i></i></div><i class="echo-side-edge"></i><i class="echo-side-dust"></i><i class="echo-side-meteor"></i><i class="echo-side-route"></i>')
      decorate(composer, 'echo-composer-ambience', '<i></i><i></i><i class="echo-composer-trace"></i><span class="echo-composer-rail"><i></i><i></i></span>')
      for (const element of decorations) if (!element.isConnected) decorations.delete(element)
    }
  }

  function refreshStyles() {
    selectors = hostSelectors()
    const css = entryCSS + themeCSS.replace(/:--echo-([a-z-]+)/g, (_, part) => selectors[part] ?? ':not(*)')
    if (style.textContent !== css) style.textContent = css
    sync()
  }

  function syncAppearance() {
    if (!role || ctx.theme.getTheme().preference !== 'system') return
    ctx.theme.setTheme(darkThemeId)
  }

  function setRole(next, origin) {
    role = next
    if (next) {
      root.dataset.echoRole = next
      root.style.setProperty('--echo-brand-mark', `url("${markSource(next)}")`)
    } else {
      delete root.dataset.echoRole
      root.style.removeProperty('--echo-brand-mark')
    }
    if (next) {
      unregisterDark ??= ctx.theme.register({ id: darkThemeId, colorScheme: 'dark', tokens: {} })
      syncAppearance()
    } else {
      unregisterDark?.()
      unregisterDark = undefined
    }
    try {
      if (next) localStorage.setItem(roleKey, next)
      else localStorage.removeItem(roleKey)
    } catch {}
    mountScene(origin)
    sync()
  }

  function stopEffects() {
    stopTransition?.()
    stopTransition = null
    delete root.dataset.echoSwitching
  }

  function switchRole(next) {
    if (next === role) return
    stopEffects()
    const commit = () => setRole(next)
    if (!frame || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commit()
      return
    }
    root.dataset.echoSwitching = ''
    stopTransition = playWorkbenchSwitch({ frame, previous: canvas, from: role, to: next, commit, finish: stopEffects })
  }

  refreshStyles()
  setRole(role)
  const stopAppearance = ctx.on('theme/change', () => {
    // Registration also emits a change. Let it finish before selecting the local palette.
    if (unregisterDark) syncAppearance()
  })
  const styles = new MutationObserver(refreshStyles)
  styles.observe(document.head, { childList: true })
  const dom = new MutationObserver(() => { scheduled ||= requestAnimationFrame(sync) })
  dom.observe(document.body, { childList: true, subtree: true })
  return {
    enter(next, finish, covered) {
      stopEffects()
      const origin = performance.now()
      setRole(next, origin)
      stopTransition = playWorkbenchEntry(next, () => {
        stopTransition = null
        finish()
      }, { origin, onDark: covered })
    },
    dispose() {
      stopAppearance()
      unregisterDark?.()
      dom.disconnect()
      styles.disconnect()
      cancelAnimationFrame(scheduled)
      stopEffects()
      stopScene?.()
      canvas?.remove()
      trigger.remove()
      menu.remove()
      style.remove()
      delete root.dataset.echoRole
      delete root.dataset.echoQuiet
      root.style.removeProperty('--echo-brand-mark')
      for (const name of Object.keys(materials)) root.style.removeProperty('--echo-' + name)
      for (const element of decorations) element.remove()
    },
  }
}
