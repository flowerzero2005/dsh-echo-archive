const TAU = Math.PI * 2
const profiles = {
  listener: { ink: [169, 199, 255], flatness: .61, turn: -.28, facets: 0, pinch: 1 },
  navigator: { ink: [251, 156, 111], flatness: .30, turn: -.36, facets: 0, pinch: 0 },
  weaver: { ink: [221, 202, 161], flatness: .70, turn: -.11, facets: 1, pinch: 0 },
  default: { ink: [193, 214, 233], flatness: .63, turn: 0, facets: 0, pinch: 0 },
}
const grains = Array.from({ length: 132 }, (_, i) => ({
  angle: i * 2.399963, depth: (i * .381966) % 1, phase: (i * .73131) % 1,
}))
const clamp = value => Math.min(1, Math.max(0, value))
const ease = (start, end, value) => {
  const t = clamp((value - start) / (end - start))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t
const tint = (ink, opacity) => `rgba(${ink.join(',')},${clamp(opacity)})`

function drawRelay(ctx, width, height, source, target, progress) {
  ctx.clearRect(0, 0, width, height)
  const transmission = ease(.28, .67, progress)
  const gather = ease(.04, .36, progress)
  const wave = ease(.40, .86, progress)
  const envelope = ease(0, .18, progress) * (1 - ease(.75, 1, progress))
  const aperture = ease(.32, .44, progress) * (1 - ease(.45, .66, progress))
  const radius = Math.min(width, height) * (.25 - .135 * gather + .45 * wave)
  const x = width * (.83 - .23 * gather + .22 * wave)
  const y = height * (.37 + .12 * gather - .09 * wave)
  const turn = mix(source.turn, target.turn, transmission)
  const flatness = mix(source.flatness, target.flatness, transmission)
  const facets = mix(source.facets, target.facets, transmission)
  const pinch = mix(source.pinch, target.pinch, transmission)

  const bloom = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.55)
  bloom.addColorStop(0, tint(target.ink, envelope * .14 + aperture * .22))
  bloom.addColorStop(.47, tint(source.ink, envelope * .07))
  bloom.addColorStop(1, tint(target.ink, 0))
  ctx.fillStyle = bloom
  ctx.fillRect(x - radius * 1.55, y - radius * 1.55, radius * 3.1, radius * 3.1)

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  const spectrum = ctx.createLinearGradient(-radius, -radius * .44, radius, radius * .52)
  spectrum.addColorStop(0, tint(source.ink, .14))
  spectrum.addColorStop(.29, tint(source.ink, .88))
  spectrum.addColorStop(.57, tint([248, 245, 233], .72))
  spectrum.addColorStop(.79, tint(target.ink, .85))
  spectrum.addColorStop(1, tint(target.ink, .13))
  let crestX = 0, crestY = 0
  const orbitInk = target.ink.map((channel, i) => Math.round(mix(source.ink[i], channel, transmission)))
  for (let ridge = 0; ridge < 7; ridge++) {
    const swell = 1 + ridge * .048
    const length = TAU * (.36 + .37 * gather + .18 * wave)
    ctx.beginPath()
    for (let step = 0; step <= 68; step++) {
      const flow = .48 * progress + 2.2 * gather + 2.2 * wave
      const angle = step / 68 * length + flow + ridge * .19
      const hex = Math.cos(Math.PI / 6) / Math.cos((angle % (Math.PI / 3)) - Math.PI / 6)
      const line = radius * swell * mix(1, hex, facets) * (1 + Math.sin(angle * 3 + ridge) * ridge * .004)
      const vertical = Math.sin(angle)
      const px = Math.cos(angle) * line
      const py = Math.sign(vertical) * Math.abs(vertical) ** (1 + pinch * .64) * line * flatness
      ctx.lineTo(px, py)
      if (ridge === 0 && step === 68) { crestX = px; crestY = py }
    }
    ctx.strokeStyle = spectrum
    ctx.globalAlpha = envelope * (ridge === 0 ? .95 : .41 - ridge * .047)
    ctx.lineWidth = ridge === 0 ? 1.9 : 1.15
    ctx.stroke()
    if (ridge === 0) {
      ctx.globalAlpha = envelope * .11
      ctx.lineWidth = 12
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  const crestRadius = 17 + radius * .085
  const crest = ctx.createRadialGradient(crestX, crestY, 0, crestX, crestY, crestRadius)
  crest.addColorStop(0, tint([250, 244, 228], envelope * .70))
  crest.addColorStop(.14, tint(target.ink, envelope * .29))
  crest.addColorStop(.47, tint(source.ink, envelope * .09))
  crest.addColorStop(1, tint(source.ink, 0))
  ctx.fillStyle = crest
  ctx.fillRect(crestX - crestRadius, crestY - crestRadius, crestRadius * 2, crestRadius * 2)
  if (aperture > .002) {
    const core = ctx.createLinearGradient(-radius * 1.8, 0, radius * 1.8, 0)
    core.addColorStop(0, tint(source.ink, 0))
    core.addColorStop(.34, tint(source.ink, aperture * .60))
    core.addColorStop(.5, tint([247, 246, 233], aperture * .97))
    core.addColorStop(.68, tint(target.ink, aperture * .55))
    core.addColorStop(1, tint(target.ink, 0))
    ctx.fillStyle = core
    ctx.fillRect(-radius * 1.8, -.6, radius * 3.6, 1.2)
    ctx.strokeStyle = tint(orbitInk, aperture * .37)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(0, 0, radius * .33, radius * .30, 0, 0, TAU)
    ctx.stroke()
  }
  for (const { angle, depth, phase } of grains) {
    const expand = radius * (.68 + depth * .55 + wave * depth * .67)
    const spin = angle + gather * (2.8 + depth * 1.7) + wave * (1.28 + depth * 3.6)
    const dot = (.56 + depth ** 2 * 1.8) * (1 + transmission * .22)
    const ink = phase < transmission ? target.ink : source.ink
    const px = Math.cos(spin) * expand, py = Math.sin(spin) * expand * (flatness + depth * .15)
    ctx.fillStyle = tint(ink, envelope * (.20 + depth * .68))
    ctx.fillRect(px, py, dot * (1 + depth), dot)
    if (depth > .72 && wave > .02) {
      const lead = wave * (5 + depth * 22)
      ctx.strokeStyle = tint(ink, envelope * depth * .35)
      ctx.lineWidth = .8
      ctx.beginPath()
      ctx.moveTo(px - Math.cos(spin) * lead, py - Math.sin(spin) * lead)
      ctx.lineTo(px, py)
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function playWorkbenchSwitch({ frame, previous, from, to, commit, finish }) {
  const duration = 2460
  const transfer = 835
  const ratio = Math.min(devicePixelRatio || 1, 1.25)
  const fx = document.createElement('canvas')
  fx.className = 'echo-switch-relay'
  fx.width = Math.max(1, Math.round(frame.clientWidth * ratio))
  fx.height = Math.max(1, Math.round(frame.clientHeight * ratio))
  fx.setAttribute('aria-hidden', 'true')
  frame.append(fx)
  const ctx = fx.getContext('2d')
  ctx.scale(ratio, ratio)
  const source = profiles[from ?? 'default']
  const target = profiles[to ?? 'default']
  let plate
  if (previous?.width && previous.height) {
    plate = document.createElement('canvas')
    plate.className = 'echo-switch-previous'
    plate.width = previous.width
    plate.height = previous.height
    plate.setAttribute('aria-hidden', 'true')
    plate.getContext('2d').drawImage(previous, 0, 0)
    frame.append(plate)
  }
  let committed = false
  let animation = 0
  const start = performance.now()
  function stop() {
    cancelAnimationFrame(animation)
    plate?.remove()
    fx.remove()
  }
  function render(now) {
    const elapsed = now - start
    if (!committed && elapsed >= transfer) {
      committed = true
      commit()
      plate?.animate([
        { opacity: 1, transform: 'scale(1.018)' },
        { opacity: .55, transform: 'scale(1.044)', offset: .46 },
        { opacity: 0, transform: 'scale(1.076)' },
      ], { duration: 1040, easing: 'cubic-bezier(.38,.06,.24,1)', fill: 'forwards' })
    }
    drawRelay(ctx, fx.width / ratio, fx.height / ratio, source, target, clamp(elapsed / duration))
    if (elapsed >= duration) {
      stop()
      finish()
    } else animation = requestAnimationFrame(render)
  }
  animation = requestAnimationFrame(render)
  return stop
}
