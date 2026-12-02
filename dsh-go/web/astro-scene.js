const TAU = Math.PI * 2
const limit = x => Math.max(0, Math.min(1, x))
const ease = (a, b, x) => {
  const p = limit((x - a) / (b - a))
  return p * p * (3 - 2 * p)
}
const tone = (rgb, opacity) => `rgba(${rgb.join(',')},${limit(opacity)})`
const materials = {
  helix: 'helix.webp',
  galaxy: 'm83.webp',
  carina: 'carina.webp',
  hole: 'black-hole.jpg',
}
const skyTints = {
  listener: { ground: [3, 7, 18], shade: [3, 8, 22], cool: [47, 83, 166], warm: [175, 122, 150] },
  navigator: { ground: [13, 9, 18], shade: [14, 9, 19], cool: [121, 75, 128], warm: [216, 126, 80] },
  weaver: { ground: [7, 15, 15], shade: [7, 16, 16], cool: [66, 122, 110], warm: [209, 157, 87] },
}
let sources

function randomFrom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function prepareSky(base) {
  if (sources?.base === base) return
  sources = { base, plates: {} }
  const { plates } = sources
  for (const [name, file] of Object.entries(materials)) {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = new URL(file, base).href
    image.decode().then(() => {
      plates[name] = image
    }, () => {})
  }
  const film = document.createElement('video')
  film.crossOrigin = 'anonymous'
  film.preload = 'none'
  film.muted = true
  film.playsInline = true
  film.loop = true
  film.src = new URL('black-hole.mp4', base).href
  sources.film = film
}

function glow(ctx, x, y, radius, rgb, alpha) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, tone(rgb, alpha))
  gradient.addColorStop(.23, tone(rgb, alpha * .43))
  gradient.addColorStop(1, tone(rgb, 0))
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function stamp(ctx, image, x, y, width, angle, opacity) {
  if (!image || opacity < .002) return
  const height = width * (image.naturalHeight || image.videoHeight || image.height) /
    (image.naturalWidth || image.videoWidth || image.width)
  if (!height) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.globalAlpha *= opacity
  ctx.drawImage(image, -width / 2, -height / 2, width, height)
  ctx.restore()
}

const farStars = (() => {
  const rnd = randomFrom(34212)
  return Array.from({ length: 260 }, (_, i) => [rnd(), rnd(), rnd() ** 2, rnd() * TAU, i % 7 === 0])
})()
const nearStars = (() => {
  const rnd = randomFrom(95132)
  return Array.from({ length: 135 }, () => [rnd(), rnd(), rnd(), rnd() * TAU])
})()

function starDepth(ctx, width, height, time, push, light) {
  for (const [x, y, size, phase, warm] of farStars) {
    const depth = .15 + size * .85
    const dx = (x - .56) * width * (1 + depth * push * .32) + width * .56
    const dy = ((y + (time * .0005 * depth)) % 1) * height + (y - .48) * height * push * depth * .20
    const alpha = (.15 + size * .59) * (.67 + .33 * Math.sin(phase + time * (1 + size * 2)) ** 2)
    ctx.fillStyle = tone(light ? [48, 67, 94] : warm ? [250, 211, 161] : [206, 225, 249], alpha * (light ? .52 : 1))
    const radius = (.39 + 1.35 * size) * (1 + push * depth * .27)
    ctx.fillRect(dx, dy, radius, radius)
  }
}

const streamParticles = (() => {
  const rnd = randomFrom(9042)
  return Array.from({ length: 110 }, () => [rnd(), rnd(), rnd(), rnd()])
})()

