window.__ModuleLoader__.load({
  id: 'dsh-go-echo-archive',
  factory(require) {
    const { createElement: h, useEffect, useLayoutEffect, useRef, useState } = require('react')
    const { createPortal } = require('react-dom')
    const name = 'dsh-go-echo-archive'
    const playerUrl = '/echo-archive/?host=dshgo'
    const storageKey = 'dsh-go-echo-archive:startup'
    const webOpeningKey = 'dsh-go-echo-archive:web-opening'
    const label = '回声档案'
    const touchControls = 'button:not(:disabled), input:not(:disabled), [role="slider"], .public-site-loader__risk-document'
    let overlayShown = false

    function hostDialogOpen() {
      return [...document.querySelectorAll('[role="dialog"][aria-modal="true"]:not([data-echo-go-player]), dialog[open]')]
        .some(node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible')
    }

    function Archive({ overlay = false, home = false, covered = false, onClose, onIdentity }) {
      const [open, setOpen] = useState(() => {
        if (!overlay) return true
        try { return !overlayShown && sessionStorage.getItem(storageKey) !== 'shown' }
        catch { return !overlayShown }
      })
      const [state, setState] = useState('loading')
      const [attempt, setAttempt] = useState(0)
      const [failure, setFailure] = useState('')
      const [overlayAllowed, setOverlayAllowed] = useState(false)
      const touchTargets = useRef(null)
      const frame = useRef(null)
      const loaded = state === 'ready' || state === 'light'
      const source = home ? playerUrl + '&return=chat' : playerUrl
      const actions = useRef({ onClose, onIdentity })
      actions.current = { onClose, onIdentity }

      useLayoutEffect(() => {
        if (!overlay) return
        const root = document.documentElement
        const attribute = 'data-dsh-go-island-form'
        const update = () => setOverlayAllowed(root.getAttribute(attribute) === 'overlay')
        const observer = new MutationObserver(update)
        observer.observe(root, { attributes: true, attributeFilter: [attribute] })
        update()
        return () => observer.disconnect()
      }, [overlay])

      function retry() {
        setState('loading')
        setFailure('')
        setAttempt(previous => previous + 1)
        setOpen(true)
      }

      function checkFrame() {
        if (frame.current?.contentDocument?.querySelector('#public-site-loader')) {
          frame.current.contentWindow.postMessage({ type: 'echo-archive:probe' }, location.origin)
        }
      }

      function dismiss() {
        if (home) actions.current.onClose()
        else setOpen(false)
      }

      useLayoutEffect(() => {
        if (!open || (overlay && !overlayAllowed)) return
        const controller = new AbortController()
        const cancel = () => dismiss()
        let ready = false
        const timer = setTimeout(async () => {
          let message = '画面已打开，但动画脚本没有响应。'
          try {
            const response = await fetch(source, { method: 'HEAD', cache: 'no-store',
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4500)]) })
            if (!response.ok) message = `动画资源请求失败（HTTP ${response.status}）。`
            else if (response.headers.get('X-Echo-Archive') !== '1.0.0') message = '当前引擎没有返回回声档案资源。'
          } catch { message = '无法连接提供动画资源的引擎。' }
          if (ready || controller.signal.aborted) return
          setFailure(message)
          setState('unavailable')
        }, 14000)
        const onMessage = event => {
          if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return
          if (event.data?.type === 'echo-archive:ready') {
            if (ready) return
            ready = true
            clearTimeout(timer)
            setState('ready')
            if (overlay) {
              overlayShown = true
              try { sessionStorage.setItem(storageKey, 'shown') } catch {}
            }
          }
          if (!ready) return
          if (event.data?.type === 'echo-archive:caption') setState(event.data.role === 'light' ? 'light' : 'ready')
          if (event.data?.type === 'echo-archive:cancel') cancel()
          if (home && event.data?.type === 'echo-archive:role' && ['listener', 'navigator', 'weaver'].includes(event.data.role)) {
            actions.current.onIdentity(event.data.role)
          }
        }
        const onKey = event => { if (event.key === 'Escape' && (!home || !hostDialogOpen())) cancel() }
        const onVisibility = () => { if (!home && document.hidden && ready) cancel() }
        window.addEventListener('message', onMessage)
        window.addEventListener('keydown', onKey)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          clearTimeout(timer)
          controller.abort()
          window.removeEventListener('message', onMessage)
          window.removeEventListener('keydown', onKey)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [open, overlay, overlayAllowed, source, attempt])

      useLayoutEffect(() => {
        if (!open || !overlayAllowed || !loaded) return
        const container = touchTargets.current
        let last = ''
        const sync = () => {
          const page = frame.current?.contentDocument
          if (!page) return
          const rects = []
          for (const control of page.querySelectorAll(touchControls)) {
            const target = control.closest('label') || control
            if (target.closest('[inert], [hidden], [aria-hidden="true"]')) continue
            const { x, y, width, height } = target.getBoundingClientRect()
            if (!width || !height || !target.contains(page.elementFromPoint(x + width / 2, y + height / 2))) continue
            rects.push([x, y, width, height].map(Math.round))
          }
          const key = JSON.stringify(rects)
          if (key === last) return
          last = key
          // DSH Go's overlay measures DOM elements. Mirror the actual controls below the iframe.
          container.replaceChildren(...rects.map(([x, y, width, height]) => {
            const area = document.createElement('i')
            Object.assign(area.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px' })
            return area
          }))
        }
        sync()
        const timer = setInterval(sync, 200)
        return () => { clearInterval(timer); container.replaceChildren() }
      }, [open, overlayAllowed, loaded])

      if (overlay && !overlayAllowed) return null
      if (!open) {
        return overlay ? null : h('div', { style: { padding: 24 } },
          h('button', {
            type: 'button', style: { minHeight: 44 },
            onClick: retry,
          }, '重播回声档案'))
      }
      const light = state === 'light'
      const stage = {
        position: 'fixed', zIndex: 500, overflow: 'hidden', isolation: 'isolate', pointerEvents: 'auto',
        top: 'max(var(--dsh-app-inset-top, 0px), var(--dsh-go-island-top, 0px))',
        right: 'var(--dsh-app-inset-right, 0px)',
        bottom: 'max(var(--dsh-app-inset-bottom, 0px), var(--dsh-go-island-bottom, 0px))',
        left: 'var(--dsh-app-inset-left, 0px)',
        background: light ? '#fbfbfa' : '#010205', color: light ? '#182330' : '#e5eff9',
      }
      if (home) stage.zIndex = 2147483000
      if (covered) stage.display = 'none'
      return h('section', { role: home ? 'dialog' : undefined, 'aria-modal': home ? true : undefined,
        'aria-label': label, 'data-echo-go-player': '', 'data-dsh-adapt': 'off', style: stage },
        overlay && loaded ? h('div', { ref: touchTargets, 'aria-hidden': true, style: { position: 'absolute', inset: 0 } }) : null,
        state === 'unavailable'
          ? h('div', { style: { padding: 24 } },
            h('p', { role: 'status' }, failure),
            h('button', { type: 'button', style: { minHeight: 44, marginInlineEnd: 12 }, onClick: retry }, '重新加载'),
            h('button', { type: 'button', style: { minHeight: 44 }, onClick: dismiss }, home ? '返回聊天' : '关闭'))
          : h('iframe', {
            key: attempt, ref: frame, title: label, src: source, allow: 'autoplay', onLoad: checkFrame,
            style: { position: 'absolute', inset: 0, zIndex: 1, width: '100%', height: '100%', border: 0, visibility: loaded ? 'visible' : 'hidden' },
          }),
        state === 'loading' ? h('div', { style: { position: 'absolute', left: 18, bottom: 18 } },
          h('p', { role: 'status' }, '正在恢复回声信号…'),
          home ? h('button', { type: 'button', className: 'echo-workbench-trigger', onClick: dismiss }, '直接进入聊天') : null) : null)
    }

    function WebHome({ themeContext }) {
      const [playing, setPlaying] = useState(false)
      const [transition, setTransition] = useState(false)
      const [covered, setCovered] = useState(false)
      const theme = useRef(null)
      const opening = useRef(false)
      useEffect(() => {
        let active = true
        let timer
        function open() {
          if (opening.current) return
          opening.current = true
          try { sessionStorage.setItem(webOpeningKey, 'shown') } catch {}
          setPlaying(true)
        }
        function startWhenReady() {
          try { if (sessionStorage.getItem(webOpeningKey) === 'shown') return } catch {}
          if (document.hidden || !document.querySelector('[data-shell-overlay]') || hostDialogOpen()) {
            timer = setTimeout(startWhenReady, 300)
            return
          }
          open()
        }
        import('/echo-archive/chat-workbench.js').then(async module => {
          const styles = await module.loadChatWorkbench()
          if (!active) return
          theme.current = module.attachChatWorkbench(styles, open, themeContext)
          timer = setTimeout(startWhenReady, 950)
        }).catch(error => console.warn('[回声档案]', error.message))
        return () => {
          active = false
          clearTimeout(timer)
          theme.current?.dispose()
          theme.current = null
        }
      }, [themeContext])
      useLayoutEffect(() => {
        if (!playing) return
        const update = () => setCovered(hostDialogOpen())
        const observer = new MutationObserver(update)
        observer.observe(document.body, { childList: true, subtree: true, attributes: true,
          attributeFilter: ['open', 'role', 'aria-modal', 'hidden', 'class'] })
        update()
        return () => observer.disconnect()
      }, [playing])
      function openIdentity(role) {
        if (transition || !theme.current) return
        theme.current.enter(role, () => {
          opening.current = false
          setTransition(false)
        }, () => setPlaying(false))
        setTransition(true)
      }
      return playing ? createPortal(h(Archive, { home: true, covered, onIdentity: openIdentity,
        onClose: () => {
          if (transition) return
          opening.current = false
          setPlaying(false)
        } }), document.body) : null
    }

    return {
      name,
      inject: ['slots', 'theme'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register(
          { name: 'main', key: name, id: name, label: () => label }, () => h(Archive)))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
          { name: 'sidebar.panellist', id: name, label }, () => null))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register(
          { name: 'shell.overlay', id: name + ':startup', order: 910, label: () => '回声档案启动中枢' },
          () => typeof window.DshAppState?.postMessage === 'function' ? h(WebHome, { themeContext: ctx }) : h(Archive, { overlay: true })))
      },
    }
  },
})
