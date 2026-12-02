const FINAL_HOLD_MS = 2700
const SKIP_FORK_MS = 4070
const SVG_NS = 'http://www.w3.org/2000/svg'

export function initEchoRepair(root, loader) {
  const panel = root.querySelector('#echo-repair')
  const track = root.querySelector('#echo-repair-track')
  const hint = root.querySelector('#echo-repair-hint')
  const readout = root.querySelector('#echo-repair-progress')
  const skip = root.querySelector('#echo-repair-skip')
  const seeds = root.querySelector('.echo-repair__seeds')
  const interference = root.querySelector('.echo-repair__interference')
  const errors = root.querySelector('.echo-repair__errors')
  const locked = root.querySelector('.echo-repair__locked')
  const choices = [...root.querySelectorAll('.echo-repair__seeds [data-role]')]
  const continueButton = root.querySelector('#echo-identity-continue')
  if (!panel || !track || !hint || !readout) return

  let progress = 0
  let targetRaw = 0
  let dragging = false
  let completed = false
  let selectedRole = ''
  let frame = 0
  let lastFrameAt = 0
  let finalHoldMs = 0
  let pointerId = null
  let visualPressure = 0
  let lastCount = 0
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const errorLines = Array.from({ length: 12 }, (_, index) => {
    const pair = document.createElementNS(SVG_NS, 'g')
    const x = (index * 173 + 61) % 913
    const y = 34 + (index * 89 + 25) % 523
    const span = 71 + (index * 53 + 14) % 360
    const outline = `M${x} ${y} h${span*.41} l12 ${index%2 ? 4 : -4} h${span*.3} m17 0 h${span*.23}`
    for (const channel of ['red','blue']) {
      const path = document.createElementNS(SVG_NS,'path')
      path.setAttribute('d',outline)
      path.setAttribute('class',`echo-error--${channel}`)
      pair.append(path)
    }
    errors.append(pair)
    return pair
  })
  const traces = Array.from({ length: 22 }, (_, index) => {
    const path = document.createElementNS(SVG_NS, 'path')
    path.style.display = 'none'
    path.setAttribute('class', index % 5 === 0 ? 'trace-warm' : index % 3 === 0 ? 'trace-cool' : 'trace-neutral')
    path.setAttribute('stroke-dasharray', index % 3 === 0 ? '2 7' : index % 3 === 1 ? '8 6 2 6' : '5 8')
    interference.append(path)
    return path
  })

  function drawInterference(now, dt, active) {
    const target = active ? Math.max(0, (progress - .52) / .48) : 0
    visualPressure += (target - visualPressure) * (1 - Math.exp(-dt * (active ? 13 : 17)))
    if (visualPressure < .003) visualPressure = 0
    const count = visualPressure > .06 ? Math.min(traces.length, Math.ceil(visualPressure ** 1.45 * traces.length)) : 0
    const time = reducedMotion.matches ? 0 : now / 1000
    const lead = progress * 1000
    for (let index = 0; index < Math.max(count, lastCount); index++) {
      const path = traces[index]
      path.style.display = index < count ? '' : 'none'
      if (index >= count) continue
      const phase = time * (1.8 + index % 4 * .34) + index * 2.31
      const reach = (13 + index * 3.1) * (.25 + .75 * visualPressure)
      const side = index % 2 === 0 ? 1 : -1
      const y1 = side * reach * (.62 + .42 * Math.sin(phase))
      const y2 = -side * reach * (.42 + .68 * Math.sin(phase + 2.1))
      const seam = .35 + .12 * Math.sin(phase * .6)
      const begin = index % 4 === 0 ? lead : 0
      const span = 1000 - begin
      path.setAttribute('d', `M ${begin.toFixed(1)} 0 C ${(begin + span * .18).toFixed(1)} ${y1.toFixed(1)}, ${(begin + span * (seam - .13)).toFixed(1)} ${(y1 * 1.4).toFixed(1)}, ${(begin + span * seam).toFixed(1)} ${(y1 * .34).toFixed(1)} S ${(begin + span * .84).toFixed(1)} ${(y2 * 1.55).toFixed(1)}, 1000 0`)
      path.style.strokeDashoffset = String(-time * (17 + index % 6 * 5))
      path.style.opacity = String((.25 + .53 * visualPressure) * (.65 + .35 * Math.sin(phase) ** 2))
    }
    lastCount = count
    const errorStrength = Math.max(0,(visualPressure-.25)/.75)
    for (const [index,line] of errorLines.entries()) {
      const duty = reducedMotion.matches ? .58 : (Math.floor(time*(1.7+index%3*.22) + index*.61)%4 === 0 ? 1 : .12);
      const intensity = Math.max(0,errorStrength - index*.046);
      line.style.opacity = String(intensity * duty * .78);
      if (intensity) line.setAttribute('transform',`translate(${Math.round(Math.sin(time*4.7+index*1.3)*18*errorStrength)} 0)`);
    }
    panel.style.setProperty('--repair-distortion', visualPressure.toFixed(3))
    loader.updateRepairAudio?.(visualPressure, active)
  }

  function render(value) {
    progress = Math.max(0, Math.min(1, value))
    panel.style.setProperty('--repair-progress', String(progress))
    const percent = progress >= 1 ? 100 : Math.floor(progress * 100)
    if (track.getAttribute('aria-valuenow') !== String(percent)) track.setAttribute('aria-valuenow', String(percent))
    const copy = `${String(percent).padStart(2, '0')} / 100`
    if (readout.textContent !== copy) readout.textContent = copy
    const stress = progress >= .9 ? 'critical' : progress >= .6 ? 'high' : progress >= .35 ? 'rising' : 'low'
    if (panel.dataset.stress !== stress) {
      panel.dataset.stress = stress
      hint.textContent = {
        critical: '保持牵引，等两端相位重合。',
        high: '引力扰动加剧。继续拖向锚点。',
        rising: '已收到远端回波。',
        low: '拖住信号端，向右对准锚点。',
      }[stress]
    }
  }

  function resistedTarget(raw) {
    if (raw <= .6) return raw
    const stretch = (raw - .6) / .4
    return .6 + .318 * stretch ** 2.1
  }

  function branch(connected = true, skipToFork = false) {
    if (completed) return
    completed = true
    dragging = false
    stopHolding()
    track.tabIndex = -1
    skip.disabled = true
    visualPressure = 0
    drawInterference(0, 0, false)
    panel.dataset.stress = 'low'
    panel.hidden = false
    const reduced = reducedMotion.matches
    const seek = skipToFork && !reduced ? SKIP_FORK_MS : 0
    panel.style.setProperty('--echo-tree-seek', `${seek}ms`)
    if (skipToFork) {
      panel.dataset.state = 'bridging'
      panel.setAttribute('aria-label', '建立三条工作台路径')
    } else {
      render(1)
      panel.dataset.state = 'locked'
      if (connected) panel.dataset.impact = 'true'
      locked.textContent = connected ? '信号已接通' : '正在建立工作台路径'
      hint.textContent = '三条工作台路径即将展开。'
      if (connected) loader.playRepairLock?.()
    }
    window.setTimeout(() => {
      panel.dataset.state = 'branching'
      window.setTimeout(() => {
        panel.dataset.state = 'selecting'
        seeds.inert = false
        choices[0]?.focus({ preventScroll: true })
        hint.textContent = '路径已稳定。选择身份，确认后进入对应 DSH 工作台。'
      }, reduced ? 500 : 9600 - seek)
    }, reduced ? 30 : skipToFork ? 540 : connected ? 850 : 400)
  }

  function animatePull(now) {
    frame = 0
    if (completed) return
    // Low refresh rates can stretch the resistance, but a return from suspend
    // must never finish the hold in a single frame.
    const dt = lastFrameAt ? Math.min(.18, (now - lastFrameAt) / 1000) : 0
    lastFrameAt = now
    if (!dragging) {
      drawInterference(now, dt, false)
      if (visualPressure) frame = window.requestAnimationFrame(animatePull)
      return
    }

    if (targetRaw >= .995 && progress >= .9) {
      finalHoldMs += dt * 1000
      render(.9 + .1 * Math.min(1, finalHoldMs / FINAL_HOLD_MS))
      if (finalHoldMs >= FINAL_HOLD_MS) { branch(); return }
    }
    else {
      if (finalHoldMs > 0) render(Math.min(progress, .9))
      finalHoldMs = 0
      const target = resistedTarget(targetRaw)
      const rate = progress < .6 ? 1.55 : .22 - .102 * Math.min(1, (progress - .6) / .3)
      render(target < progress ? Math.max(target, progress - dt * .86) : Math.min(target, progress + rate * dt))
    }
    drawInterference(now, dt, true)
    frame = window.requestAnimationFrame(animatePull)
  }

  function ensureFrame() {
    if (!frame) {
      lastFrameAt = 0
      frame = window.requestAnimationFrame(animatePull)
    }
  }

  function updateFromPointer(event) {
    const rect = track.getBoundingClientRect()
    targetRaw = Math.max(0, Math.min(1, (event.clientX - rect.left - 18) / (rect.width - 38)))
    ensureFrame()
  }

  function stopHolding() {
    if (frame) window.cancelAnimationFrame(frame)
    frame = 0
    lastFrameAt = 0
    finalHoldMs = 0
    loader.updateRepairAudio?.(visualPressure, false)
    if (visualPressure > 0 && !completed) ensureFrame()
  }

  root.addEventListener('echo-archive:repair-ready', () => {
    if (!panel.hidden) return
    panel.hidden = false
    panel.dataset.state = 'ready'
    targetRaw = 0
    render(0)
    track.focus({ preventScroll: true })
  })

  root.addEventListener('echo-archive:skip-to-identity', () => branch(false, true))

  track.addEventListener('pointerdown', event => {
    if (completed || !event.isPrimary || event.button !== 0) return
    pointerId = event.pointerId
    dragging = true
    track.setPointerCapture(event.pointerId)
    updateFromPointer(event)
  })
  track.addEventListener('pointermove', event => {
    if (dragging && !completed && pointerId === event.pointerId) updateFromPointer(event)
  })
  function releasePointer(event) {
    if (event.pointerId !== pointerId) return
    pointerId = null
    dragging = false
    stopHolding()
    if (!completed) render(progress < .6 ? progress : .6 + (Math.min(.9, progress) - .6) * .84)
  }
  track.addEventListener('pointerup', releasePointer)
  track.addEventListener('pointercancel', releasePointer)
  track.addEventListener('lostpointercapture', releasePointer)
  track.addEventListener('keydown', event => {
    if (completed) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      targetRaw = Math.max(0, Math.min(1, targetRaw + (event.key === 'ArrowRight' ? .045 : -.045)))
      dragging = true
      ensureFrame()
    }
    else if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
      event.preventDefault()
      targetRaw = 1
      dragging = true
      ensureFrame()
    }
  })
  track.addEventListener('keyup', event => {
    if (event.key === 'Enter' || event.key === ' ') { dragging = false; stopHolding() }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { dragging = false; stopHolding() }
  })
  track.addEventListener('blur', () => { dragging = false; stopHolding() })
  skip?.addEventListener('click', () => branch(false))
  choices.forEach(choice => choice.addEventListener('click', () => {
    if (panel.dataset.state !== 'selecting') return
    selectedRole = choice.dataset.role
    choices.forEach(item => {
      item.dataset.selected = String(item === choice)
      item.setAttribute('aria-pressed', String(item === choice))
    })
    continueButton.disabled = false
    continueButton.textContent = `确认「${choice.dataset.label}」并进入工作台 →`
  }))
  continueButton?.addEventListener('click', () => {
    if (!selectedRole || panel.dataset.state !== 'selecting') return
    panel.dataset.state = 'departing'
    loader.completeRepair(selectedRole)
    window.setTimeout(() => { panel.hidden = true }, 1000)
  })
}
