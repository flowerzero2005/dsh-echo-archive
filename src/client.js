import { animateRoleScene, ENTRY_UNCOVER_MS, playWorkbenchEntry, prepareRoleScenes, workbenches } from '../web/workbench.js'
import { playWorkbenchSwitch } from './workbench-switch.js'
import entryCSS from '../web/workbench.css'
import hostCSS from './host-workbench.css'

const FRAME_ORIGIN = 'http://127.0.0.1:3144'
const ROLE_KEY = 'echo-archive:role'
const MOTION_KEY = 'echo-archive:background-motion'
const AUTOPLAY_KEY = 'echo-archive:autoplay'
const GLASS_KEY = 'echo-archive:glass'
const STARTED_KEY = 'echo-archive:startup-shown'
const MARKS = {
  listener: '<path d="M1.8 12c5.4-7.9 14.8-7.9 20.4 0-5.6 7.9-15 7.9-20.4 0Z"/><path opacity=".55" d="M5.6 6.6a9 9 0 0 1 12.8 0M5.6 17.4a9 9 0 0 0 12.8 0"/><circle cx="12" cy="12" r="3.1"/><path d="M12 10.8v2.4m-1.2-1.2h2.4"/>',
  navigator: '<circle cx="12" cy="12" r="5.7"/><ellipse cx="12" cy="12" rx="10.8" ry="3.65" transform="rotate(-33 12 12)"/><path opacity=".62" d="M13.8 3.9a8.4 8.4 0 0 1 5.4 3.5M4.7 16.7a8.4 8.4 0 0 0 5.5 3.4"/><circle cx="18.6" cy="6.65" r=".96" fill="currentColor" stroke="none"/>',
  weaver: '<path d="m12 3.6 5.4 3.1v6.2L12 16l-5.4-3.1V6.7L12 3.6Z"/><path d="m6.6 6.7 5.4 3.1 5.4-3.1M12 9.8V16m-8 2.3v-3.7m0 3.7 5 2.9m10.9-2.9v-3.7m0 3.7-5 2.9"/><path opacity=".61" d="M1.8 16.4h3.7m13 0h3.7m-10.2 1.4v4.6"/>',
}
const markSource = (role, ink = 'black') => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" color="${ink}" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${MARKS[role]}</svg>`,
)
const choiceMarks = Object.fromEntries(Object.entries({ listener: '#b8d4ff', navigator: '#fac2a7', weaver: '#e9d49d' })
  .map(([role, ink]) => [role, markSource(role, ink)]))

const modules = {
  'AppFrame': ['layout', { frame: 'frame', center: 'centerCol', sidebar: 'sidebarCol' }],
  'SidebarRoot': ['sidebar', {
    'new-session': 'newSession', 'panel-button': 'panelRow', 'panel-active': 'panelEntryActive',
    'brand-mark': 'brandMark', 'brand': 'brand', 'rail-mark': 'railMark', 'sidebar-root': 'root',
    'sidebar-footer': 'footArea', 'sidebar-navigation': 'panelList',
  }],
  'WorkspaceBrowser': ['workspace', { 'workspace-list': 'listArea', 'workspace-header': 'sectionHeader', 'workspace-tree': 'treeBody' }],
  'Rows': ['workspace', { 'session-row': 'sessionRow', 'session-selected': 'selected', 'project-row': 'projectRow', 'session-title': 'title' }],
  'ConversationRoot': ['conversation', { 'conversation-root': 'root', 'composer-hero': 'composerHero', header: 'header' }],
  'InputBar': ['conversation', { send: 'primary', add: 'add', placeholder: 'placeholder', modes: 'modes' }],
  'UserText': ['conversation', { 'user-text': 'root' }],
  'ModelSelect': ['model-selection', { model: 'trigger' }],
  'PermissionSelect': ['permission-presets', { permission: 'trigger' }],
}

