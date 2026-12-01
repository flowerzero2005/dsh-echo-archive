import { paintSky, pauseSkyFilm, prepareSky } from './astro-scene.js'

export const workbenches = {
  listener: { name: '观测员', title: '深空观测站', detail: '最后一条会话回声已归档', code: 'OBS', credit: 'ESO/VISTA/J. Emerson · Cambridge Astronomical Survey Unit · ESO' },
  navigator: { name: '领航员', title: '航线指挥台', detail: '航线复核完成，原会话已接续', code: 'NAV', credit: 'NASA Goddard Space Flight Center/Jeremy Schnittman · ESO' },
  weaver: { name: '构筑员', title: '中继建造台', detail: '三处中继已接入，工具工作台就绪', code: 'BLD', credit: 'ESO/T. Preibisch' },
}

export const ENTRY_MS = 6200
export const ENTRY_UNCOVER_MS = 5350
const ENTRY_SCENE_MS = 3850
const ENTRY_REDUCED_MS = 3200
const clamp = value => Math.max(0, Math.min(1, value))

export function recordNumber(role, stamp = new Date()) {
  const pad = value => String(value).padStart(2, '0')
  const date = String(stamp.getFullYear()).slice(-2) + pad(stamp.getMonth() + 1) + pad(stamp.getDate())
  return `DSH-${date}-${workbenches[role].code}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}`
}

export function prepareRoleScenes(base = new URL('/assets/workbench/', location.href).href) {
  prepareSky(base)
}

export function createRoleScene(canvas, role) {
  const ctx = canvas.getContext('2d', { alpha: false })
  let width = 0, height = 0
  return function draw(seconds, progress = 1, light = false, motion = true) {
    const visibleWidth = canvas.clientWidth, visibleHeight = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio || 1, 1.35, 1920 / Math.max(1, visibleWidth), 1440 / Math.max(1, visibleHeight))
    const nextWidth = Math.max(1, Math.round(visibleWidth * ratio))
    const nextHeight = Math.max(1, Math.round(visibleHeight * ratio))
    if (width !== nextWidth || height !== nextHeight) {
      width = canvas.width = nextWidth
      height = canvas.height = nextHeight
    }
    paintSky(ctx, role, width, height, seconds, progress, light, motion)
  }
}

let activeNavigation = 0

export function animateRoleScene(canvas, role, { entry, light, quiet, finish, coveredUntil = 0, origin = performance.now() } = {}) {
  const render = createRoleScene(canvas, role)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const duration = motion.matches ? ENTRY_REDUCED_MS : ENTRY_MS
  if (role === 'navigator') activeNavigation++
  let frame = 0
  let last = -Infinity
  let stopped = false
  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    if (role === 'navigator' && --activeNavigation === 0) pauseSkyFilm()
  }
  function draw(now) {
    const progress = entry && !motion.matches ? clamp((now - origin) / ENTRY_SCENE_MS) : 1
    const silent = quiet?.() || motion.matches
    if ((motion.matches || now >= coveredUntil) && now - last >= (silent && !entry ? 240 : 15)) {
      render(silent ? 0 : Math.max(0, (now - origin) / 1000), progress, light?.(), !silent)
      last = now
    }
    if (entry && now - origin >= duration) {
      stop()
      finish?.()
    }
    else frame = requestAnimationFrame(draw)
  }
  draw(performance.now())
  return stop
}

export function playWorkbenchEntry(role, onEnd, { parent = document.body, origin = performance.now(), onDark } = {}) {
  const info = workbenches[role]
  const layer = document.createElement('div')
  layer.className = 'echo-workbench-entry'
  layer.dataset.role = role
  layer.setAttribute('aria-hidden', 'true')
  layer.style.setProperty('--echo-entry-uncover', `${ENTRY_UNCOVER_MS}ms`)
  layer.style.setProperty('--echo-entry-fade', `${ENTRY_MS - ENTRY_UNCOVER_MS}ms`)
  layer.style.setProperty('--echo-entry-reduced-uncover', `${ENTRY_REDUCED_MS - 180}ms`)
  const canvas = document.createElement('canvas')
  const copy = document.createElement('div')
  const roleLine = document.createElement('span')
  const title = document.createElement('strong')
  const detail = document.createElement('p')
  const code = document.createElement('small')
  const credit = document.createElement('span')
  credit.className = 'echo-sky-credit'
  credit.textContent = info.credit
  roleLine.textContent = info.name
  title.textContent = info.title
  detail.textContent = info.detail
  code.textContent = recordNumber(role)
  copy.append(roleLine, title, detail, code)
  layer.append(canvas, copy, credit)
  parent.append(layer)
  const darkTimer = onDark ? setTimeout(onDark, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400) : null
  const stop = animateRoleScene(canvas, role, {
    entry: true, origin,
    finish() {
      layer.remove()
      onEnd?.()
    },
  })
  return () => { clearTimeout(darkTimer); stop(); layer.remove() }
}
