window.__ModuleLoader__.load({
  id: 'dsh-go-echo-archive',
  factory(require) {
    const { createElement: h, useEffect, useRef, useState } = require('react')
    const name = 'dsh-go-echo-archive'
    const origin = 'http://127.0.0.1:3145'
    const storageKey = 'dsh-go-echo-archive:startup'
    const label = '回声档案'
    let overlayShown = false
    const button = {
      minHeight: 44, padding: '0 14px', color: 'inherit', font: 'inherit',
      borderRadius: 8, border: '1px solid currentColor', background: 'transparent', cursor: 'pointer',
    }

    function Archive({ overlay = false }) {
      const [open, setOpen] = useState(() => {
        if (!overlay) return true
        try { return !overlayShown && sessionStorage.getItem(storageKey) !== 'shown' }
        catch { return !overlayShown }
      })
      const [state, setState] = useState('loading')
      const frame = useRef(null)

      useEffect(() => {
        if (!open) return
        overlayShown = true
        try { sessionStorage.setItem(storageKey, 'shown') } catch {}
        const cancel = () => setOpen(false)
        const timer = setTimeout(() => setState('unavailable'), 10000)
        const onMessage = event => {
          if (event.origin !== origin || event.source !== frame.current?.contentWindow) return
          if (event.data?.type === 'echo-archive:caption') setState(event.data.role === 'light' ? 'light' : 'ready')
          if (event.data?.type === 'echo-archive:ready') {
            clearTimeout(timer)
            setState('ready')
          }
          if (event.data?.type === 'echo-archive:cancel') cancel()
        }
        const onKey = event => { if (event.key === 'Escape') cancel() }
        const onVisibility = () => { if (document.hidden) cancel() }
        window.addEventListener('message', onMessage)
        window.addEventListener('keydown', onKey)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          clearTimeout(timer)
          window.removeEventListener('message', onMessage)
          window.removeEventListener('keydown', onKey)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [open])

      if (!open) {
        return overlay ? null : h('div', { style: { padding: 24 } },
          h('button', { type: 'button', style: button, onClick: () => { setState('loading'); setOpen(true) } }, '打开启动中枢'))
      }
      const light = state === 'light'
      const loaded = state === 'ready' || light
      const stage = {
        position: 'fixed', zIndex: 500, overflow: 'hidden', isolation: 'isolate', pointerEvents: 'auto',
        inset: 'var(--dsh-go-island-top, 0px) 0 var(--dsh-go-island-bottom, 0px)',
        background: light ? '#fbfbfa' : '#010205', color: light ? '#182330' : '#e5eff9',
      }
      return h('section', { 'aria-label': label, 'data-echo-go-player': '', 'data-dsh-adapt': 'off', style: stage },
        state === 'unavailable'
          ? h('p', { role: 'status', style: { margin: '72px 24px' } }, '无法连接回声档案。请使用本机引擎，并检查插件是否已启用。')
          : h('iframe', {
            ref: frame, title: label, src: origin + '/?host=dshgo', allow: 'autoplay',
            style: { display: 'block', width: '100%', height: '100%', border: 0, visibility: loaded ? 'visible' : 'hidden' },
          }),
        state === 'loading' ? h('p', { role: 'status', style: { position: 'absolute', left: 18, bottom: 8 } }, '正在打开回声档案…') : null,
        h('button', {
          type: 'button', onClick: () => setOpen(false), 'aria-label': '退出回声档案',
          style: {
            ...button, position: 'absolute', right: 'max(8px, env(safe-area-inset-right))',
            top: 'max(6px, env(safe-area-inset-top))', minWidth: 44, padding: 0, borderColor: 'transparent',
          },
        }, '×'))
    }

    return {
      name,
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register(
          { name: 'main', key: name, id: name, label: () => label }, () => h(Archive)))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
          { name: 'sidebar.panellist', id: name, label }, () => null))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register(
          { name: 'shell.overlay', id: name + ':startup', order: 910, label: () => '回声档案启动中枢' },
          () => h(Archive, { overlay: true })))
      },
    }
  },
})