function lensScatter(ctx, x, y, scale, rgb, alpha) {
  if (alpha < .002) return
  glow(ctx, x, y, scale * .26, rgb, alpha)
  const line = ctx.createLinearGradient(x - scale * .7, y, x + scale * .7, y)
  line.addColorStop(0, tone(rgb, 0)); line.addColorStop(.46, tone(rgb, alpha * .32))
  line.addColorStop(.5, tone(rgb, alpha * .77)); line.addColorStop(.54, tone(rgb, alpha * .32))
  line.addColorStop(1, tone(rgb, 0))
  ctx.fillStyle = line
  const width = Math.max(.0015, scale * .004)
  ctx.fillRect(x - scale * .7, y - width, scale * 1.4, width * 2)
}

function foregroundSky(ctx, role, width, height, time, landing, light) {
  const { cool, warm } = skyTints[role]
  const unit = Math.min(width, height)
  const breath = .5 + Math.sin(time * .37) * .5
  if (!light) {
    glow(ctx, width * .105, height * .73, unit * .32, cool, (.026 + .019 * breath) * landing)
    glow(ctx, width * (.79 + Math.sin(time * .19) * .049), height * .30, unit * .70, cool, .043 + .046 * breath)
    glow(ctx, width * .94, height * .67, unit * .51, warm, .026 + .039 * (1 - breath))
  }
  for (const [index, [u, v, depth, phase]] of nearStars.entries()) {
    const onLeft = index < 84
    const speed = .00064 + depth * .00136
    const x = onLeft ? (.012 + u * .183) * width : (.51 + u * .51) * width
    const y = ((v + time * speed) % 1) * height
    const twinkle = .56 + .44 * Math.sin(phase + time * (1 + depth * .52)) ** 5
    const alpha = (.20 + depth * .37) * twinkle * (onLeft ? (.40 + .50 * Math.min(1, y / height * 1.4)) * landing : .73)
    const star = light ? [53, 73, 105] : index % 6 ? [190, 215, 238] : warm
    const size = (.56 + depth ** 3 * 1.19) * Math.max(.85, unit / 900)
    ctx.fillStyle = tone(star, alpha * (light ? .65 : 1))
    ctx.fillRect(x + Math.sin(phase + time * .42) * (1.4 + depth * 3.8), y, size, size)
  }
  const cycle = (time + 3.5) % 15
  const crossing = ease(6.1, 7.3, cycle)
  const brightness = ease(6.1, 6.38, cycle) * (1 - ease(6.72, 7.3, cycle))
  if (brightness > .002) {
    const x = width * (.88 - crossing * .31)
    const y = height * (.73 + crossing * .095)
    const length = unit * .115
    const trail = ctx.createLinearGradient(x, y, x + length, y - length * .22)
    trail.addColorStop(0, tone(light ? [61, 82, 104] : [202, 225, 247], brightness * .69))
    trail.addColorStop(1, tone(cool, 0))
    ctx.strokeStyle = trail
    ctx.lineWidth = Math.max(.60, unit * .0009)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + length, y - length * .22); ctx.stroke()
  }
}

