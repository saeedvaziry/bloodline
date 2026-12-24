// The blood: it hangs from the panel, drops into a pool that makes waves, and carries what falls in.
const Blood = (() => {
  const canvas = document.getElementById("blood")
  const c = canvas.getContext("2d")
  const panel = document.getElementById("panel")
  const isStill = matchMedia("(prefers-reduced-motion: reduce)")
  const POOL = 96 // How deep the pool is on the first screen.
  const STEP = 8 // Pixels between two points of the surface.
  const GRAVITY = 1500

  let width = 0, height = 0, level = 0
  let waves = [], speeds = []
  let drops = [], stains = [], floats = []
  let colors = {}
  let isRunning = false, isSeen = true, last = 0
  let edge = null // The bottom of the panel, which moves softly when the list gets shorter.

  // Where it hangs: place along the panel, length at rest, size.
  const hanging = [[0.07, 26, 7], [0.16, 58, 10], [0.24, 14, 6], [0.37, 34, 8], [0.5, 84, 13], [0.61, 20, 7], [0.72, 46, 9], [0.83, 12, 6], [0.92, 38, 8]]
    .map(([at, rest, size]) => ({ at, rest, size, length: rest, speed: 0, load: 0 }))

  const random = (from, to) => from + Math.random() * (to - from)

  function recolor() {
    const style = getComputedStyle(document.documentElement)
    colors = { blood: style.getPropertyValue("--blood").trim(), light: style.getPropertyValue("--blood-light").trim() }
    wake()
  }

  function resize() {
    const scale = Math.min(devicePixelRatio || 1, 2)
    width = canvas.clientWidth
    height = canvas.clientHeight
    level = height - POOL
    canvas.width = width * scale
    canvas.height = height * scale
    c.setTransform(scale, 0, 0, scale, 0, 0)
    const count = Math.ceil(width / STEP) + 2
    waves = new Float32Array(count)
    speeds = new Float32Array(count)
    edge = null
    wake()
  }

  function bottom() {
    const hero = canvas.getBoundingClientRect(), box = panel.getBoundingClientRect()
    return { left: box.left - hero.left, right: box.right - hero.left, y: box.bottom - hero.top, isShown: !panel.hidden }
  }

  const surface = x => level + (waves[Math.max(0, Math.min(waves.length - 1, Math.round(x / STEP)))] || 0)

  function push(x, force, reach = 2) {
    const middle = Math.round(x / STEP)
    for (let i = middle - reach; i <= middle + reach; i++) if (i >= 0 && i < speeds.length) speeds[i] += force * (1 - Math.abs(i - middle) / (reach + 1))
  }

  function splash(x, size) {
    push(x, size * 26, 2)
    for (let i = 0; i < Math.min(9, 2 + size / 3); i++) {
      drops.push({ x, y: surface(x) - 3, vx: random(-130, 130), vy: -random(140, 200 + size * 14), size: random(1.5, 2 + size / 5), isSpray: true })
    }
  }

  function move(dt) {
    const now = bottom()
    if (!edge || !now.isShown) edge = now
    edge = { ...now, y: edge.y + (now.y - edge.y) * Math.min(1, dt * 14) }

    for (const h of hanging) {
      if (h.load > 0) {
        // It swells, stretches, and then lets go.
        h.load += dt * 2.6
        h.length += dt * (30 + 120 * h.load)
        if (h.load > 1.6) {
          if (now.isShown) drops.push({ x: at(h), y: edge.y + h.length, vx: 0, vy: 90, size: h.size * 0.95 })
          h.load = 0
          h.speed = -160
        }
      } else {
        h.speed += ((h.rest - h.length) * 110 - h.speed * 11) * dt
        h.length = Math.max(4, h.length + h.speed * dt)
      }
    }

    for (const d of drops) {
      d.vy += GRAVITY * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      if (d.vy > 0 && d.y >= surface(d.x)) {
        d.isGone = true
        if (d.isSpray) push(d.x, d.size * 6, 1)
        else splash(d.x, d.size)
      }
    }
    drops = drops.filter(d => !d.isGone && d.x > -50 && d.x < width + 50)

    for (const f of floats) {
      const top = surface(f.x)
      if (!f.isWet) {
        f.vy += GRAVITY * dt
        if (f.y >= top) { f.isWet = true; f.vy *= 0.28; splash(f.x, 22) }
      } else {
        f.vy += ((top - 15 + (f.isSinking ? 90 : 0) - f.y) * 60 - f.vy * 4.5) * dt
        const slope = surface(f.x + 14) - surface(f.x - 14)
        f.vx += (slope * 5 - f.vx * 0.9) * dt
        f.turn += (slope * 0.03 - f.turn) * Math.min(1, dt * 5)
      }
      f.x += f.vx * dt
      f.y += f.vy * dt
      if (f.x < 24 || f.x > width - 24) { f.x = Math.max(24, Math.min(width - 24, f.x)); f.vx *= -0.5 }
    }
    floats = floats.filter(f => !f.isSinking || f.y < level + 70)

    for (const s of stains) s.age += dt
    stains = stains.filter(s => s.age < 6)

    // Twice, so that the waves travel well.
    for (let turn = 0; turn < 2; turn++) {
      for (let i = 0; i < waves.length; i++) {
        const left = waves[i - 1] ?? waves[i], right = waves[i + 1] ?? waves[i]
        speeds[i] += ((left + right - 2 * waves[i]) * 900 - waves[i] * 9 - speeds[i] * 1.5) * dt / 2
      }
      for (let i = 0; i < waves.length; i++) waves[i] = Math.max(-60, Math.min(60, waves[i] + speeds[i] * dt / 2))
    }
  }

  const at = h => edge.left + 22 + (edge.right - edge.left - 44) * h.at

  function drawHanging() {
    if (!edge || !edge.isShown) return
    const top = edge.y - 12
    c.fillStyle = colors.blood
    c.beginPath()
    c.roundRect(edge.left + 6, top - 14, edge.right - edge.left - 12, 32, 16)
    c.fill()
    for (const h of hanging) {
      const x = at(h), y = edge.y + h.length, r = h.size * (1 + Math.max(0, h.load) * 0.18), neck = Math.max(2.5, h.size * 0.55 - Math.max(0, h.load) * 1.6)
      const flare = h.size * 2.3, start = edge.y + 4, bend = Math.min(h.length * 0.7, 26)
      c.beginPath()
      c.moveTo(x - flare, start)
      c.bezierCurveTo(x - neck, start, x - neck, start + bend * 0.4, x - neck, start + bend)
      c.bezierCurveTo(x - neck, y - r * 1.5, x - r, y - r, x - r, y)
      c.arc(x, y, r, Math.PI, 0, true)
      c.bezierCurveTo(x + r, y - r, x + neck, y - r * 1.5, x + neck, start + bend)
      c.bezierCurveTo(x + neck, start + bend * 0.4, x + neck, start, x + flare, start)
      c.fill()
      shine(x, y, r)
    }
  }

  function shine(x, y, r) {
    if (r < 5) return
    c.fillStyle = colors.light
    c.beginPath()
    c.ellipse(x - r * 0.38, y - r * 0.05, r * 0.17, r * 0.4, 0.25, 0, 7)
    c.fill()
    c.fillStyle = colors.blood
  }

  function draw() {
    c.clearRect(0, 0, width, height)

    for (const s of stains) {
      c.globalAlpha = Math.min(1, (6 - s.age) / 2)
      c.fillStyle = c.strokeStyle = colors.blood
      c.lineCap = "round"
      for (const b of s.blobs) {
        c.beginPath()
        c.arc(s.x + b.x, s.y + b.y, b.size, 0, 7)
        c.fill()
        if (!b.run) continue
        c.lineWidth = b.size * 0.7
        c.beginPath()
        c.moveTo(s.x + b.x, s.y + b.y)
        c.lineTo(s.x + b.x, s.y + b.y + b.run * (1 - Math.exp(-s.age * 1.1)))
        c.stroke()
      }
    }
    c.globalAlpha = 1

    drawHanging()
    c.fillStyle = colors.blood
    for (const d of drops) {
      const tail = d.isSpray ? 0 : Math.min(3.2, 1 + d.vy / 350)
      c.beginPath()
      if (tail) {
        c.moveTo(d.x, d.y - d.size * tail)
        c.bezierCurveTo(d.x + d.size * 0.4, d.y - d.size, d.x + d.size, d.y - d.size * 0.6, d.x + d.size, d.y)
        c.arc(d.x, d.y, d.size, 0, Math.PI)
        c.bezierCurveTo(d.x - d.size, d.y - d.size * 0.6, d.x - d.size * 0.4, d.y - d.size, d.x, d.y - d.size * tail)
      } else c.arc(d.x, d.y, d.size, 0, 7)
      c.fill()
      if (tail) shine(d.x, d.y, d.size)
    }

    c.textAlign = "center"
    c.textBaseline = "middle"
    c.font = "40px system-ui, sans-serif"
    for (const f of floats) {
      c.save()
      c.translate(f.x, f.y)
      c.rotate(f.turn)
      c.fillStyle = "#000"
      c.fillText(f.text, 0, 0)
      c.restore()
    }

    c.beginPath()
    c.moveTo(0, level + waves[0])
    for (let i = 0; i < waves.length - 1; i++) c.quadraticCurveTo(i * STEP, level + waves[i], (i + 0.5) * STEP, level + (waves[i] + waves[i + 1]) / 2)
    c.lineTo(width, level + waves[waves.length - 1])
    c.strokeStyle = colors.light
    c.lineWidth = 5
    c.stroke()
    c.lineTo(width, height + 2)
    c.lineTo(0, height + 2)
    c.fillStyle = colors.blood
    c.fill()
  }

  const isCalm = () => !drops.length && !stains.length && floats.every(f => f.isWet && !f.isSinking && Math.abs(f.vy) < 1.5) && hanging.every(h => !h.load && Math.abs(h.speed) < 1)
    && edge && Math.abs(edge.y - bottom().y) < 0.5 && speeds.every(s => Math.abs(s) < 1.5)

  function frame(now) {
    if (!isSeen) { isRunning = false; return }
    const dt = Math.min(0.032, (now - last) / 1000)
    last = now
    move(dt)
    draw()
    if (isCalm()) { isRunning = false; return }
    requestAnimationFrame(frame)
  }

  function wake() {
    if (!width) return
    if (isStill.matches) {
      drops = []
      edge = bottom()
      for (const f of floats) { f.isWet = true; f.y = level - 15; f.turn = 0 }
      draw()
      return
    }
    if (isRunning || !isSeen) return
    isRunning = true
    last = performance.now()
    requestAnimationFrame(frame)
  }

  /// Lets some of what hangs from the panel go.
  function drip(count = 1) {
    if (isStill.matches) return
    const ready = hanging.filter(h => !h.load).sort(() => Math.random() - 0.5)
    ready.slice(0, count).forEach((h, i) => { h.load = 0.35 + (count > 1 ? Math.random() * 0.8 : 0.5) })
    wake()
  }

  /// A burst, with a stain that runs down the page.
  function splat(x, y, size = 1) {
    if (isStill.matches) return
    const blobs = [{ x: 0, y: 0, size: 13 * size, run: random(40, 90) * size }]
    for (let i = 0; i < 13; i++) {
      const angle = random(0, 7), far = random(12, 58) * size
      blobs.push({ x: Math.cos(angle) * far, y: Math.sin(angle) * far, size: random(1.5, 8) * size * (1 - far / (90 * size)), run: i < 3 ? random(20, 70) : 0 })
    }
    stains.push({ x, y, blobs, age: 0 })
    if (stains.length > 12) stains.shift()
    for (let i = 0; i < 14 * size; i++) drops.push({ x, y, vx: random(-320, 320), vy: random(-420, 80), size: random(2, 6), isSpray: true })
    wake()
  }

  function flood() {
    if (isStill.matches) return
    for (let i = 0; i < 26; i++) setTimeout(() => {
      drip(3)
      drops.push({ x: random(0.04, 0.96) * width, y: -20, vx: 0, vy: random(100, 500), size: random(7, 17) })
      if (i % 6 == 0) splat(random(0.08, 0.92) * width, random(0.08, 0.6) * height, random(0.9, 1.7))
    }, i * 85)
  }

  function float(text) {
    const box = bottom()
    floats.push({ text, x: random(box.left + 60, box.right - 60), y: box.y, vx: random(-40, 40), vy: 0, turn: random(-0.3, 0.3) })
    const dry = floats.filter(f => !f.isSinking)
    if (dry.length > 10) dry[0].isSinking = true
    wake()
  }

  let lastX = null
  const hero = canvas.parentElement
  hero.addEventListener("pointermove", event => {
    const box = canvas.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top
    if (lastX !== null && Math.abs(y - level) < 46 && !isStill.matches) { push(x, Math.min(90, Math.abs(x - lastX) * 5), 2); wake() }
    lastX = x
  })
  hero.addEventListener("click", event => {
    if (event.target.closest("a, button, .panel")) return
    const box = canvas.getBoundingClientRect(), y = event.clientY - box.top, x = event.clientX - box.left
    if (y > level && !isStill.matches) { splash(x, 24); wake() } else splat(x, y)
  })

  new ResizeObserver(resize).observe(canvas)
  new ResizeObserver(wake).observe(panel)
  new IntersectionObserver(([entry]) => { isSeen = entry.isIntersecting; wake() }).observe(canvas)
  isStill.addEventListener("change", wake)
  recolor()

  return { drip, splat, flood, float, recolor, wake }
})()
