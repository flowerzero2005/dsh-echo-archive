const TAU = Math.PI * 2
const colors = ['179,210,245', '239,225,201', '140,177,234']
const stars = Array.from({ length: 230 }, (_, i) => {
  const fraction = n => n - Math.floor(n)
  return { angle: fraction(i * .618034) * TAU, radius: fraction(i * .754878), depth: fraction(i * .416763), color: colors[i % 3] }
})
const lerp = (from, to, t) => from + (to - from) * t
const ease = (a, b, value) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function createLaunchRenderer(gate) {
  const background = gate?.querySelector('canvas')
  const flash = gate?.parentElement.querySelector('canvas.public-site-loader__start-flash')
  if (!background || !flash) return () => {}
  const back = background.getContext('2d')
  const front = flash.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const orbit = gate.querySelector('.echo-go-opening-orbit')
  let width = 0, height = 0, centerX = 0, centerY = 0
  function draw(now, opening = -1) {
    if (width !== gate.clientWidth || height !== gate.clientHeight) {
      width = background.width = flash.width = gate.clientWidth
      height = background.height = flash.height = gate.clientHeight
      const gateRect = gate.getBoundingClientRect()
      const orbitRect = orbit?.getBoundingClientRect()
      centerX = orbitRect ? orbitRect.left - gateRect.left + orbitRect.width * .5 : width * .5
      centerY = orbitRect ? orbitRect.top - gateRect.top + orbitRect.height * .5 : height * .5
    }
    if (reduced.matches && opening >= 0) return
    const t = reduced.matches ? 0 : now / 1000
    const switching = opening >= 0
    const spread = ease(.18, .85, opening)
    const ending = 1 - ease(.64, 1, opening)
    const ctx = switching ? front : back
    const span = Math.hypot(width, height) * .55
    ctx.clearRect(0, 0, width, height)
    for (const star of stars) {
      const angle = star.angle + t * (.015 + star.depth * .045) + ease(0, .52, opening) * .85
      const arm = Math.round((star.angle - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4
      const trajectory = lerp(angle, arm + (star.depth - .5) * .65, ease(.16, .52, opening) * .92)
      const base = span * (.07 + star.radius ** 1.15 * .96)
      const distance = base * (1 - .46 * ease(0, .26, opening) + spread * (1.35 + star.depth * 2.1))
      const dx = Math.cos(trajectory) * width / Math.max(width, height)
      const dy = Math.sin(trajectory) * height / Math.max(width, height)
      const x = centerX + dx * distance, y = centerY + dy * distance
      const scintillation = .62 + .38 * Math.sin(t * (1.55 + star.depth) + star.angle) ** 2
      const opacity = (.24 + star.depth * .66) * scintillation * (switching ? ending : Math.min(1, .35 + now / 1400))
      const size = .46 + star.depth ** 3 * 2
      if (switching && spread > .025) {
        const tail = spread * (13 + star.depth ** 2 * 87)
        ctx.beginPath()
        ctx.moveTo(x - dx * tail, y - dy * tail)
        ctx.lineTo(x, y)
        ctx.lineWidth = .46 + star.depth * .85
        ctx.strokeStyle = `rgba(${star.color},${opacity * .52})`
        ctx.stroke()
      }
      ctx.fillStyle = `rgba(${star.color},${opacity})`
      ctx.fillRect(x, y, size, size)
    }
    if (switching) {
      const light = ease(.06, .30, opening) * (1 - ease(.39, .82, opening))
      const radius = Math.min(width, height) * (.12 + .66 * spread)
      const glow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius)
      glow.addColorStop(0, `rgba(224,241,255,${light * .74})`)
      glow.addColorStop(.13, `rgba(146,191,248,${light * .31})`)
      glow.addColorStop(1, 'rgba(117,153,232,0)')
      ctx.fillStyle = glow
      ctx.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2)
      const ray = ease(.11, .44, opening)
      const rayAlpha = ease(.08, .29, opening) * (1 - ease(.43, .82, opening))
      for (const [column, row] of [[0, 0], [width, 0], [0, height], [width, height]]) {
        const endX = lerp(centerX, column, ray), endY = lerp(centerY, row, ray)
        const lightTrail = ctx.createLinearGradient(centerX, centerY, endX, endY)
        lightTrail.addColorStop(0, `rgba(223,243,255,${rayAlpha * .72})`)
        lightTrail.addColorStop(.66, `rgba(146,195,249,${rayAlpha * .51})`)
        lightTrail.addColorStop(1, 'rgba(126,160,236,0)')
        ctx.strokeStyle = lightTrail
        ctx.beginPath()
        ctx.moveTo(centerX, centerY)
        ctx.lineTo(endX, endY)
        ctx.lineWidth = 1.8
        ctx.stroke()
      }
    }
  }
  return draw
}