function resolveHostParts() {
  const selectors = new Map()
  for (const [file, [plugin, parts]] of Object.entries(modules)) {
    const ns = `@deepseek-ai/dsh-client-ui-${plugin}/${file}.module.css`
    const css = document.head.querySelector(`style[data-plugin-css="${ns}"]`)?.textContent ?? ''
    for (const [target, name] of Object.entries(parts)) {
      const selector = css.match(new RegExp(`\\.[a-zA-Z0-9_-]+_${name}(?![a-zA-Z0-9_-])`))?.[0]
      if (selector) selectors.set(target, selector)
    }
  }
  return selectors
}

function getPreference(name) {
  try { return localStorage.getItem(name) }
  catch { return null }
}

function storePreference(name, value) {
  try {
    if (value === null) localStorage.removeItem(name)
    else localStorage.setItem(name, value)
  } catch { /* the current role remains usable with storage disabled */ }
}

function captionMode() {
  const inactive = { tone() {}, restore() {} }
  if (!document.documentElement.hasAttribute('data-windows-titlebar')) return inactive
  // DSH's Windows preload reads these computed colors to paint its native caption.
  const probe = [...document.body.children].find(node =>
    node.localName === 'span' && node.style.position === 'fixed' && node.style.visibility === 'hidden'
    && node.style.backgroundColor === 'var(--dsw-specific-sidebar-fill)'
    && node.style.color === 'var(--dsw-alias-label-primary)')
  if (!probe) return inactive
  const style = document.createElement('style')
  probe.setAttribute('data-echo-caption-probe', '')
  function tone(light) {
    const color = light ? '#fbfbfa' : '#010205'
    style.textContent = `body > [data-echo-caption-probe] { background-color:${color} !important; color:${color} !important; }`
  }
  tone(false)
  document.head.append(style)
  return { tone, restore() {
    probe.removeAttribute('data-echo-caption-probe')
    style.remove()
  } }
}

function hostFrame() {
  return document.querySelector('[data-shell-overlay]')?.parentElement
}