function irisScene(ctx, plates, time, progress, landing, light) {
  const opening = ease(.04, .54, progress)
  const aperture = .01 + opening * (.62 + .012 * Math.sin(time * 1.05))
  const tint = light ? [53, 101, 164] : [120, 170, 226]
  const eye = new Path2D()
  eye.moveTo(-1.38, -.04)
  eye.bezierCurveTo(-.55, -aperture * 1.56, .49, -aperture * 1.52, 1.38, .035)
  eye.bezierCurveTo(.56, aperture * 1.38, -.52, aperture * 1.49, -1.38, -.04)
  eye.closePath()
  ctx.save()
  ctx.rotate(-.12 + .17 * landing)
  glow(ctx, 0, -.04, 1.52, tint, .21 * opening)
  ctx.save()
  ctx.clip(eye)
  ctx.fillStyle = light ? '#15233399' : '#061126b0'
  ctx.fillRect(-1.5, -1, 3, 2)
  ctx.globalCompositeOperation = 'screen'
  stamp(ctx, plates.helix, .035, -.06, 2.25, -.37 + time * .019, .96)
  stamp(ctx, plates.galaxy, -.065, -.03, 1.77, -.31 - time * .045, .94)
  const lightAngle = time * .24
  glow(ctx, Math.cos(lightAngle) * .64, Math.sin(lightAngle) * .36, .68, [86, 145, 230], .11 * opening)
  glow(ctx, -Math.cos(lightAngle) * .62, -Math.sin(lightAngle) * .30, .50, [236, 121, 101], .070 * opening)
  for (const [index, [seed, band, life, color]] of streamParticles.entries()) {
    const radius = .23 + band * .95
    const angle = seed * TAU + Math.log(radius) * 2.26 + time * (.048 + .04 * (1 - band))
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius * .7
    ctx.fillStyle = tone(index % 5 ? tint : [255, 188, 137], (.22 + color * .46) * (.44 + .56 * Math.sin(time * 2 + life * 6) ** 2))
    const size = .0014 + life ** 2 * .0042
    ctx.fillRect(x, y, size, size)
  }
  ctx.globalCompositeOperation = 'source-over'
  const pupil = ctx.createRadialGradient(-.016, -.015, .08, 0, 0, .34)
  pupil.addColorStop(0, '#020409')
  pupil.addColorStop(.42, '#03060deb')
  pupil.addColorStop(.59, '#0610239e')
  pupil.addColorStop(1, '#060c1500')
  ctx.fillStyle = pupil
  ctx.fillRect(-.35, -.35, .70, .7)
  lensScatter(ctx, -.062, -.046, .36, [190, 228, 255], opening * (.63 - landing * .28))
  ctx.restore()
  const lid = ctx.createLinearGradient(-1.37, -.08, 1.37, .09)
  lid.addColorStop(0, tone(tint, 0))
  lid.addColorStop(.24, tone(tint, .28 + opening * .11))
  lid.addColorStop(.59, tone(tint, .07 + opening * .14))
  lid.addColorStop(.88, tone(tint, .32))
  lid.addColorStop(1, tone(tint, 0))
  ctx.lineWidth = .003 + .003 * (1 - opening)
  ctx.strokeStyle = lid
  ctx.stroke(eye)
  ctx.save()
  ctx.scale(1.026, 1.032)
  ctx.globalAlpha *= .27 * opening
  ctx.lineWidth = .017
  ctx.stroke(eye)
  ctx.restore()
  const blink = (time + 11) % 17
  const nova = ease(3.6, 4.17, blink) * (1 - ease(4.20, 6.25, blink))
  lensScatter(ctx, .71, -.36, .61, [160, 211, 255], .80 * nova * opening)
  if (nova > .002) {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = tone(tint, nova * .29 / (1 + i))
      ctx.lineWidth = .002 + i * .0005
      ctx.beginPath()
      ctx.ellipse(.71, -.36, .032 + Math.max(0, blink - 4) * (.125 + i * .064),
        .027 + Math.max(0, blink - 4) * (.084 + i * .047), -.28, .14 + i * .3, 5.4 + i * .48)
      ctx.stroke()
    }
  }
  const ember = (time + 1.8) % 13
  lensScatter(ctx, -.83, .25, .48, [252, 157, 113],
    opening * (.14 * ease(9, 12, ember) + .74 * ease(1.6, 1.94, ember) * (1 - ease(1.95, 3.1, ember))))
  ctx.restore()
}

function blackHoleScene(ctx, plates, film, time, progress, landing, light) {
  const ink = light ? [160, 92, 77] : [226, 162, 124]
  const pass = ease(.16, .59, progress)
  const zoom = ease(.28, .56, progress) * (1 - ease(.61, .94, progress))
  ctx.save()
  ctx.rotate(-.21 + .14 * landing)
  ctx.scale(1 + zoom * .56, 1 + zoom * .56)
  glow(ctx, .26, -.08, 1.28, ink, .16)
  glow(ctx, .0, .02, .397, [0, 0, 0], .91)
  if (plates.hole && film?.readyState >= 2) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    stamp(ctx, film, .0, .02, 2.90, .02, .92)
    ctx.restore()
  } else {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    stamp(ctx, plates.hole, .0, .02, 2.90, .02, .98)
    ctx.restore()
  }
  // Warm filaments advance at different rates over the moving accretion disc.
  ctx.globalCompositeOperation = 'screen'
  for (let i = 0; i < 8; i++) {
    const phase = time * (.37 + i * .037) + i * 2.41
    const orbit = .51 + i * .057
    ctx.lineWidth = .0017 + (i % 3) * .0012
    ctx.strokeStyle = tone(i % 4 ? [252, 117, 58] : [255, 210, 153],
      (.086 + .18 * Math.sin(phase * .6 + i) ** 2) * pass)
    ctx.beginPath()
    ctx.ellipse(.02, .035, orbit, orbit * (.208 + i * .006), -.10, phase, phase + .38 + i * .062)
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  for (let index = 0; index < 5; index++) {
    ctx.lineWidth = .0022 + index * .0003
    ctx.strokeStyle = tone(ink, (.11 - index * .014) * pass * (.8 - landing * .29))
    ctx.beginPath()
    ctx.ellipse(.26, .03, .92 + index * .12, .37 + index * .076, -.09, -.91 + index * .10, 2.4)
    ctx.stroke()
  }
  const path = (time * .19 + .11) % 1
  const beam = landing > .94 ? path : pass
  for (let i = 0; i < 33; i++) {
    const p = beam - i * .005
    if (p < 0 || p > .998) continue
    const angle = -1.72 + p * 3.86
    const x = .18 + Math.cos(angle) * 1.13
    const y = .15 + Math.sin(angle) * .40 - x * .10
    const decay = (1 - i / 34) ** 2
    if (!i) lensScatter(ctx, x, y, .4, ink, .81 * (1 - ease(.94, 1, p)))
    ctx.fillStyle = tone(ink, decay * .74 * (1 - ease(.96, 1, p)))
    const radius = .0025 + decay * .0082
    ctx.fillRect(x - radius / 2, y - radius / 2, radius, radius)
  }
  const mx = -.73 - time * .002, my = -.61
  const lightSide = ctx.createRadialGradient(mx - .067, my - .056, .004, mx, my, .108)
  lightSide.addColorStop(0, '#d8e9f1'); lightSide.addColorStop(.53, '#63849a'); lightSide.addColorStop(1, '#050a12')
  ctx.fillStyle = lightSide
  ctx.save()
  ctx.beginPath(); ctx.arc(mx, my, .105, 0, TAU); ctx.clip()
  ctx.fillRect(mx - .11, my - .11, .22, .22)
  ctx.fillStyle = '#070e1b'
  ctx.beginPath(); ctx.ellipse(mx + .031, my + .008, .103, .111, -.33, 0, TAU); ctx.fill()
  ctx.restore()
  ctx.restore()
}

const panels = [[-.71,-.34,.27],[-.32,-.43,.32],[.14,-.39,.25],[.62,-.23,.47],
  [-.64,-.02,.37],[-.30,.02,.53],[.06,.03,1],[.43,.12,.62],[.81,.21,.39],
  [-.46,.29,.43],[-.02,.41,.55],[.33,.50,.59],[.79,.63,1.14]]
const rails = [[0,1],[1,2],[2,3],[0,4],[4,5],[5,6],[6,7],[7,8],[3,7],[1,5],[2,6],[4,9],[9,10],[10,11],[11,12],[6,10],[7,11],[8,12]]

function segment(ctx, a, b, size, paint) {
  ctx.strokeStyle = paint
  ctx.lineWidth = size
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
}