window.__ModuleLoader__.load({
  id: 'dsh-echo-archive',
  factory: require => {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const subscribers = new Set()
    const saved = getPreference(ROLE_KEY)
    const savedGlass = Number(getPreference(GLASS_KEY) ?? 50)
    let selected = Object.hasOwn(workbenches, saved) ? saved : null
    let snapshot = {
      role: selected, playing: false, handingOff: false,
      quiet: getPreference(MOTION_KEY) === 'quiet', autoplay: getPreference(AUTOPLAY_KEY) !== 'off',
      glass: Number.isFinite(savedGlass) ? Math.max(0, Math.min(100, savedGlass)) : 50,
      toolbar: null, sidebar: null, composers: [],
    }
    let previousFocus, restoreCaption, restoreFrame, stopEntry, stopScene, sceneCanvas, sceneRole
    let sceneObserver, styleObserver, styleNode, hostParts, stopSwitch, startupTimer
    let startupShown = false
    try { startupShown = sessionStorage.getItem(STARTED_KEY) === 'yes' }
    catch { /* persist in memory when storage is disabled */ }

    const subscribe = listener => {
      subscribers.add(listener)
      return () => subscribers.delete(listener)
    }
    const read = () => snapshot
    function update(part) {
      snapshot = { ...snapshot, ...part }
      if (Object.hasOwn(part, 'quiet')) document.documentElement.toggleAttribute('data-echo-quiet', part.quiet)
      for (const listener of subscribers) listener()
    }

    function mountScene(origin) {
      const { role } = snapshot
      const frame = hostFrame()
      if (origin === undefined && role === sceneRole && sceneCanvas?.parentElement === frame) return
      stopScene?.()
      sceneCanvas?.remove()
      sceneCanvas = null
      sceneRole = null
      if (!role || !frame) return
      sceneCanvas = document.createElement('canvas')
      sceneCanvas.id = 'echo-workbench-scene'
      sceneCanvas.setAttribute('aria-hidden', 'true')
      frame.prepend(sceneCanvas)
      sceneRole = role
      stopScene = animateRoleScene(sceneCanvas, role, {
        origin, coveredUntil: origin === undefined ? undefined : origin + ENTRY_UNCOVER_MS,
        light: () => !document.body.hasAttribute('data-ds-dark-theme'),
        quiet: () => snapshot.quiet && !snapshot.handingOff,
      })
    }

    function setTheme(role, origin) {
      const html = document.documentElement
      if (role) {
        html.dataset.echoRole = role
        html.style.setProperty('--echo-brand-mark', `url("${markSource(role)}")`)
      } else {
        delete html.dataset.echoRole
        html.style.removeProperty('--echo-brand-mark')
      }
      update({ role })
      mountScene(origin)
    }

    function enterPresentation() {
      if (restoreCaption) return
      closeSwitch()
      previousFocus = document.activeElement
      document.documentElement.dataset.echoPlaying = ''
      restoreCaption = captionMode()
      const frame = hostFrame()
      if (frame) {
        const inert = frame.inert
        frame.inert = true
        restoreFrame = () => { frame.inert = inert }
      }
    }

    function leavePresentation() {
      stopEntry?.()
      stopEntry = null
      update({ playing: false, handingOff: false })
      restoreFrame?.()
      restoreCaption?.restore()
      restoreFrame = restoreCaption = null
      delete document.documentElement.dataset.echoPlaying
      delete document.documentElement.dataset.echoArrival
      document.documentElement.style.removeProperty('--echo-host-uncover')
      const focus = previousFocus
      previousFocus = null
      requestAnimationFrame(() => {
        if (!restoreCaption && focus?.isConnected) focus.focus({ preventScroll: true })
      })
    }

    function cancel() {
      if (snapshot.handingOff) setTheme(selected)
      leavePresentation()
    }

    function openOverlay() {
      if (snapshot.playing || snapshot.handingOff) return
      startupShown = true
      try { sessionStorage.setItem(STARTED_KEY, 'yes') }
      catch { /* the sequence still starts with storage disabled */ }
      enterPresentation()
      update({ playing: true })
    }

    function openWorkbench(role) {
      if (!Object.hasOwn(workbenches, role) || snapshot.handingOff) return
      const origin = performance.now()
      enterPresentation()
      setTheme(role, origin)
      document.documentElement.dataset.echoArrival = role
      document.documentElement.style.setProperty('--echo-host-uncover', `${ENTRY_UNCOVER_MS}ms`)
      stopEntry = playWorkbenchEntry(role, () => {
        selected = role
        storePreference(ROLE_KEY, role)
        leavePresentation()
      }, { origin, onDark: () => restoreCaption?.tone(false) })
      update({ handingOff: true })
    }

    function closeSwitch() {
      stopSwitch?.()
      stopSwitch = null
      delete document.documentElement.dataset.echoSwitching
    }

    function switchWorkbench(role) {
      if (snapshot.playing || snapshot.handingOff || (role !== null && !Object.hasOwn(workbenches, role))) return
      closeSwitch()
      if (role === selected) return
      const commit = () => {
        selected = role
        storePreference(ROLE_KEY, role)
        setTheme(role)
      }
      const frame = hostFrame()
      if (!frame || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        commit()
        return
      }
      document.documentElement.dataset.echoSwitching = ''
      stopSwitch = playWorkbenchSwitch({ frame, previous: sceneCanvas, from: selected, to: role, commit, finish: closeSwitch })
    }

    function useSnapshot() {
      return React.useSyncExternalStore(subscribe, read)
    }

    function ArchiveTrigger({ close }) {
      React.useEffect(() => {
        openOverlay()
        close()
      }, [])
      return null
    }

    function ArchiveOverlay() {
      const { playing, handingOff, toolbar, sidebar, composers } = useSnapshot()
      const frame = React.useRef(null)
      const closeButton = React.useRef(null)
      React.useEffect(() => {
        function onMessage(event) {
          if (event.source !== frame.current?.contentWindow || event.origin !== FRAME_ORIGIN) return
          if (event.data?.type === 'echo-archive:caption') restoreCaption?.tone(event.data.role === 'light')
          if (event.data?.type === 'echo-archive:cancel') cancel()
          if (event.data?.type === 'echo-archive:role') openWorkbench(event.data.role)
          if (event.data?.type === 'echo-archive:complete' && !snapshot.handingOff) openWorkbench(event.data.role)
        }
        function onKey(event) {
          if (event.key === 'Escape' && (snapshot.playing || snapshot.handingOff)) {
            event.preventDefault()
            event.stopPropagation()
            cancel()
          }
        }
        window.addEventListener('message', onMessage)
        window.addEventListener('keydown', onKey, true)
        return () => {
          window.removeEventListener('message', onMessage)
          window.removeEventListener('keydown', onKey, true)
        }
      }, [])
      React.useEffect(() => {
        if (playing && !handingOff) closeButton.current?.focus({ preventScroll: true })
        if (handingOff) closeButton.current?.blur()
      }, [playing, handingOff])
      const player = playing ? createPortal(h('div', {
        className: 'echo-host-player', 'data-handoff': handingOff ? '' : undefined,
        role: 'dialog', 'aria-modal': 'true', 'aria-label': '回声档案',
      }, h('iframe', {
        ref: frame, title: '回声档案', src: `${FRAME_ORIGIN}/?host=dsh`, allow: 'autoplay',
      }), h('button', {
        ref: closeButton, className: 'echo-exit-player', type: 'button', onClick: cancel,
      }, '退出回声档案 · Esc')), document.body) : null
      return h(React.Fragment, null,
        toolbar && createPortal(h(WorkbenchMenu, { anchored: toolbar.hasAttribute('data-conversation-header-corner') }), toolbar),
        sidebar && createPortal(h('div', { className: 'echo-side-atmosphere', 'aria-hidden': 'true' },
          h('div', { className: 'echo-side-instruments' }, h('i')),
          h('div', { className: 'echo-side-observatory' }, h('i'), h('i'), h('i')),
          ...['edge', 'dust', 'meteor', 'route'].map(name => h('i', { key: name, className: `echo-side-${name}` }))), sidebar),
        ...composers.map((composer, index) => createPortal(h('div', { className: 'echo-composer-ambience', 'aria-hidden': 'true' },
          h('i'), h('i'), h('i', { className: 'echo-composer-trace' }),
          h('span', { className: 'echo-composer-rail' }, h('i'), h('i'))), composer, index)),
        player)
    }

    function WorkbenchChoices({ role, choose, decorate }) {
      return h('div', { role: 'group', className: 'echo-workbench-choices', 'aria-label': '工作台身份' },
          ...Object.entries(workbenches).map(([id, item]) => h('button', {
            key: id, type: 'button', 'data-choice': id, 'aria-pressed': id === role, onClick: () => choose(id),
          }, decorate && h('i', { 'aria-hidden': 'true' }, h('img', { src: choiceMarks[id], alt: '' })), h('span', null, item.name), decorate && h('small', null, item.title))),
          h('button', {
            type: 'button', className: 'echo-default-workbench', 'aria-pressed': !role, onClick: () => choose(null),
          }, 'DSH 默认外观'))
    }

    function applyGlass(value) {
      document.documentElement.style.setProperty('--echo-glass-offset', `${(50 - value) * .26}%`)
    }

    function WorkbenchOptions({ quiet, autoplay, glass }) {
      return h(React.Fragment, null,
        h('label', { className: 'echo-glass-setting' }, '面板通透度', h('input', {
          type: 'range', min: 0, max: 100, value: glass, onChange: event => {
            const glass = event.currentTarget.valueAsNumber
            applyGlass(glass)
            update({ glass })
            storePreference(GLASS_KEY, String(glass))
          },
        })),
        h('label', null, h('input', {
          type: 'checkbox', checked: quiet, onChange: event => {
            const quiet = event.currentTarget.checked
            update({ quiet })
            storePreference(MOTION_KEY, quiet ? 'quiet' : null)
          },
        }), '静止背景'),
        h('label', null, h('input', {
          type: 'checkbox', checked: autoplay, onChange: event => {
            const autoplay = event.currentTarget.checked
            update({ autoplay })
            storePreference(AUTOPLAY_KEY, autoplay ? null : 'off')
          },
        }), '打开 DSH 时显示启动界面'))
    }

    function WorkbenchMenu({ anchored }) {
      const { role, quiet, autoplay, glass, playing, handingOff } = useSnapshot()
      const [position, setPosition] = React.useState(null)
      const trigger = React.useRef(null)
      const panel = React.useRef(null)
      const id = React.useId()
      const open = !!position
      const close = (restore = false) => {
        setPosition(null)
        if (restore) trigger.current?.focus({ preventScroll: true })
      }
      React.useEffect(() => {
        if (!open) return
        panel.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
        const outside = event => {
          if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) close()
        }
        const escape = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            close(true)
          }
        }
        const resize = () => close()
        document.addEventListener('pointerdown', outside, true)
        window.addEventListener('keydown', escape, true)
        window.addEventListener('resize', resize)
        return () => {
          document.removeEventListener('pointerdown', outside, true)
          window.removeEventListener('keydown', escape, true)
          window.removeEventListener('resize', resize)
        }
      }, [open])
      const show = () => {
        if (open) return close(true)
        const bounds = trigger.current.getBoundingClientRect()
        setPosition({ right: Math.max(8, window.innerWidth - bounds.right), top: bounds.bottom + 8 })
      }
      return h(React.Fragment, null, h('button', {
        ref: trigger, className: 'echo-workbench-trigger', type: 'button',
        'data-fallback': !anchored ? '' : undefined, 'aria-controls': id, 'aria-expanded': open,
        'data-window-no-drag': '',
        'aria-haspopup': 'dialog', onClick: show, disabled: playing || handingOff,
      }, h('i', { 'aria-hidden': 'true' }), '工作台'),
      open && createPortal(h('section', {
        ref: panel, id, className: 'echo-workbench-menu', role: 'dialog', 'aria-label': '工作台设置', style: position,
      }, h('strong', null, '工作台'),
      h(WorkbenchChoices, { role, decorate: true, choose: value => { close(true); switchWorkbench(value) } }),
      h('div', { className: 'echo-workbench-options' }, h(WorkbenchOptions, { quiet, autoplay, glass }),
        h('button', { type: 'button', onClick: () => { close(true); openOverlay() } }, '重播开场'))), document.body))
    }

    function WorkbenchSettings() {
      const { role, quiet, autoplay, glass } = useSnapshot()
      return h('section', { className: 'echo-workbench-settings', 'aria-label': '回声档案工作台' },
        h('h3', null, '回声档案'),
        h(WorkbenchChoices, { role, choose: switchWorkbench }),
        h(WorkbenchOptions, { quiet, autoplay, glass }),
        h('div', null, h('button', { type: 'button', onClick: () => openOverlay() }, '重播回声档案')),
        h('details', null, h('summary', null, '天文影像来源'),
          ...Object.entries(workbenches).map(([id, item]) => h('p', { key: id }, `${item.title} · ${item.credit}`))))
    }

    function apply(ctx) {
      document.documentElement.toggleAttribute('data-echo-quiet', snapshot.quiet)
      const materials = { sand: 'star-sand.webp', helix: 'helix.webp', disc: 'black-hole.jpg', carina: 'carina.webp' }
      for (const [key, file] of Object.entries(materials)) {
        document.documentElement.style.setProperty(`--echo-${key}`, `url("${FRAME_ORIGIN}/assets/workbench/${file}")`)
      }
      applyGlass(snapshot.glass)
      function syncDom() {
        const frame = hostFrame()
        if (snapshot.role && !sceneCanvas?.isConnected) mountScene()
        const header = frame?.querySelector('[data-conversation-header-leading]')?.parentElement
        const toolbar = header?.querySelector('[data-conversation-header-corner]') ?? header ?? null
        const sidebarPart = hostParts.get('sidebar-root')
        const sidebar = sidebarPart ? frame?.querySelector(sidebarPart) ?? null : null
        const composers = Array.from(frame?.querySelectorAll('[data-composer-card]') ?? [])
        const changed = composers.length !== snapshot.composers.length || composers.some((card, index) => card !== snapshot.composers[index])
        if (toolbar !== snapshot.toolbar || sidebar !== snapshot.sidebar || changed) update({ toolbar, sidebar, composers })
      }
      function refreshStyles() {
        hostParts = resolveHostParts()
        const css = entryCSS + hostCSS.replace(/:--echo-([a-z-]+)/g, (_, part) => hostParts.get(part) ?? ':not(*)')
        if (styleNode.textContent !== css) styleNode.textContent = css
        syncDom()
      }
      styleNode = document.createElement('style')
      styleNode.id = 'echo-workbench-theme'
      refreshStyles()
      document.head.append(styleNode)
      styleObserver = new MutationObserver(refreshStyles)
      styleObserver.observe(document.head, { childList: true })
      // The host can replace its frame when switching sidebar modes or accounts.
      sceneObserver = new MutationObserver(syncDom)
      sceneObserver.observe(document.body, { childList: true, subtree: true })
      prepareRoleScenes(`${FRAME_ORIGIN}/assets/workbench/`)
      setTheme(selected)
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: 'dsh-echo-archive-overlay', order: 910,
      }, ArchiveOverlay))
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'echo-archive' }, () =>
        h(ArchiveTrigger, { close: () => ctx.layout.selectPanel(null) })))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: 'echo-archive', order: 20, label: '回声档案',
      }, () => null))
      ctx.slots.inject('settings.general.item', () => ctx.slots.register({
        name: 'settings.general.item', id: 'echo-archive-workbench', order: 76,
      }, WorkbenchSettings))
      function launchWhenReady() {
        const html = document.documentElement
        if (startupShown || !snapshot.autoplay) {
          delete html.dataset.echoStartupPending
          return
        }
        const dialog = [...document.querySelectorAll('[role="dialog"], dialog[open]')]
          .some(node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible')
        if (!hostFrame() || dialog || document.hidden) {
          if (dialog) delete html.dataset.echoStartupPending
          startupTimer = window.setTimeout(launchWhenReady, 400)
          return
        }
        openOverlay()
        delete html.dataset.echoStartupPending
      }
      if (snapshot.autoplay && !startupShown) {
        document.documentElement.dataset.echoStartupPending = ''
        startupTimer = window.setTimeout(launchWhenReady, selected ? 350 : 1550)
      }
      ctx.effect?.(() => () => {
        clearTimeout(startupTimer)
        closeSwitch()
        leavePresentation()
        setTheme(null)
        sceneObserver.disconnect()
        styleObserver.disconnect()
        styleNode.remove()
        document.documentElement.removeAttribute('data-echo-quiet')
        document.documentElement.removeAttribute('data-echo-startup-pending')
        for (const key of Object.keys(materials)) document.documentElement.style.removeProperty(`--echo-${key}`)
        document.documentElement.style.removeProperty('--echo-glass-offset')
      }, 'echo-archive: player and workbench cleanup')
    }

    return { apply, inject: ['slots', 'layout'] }
  },
})