function moduleBody(ctx, node, power, rim, index) {
  ctx.save()
  ctx.translate(node.x, node.y)
  ctx.rotate(-.15 + index % 4 * .048)
  ctx.scale(node.scale, node.scale)
  const signal = tone(rim, .22 + power * .72)
  const material = ctx.createLinearGradient(-.23, -.13, .16, .15)
  material.addColorStop(0, '#7f827d')
  material.addColorStop(.22, '#454c56')
  material.addColorStop(.49, '#252c34')
  material.addColorStop(.55, '#373c43')
  material.addColorStop(1, '#121518')
  if (index === 6 || index === 12) {
    const rack = ctx.createLinearGradient(-.16, -.10, .17, .17)
    rack.addColorStop(0, '#617678'); rack.addColorStop(.47, '#2b3d49'); rack.addColorStop(1, '#111e28')
    ctx.fillStyle = rack
    ctx.strokeStyle = '#708080'
    ctx.lineWidth = .003
    for (const direction of [-1, 1]) {
      ctx.save()
      ctx.scale(direction, 1)
      ctx.transform(1, .27, -.47, .69, .10, .038)
      ctx.fillRect(.043, -.062, .224, .124)
      ctx.strokeRect(.043, -.062, .224, .124)
      for (let i = 0; i < 7; i++) ctx.strokeRect(.049 + i * .031, -.054, .024, .103)
      ctx.fillStyle = signal
      ctx.fillRect(.251, .045, .014, .008)
      ctx.fillStyle = rack
      ctx.restore()
    }
  }
  const levels = [
    ['#0a0c12', .073, .202], ['#252630', .045, .198], [material, .010, .183], ['#22252e', -.023, .142],
  ]
  for (const [surface, depth, w] of levels) {
    ctx.fillStyle = surface
    ctx.strokeStyle = tone(rim, .14 + power * .21)
    ctx.lineWidth = .005
    ctx.beginPath()
    ctx.moveTo(-w, depth + .012); ctx.lineTo(-w * .57, depth - .061); ctx.lineTo(w * .42, depth - .056)
    ctx.lineTo(w, depth - .009); ctx.lineTo(w * .56, depth + .048); ctx.lineTo(-w * .44, depth + .057); ctx.closePath()
    ctx.fill(); ctx.stroke()
  }
  ctx.fillStyle = '#111820'
  ctx.fillRect(-.105, -.025, .198, .033)
  ctx.fillStyle = signal
  for (let i = 0; i < 7; i++) ctx.fillRect(-.090 + i * .028, .107, .014, .004)
  for (let i = 0; i < 5; i++) ctx.fillRect(-.087 + i * .036, -.014, .022, .004)
  glow(ctx, .037, -.019, .095, rim, power * .48)
  if (index === 6 || index === 12) {
    ctx.save()
    ctx.translate(0, -.091)
    // Raised gimbal, segmented radiator and braces catch the same backlight.
    const skin = ctx.createLinearGradient(-.15, -.11, .12, .10)
    skin.addColorStop(0, '#b4a091'); skin.addColorStop(.44, '#576474'); skin.addColorStop(1, '#1b232d')
    ctx.strokeStyle = '#79808d'
    ctx.lineWidth = .014
    ctx.beginPath(); ctx.moveTo(-.074, .067); ctx.lineTo(-.035, -.056); ctx.lineTo(.071, .063); ctx.stroke()
    ctx.rotate(index === 6 ? -.42 : .14)
    ctx.fillStyle = skin
    ctx.beginPath(); ctx.ellipse(0, -.052, .127, .064, 0, 0, TAU); ctx.fill()
    ctx.strokeStyle = tone(rim, .40)
    ctx.lineWidth = .006
    ctx.stroke()
    ctx.strokeStyle = '#22282e'
    ctx.lineWidth = .003
    ctx.beginPath()
    for (let i = 1; i <= 7; i++) {
      const offset = (i - 4) * .027
      ctx.moveTo(offset, -.106); ctx.quadraticCurveTo(offset * .61, -.049, offset, -.003)
    }
    ctx.stroke()
    ctx.strokeStyle = '#aba497'
    ctx.lineWidth = .0045
    ctx.beginPath(); ctx.moveTo(-.026, -.013); ctx.lineTo(.019, -.11); ctx.lineTo(.083, -.043); ctx.stroke()
    ctx.fillStyle = signal
    ctx.fillRect(.012, -.116, .014, .011)
    glow(ctx, .01, -.052, .060, rim, power * .67)
    ctx.restore()
  }
  ctx.restore()
}

function yardScene(ctx, plates, time, progress, landing, light) {
  const rim = light ? [162, 123, 72] : [220, 175, 107]
  const backlight = [.74, -.80]
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  stamp(ctx, plates.carina, .24, -.06, 3.71, -.06 + .025 * Math.sin(time * .12), .96)
  lensScatter(ctx, backlight[0], backlight[1], 1.5, rim, .64 + .12 * Math.sin(time * .83))
  ctx.restore()
  const grid = panels.map(([x, y, scale], i) => {
    const set = ease(.06 + i * .025, .44 + i * .022, progress)
    const drift = Math.sin(time * .24 + y) * scale * .044
    return { x: x * (1 + (1 - set) * .55) + drift, y: y + (1 - set) * (i % 3 - 1.6) * .47 + drift * .28, scale, set }
  })
  const flow = ease(.39, .82, progress)
  const outage = (time + 2) % 18
  for (const [i, [from, to]] of rails.entries()) {
    const a = grid[from], b = grid[to]
    const joining = Math.min(a.set, b.set)
    const offset = .025 + .02 * (a.scale + b.scale)
    const dim = (from === 5 || to === 5) ? 1 - .91 * ease(5.5, 6, outage) * (1 - ease(7.7, 8.3, outage)) : 1
    ctx.save()
    ctx.globalAlpha *= joining
    const underside = { x: a.x, y: a.y + offset * .48 }
    const undersideEnd = { x: b.x, y: b.y + offset * .48 }
    segment(ctx, underside, undersideEnd, .017, '#0c0e11')
    segment(ctx, a, b, .021 * Math.min(a.scale, b.scale), '#20242b')
    for (let joint = 1; joint <= 5; joint++) {
      const p = joint / 6
      const x = a.x + (b.x - a.x) * p, y = a.y + (b.y - a.y) * p
      segment(ctx, { x, y }, { x: x + (b.x - a.x) * .068, y: y + (b.y - a.y) * .068 + offset * .48 }, .0035, '#69717a')
    }
    segment(ctx, a, b, .006, tone(rim, (.19 + .43 * flow) * dim))
    const travel = progress >= 1 ? (time * .51 + i * .143) % 1 : limit(flow * 1.8 - .041 * i)
    if (dim > .35 && travel > .02 && travel < .98) {
      const x = a.x + (b.x - a.x) * travel, y = a.y + (b.y - a.y) * travel
      glow(ctx, x, y, .036, rim, .7)
    }
    ctx.restore()
  }
  for (const [i, node] of grid.entries()) {
    const pulse = .40 + .55 * (.5 + .5 * Math.sin(time * 1.6 - i * .72)) ** 5
    const power = flow * pulse * (i === 5 ? 1 - ease(5.5, 6, outage) * (1 - ease(7.7, 8.3, outage)) : 1)
    ctx.save()
    ctx.globalAlpha *= ease(.02, .34, node.set) * (.56 + .41 * node.scale / 1.14)
    moduleBody(ctx, node, power, rim, i)
    ctx.restore()
    if (progress < .87 && node.set > .85 && node.set < .997)
      lensScatter(ctx, node.x, node.y, .33, rim, (1 - node.set) * 3)
  }
  const dust = tone(rim, .38 - landing * .12)
  ctx.fillStyle = dust
  for (const [seed, lane, size, speed] of streamParticles.slice(0, 56)) {
    const x = ((seed + time * (.005 + speed * .025)) % 1 - .5) * 2.72
    const y = (lane - .5) * 1.8 + .09 * Math.sin(x * 3 + time * speed)
    ctx.fillRect(x, y, .001 + size * .004, .001 + size * .003)
  }
  const service = (time * .068 + .06) % 1
  const flyby = ease(.03, .16, service) * (1 - ease(.77, .97, service)) * flow
  if (flyby > .002) {
    const x = -.85 + service * 2.0, y = .54 - service * .85 + Math.sin(service * Math.PI) * .11
    glow(ctx, x + .022, y - .006, .057, [124, 204, 231], flyby * .58)
    glow(ctx, x - .018, y + .001, .039, rim, flyby * .61)
    ctx.fillStyle = tone([213, 226, 228], flyby * .91)
    ctx.fillRect(x - .008, y - .003, .019, .006)
  }
}

export function paintSky(ctx, role, width, height, time, progress, light, motion = true) {
  const plates = sources?.plates ?? {}
  const film = sources?.film
  if (role === 'navigator' && film) {
    if (motion && film.paused && !document.hidden) void film.play().catch(() => {})
    if (!motion && !film.paused) film.pause()
  }
  const land = ease(.56, .91, progress)
  const shotWeight = ease(.02, .18, progress)
  const unit = Math.min(width, height)
  const portrait = height > width * 1.14
  const target = role === 'listener' ? (portrait ? .70 : .86) : role === 'navigator' ? (portrait ? .66 : .89) : .80
  const x = width * (.53 + (target - .53) * land)
  const y = height * (.43 + (role === 'weaver' ? .22 : role === 'navigator' ? -.16 : -.025) * land)
  const push = ease(.21, .60, progress) * (1 - ease(.63, .94, progress))
  ctx.fillStyle = tone(skyTints[role].ground, 1)
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.globalAlpha = shotWeight
  const atmosphere = role === 'weaver' ? plates.carina : plates.galaxy
  ctx.globalCompositeOperation = 'screen'
  stamp(ctx, atmosphere, width * .71 + Math.sin(time * .07) * unit * .034, height * .42, Math.max(width, height * 1.56) * 1.27,
    role === 'weaver' ? -.16 : -.34, role === 'weaver' ? .37 : .18)
  ctx.globalCompositeOperation = 'source-over'
  starDepth(ctx, width, height, time, push, light)
  ctx.translate(x, y)
  const scale = unit * (.39 + land * .20 + push * .21)
  ctx.scale(scale, scale)
  if (role === 'listener') irisScene(ctx, plates, time, progress, land, light)
  else if (role === 'navigator') blackHoleScene(ctx, plates, motion ? film : null, time, progress, land, light)
  else yardScene(ctx, plates, time, progress, land, light)
  ctx.restore()
  const wash = ctx.createLinearGradient(0, 0, width, 0)
  const night = skyTints[role].shade
  wash.addColorStop(0, tone(night, .77 * land))
  wash.addColorStop(.49, tone(night, .57 * land))
  wash.addColorStop(.82, tone(night, .02))
  wash.addColorStop(1, tone(night, .12))
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)
  if (light) {
    const veil = ctx.createLinearGradient(0, 0, width, 0)
    veil.addColorStop(0, '#eef2f7e8')
    veil.addColorStop(.55, '#e4edf6c4')
    veil.addColorStop(.77, '#dce5f18f')
    veil.addColorStop(1, '#cee3f164')
    ctx.fillStyle = veil
    ctx.fillRect(0, 0, width, height)
  }
  foregroundSky(ctx, role, width, height, time, land, light)
  if (progress < 1) {
    ctx.fillStyle = tone([246, 247, 246], 1 - ease(0, .15, progress))
    ctx.fillRect(0, 0, width, height)
  }
}

export function pauseSkyFilm() {
  sources?.film?.pause()
}
