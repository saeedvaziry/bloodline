// Blood that hangs from the launcher and drops into a still pool, which reflects both.
// The movement is here. The light is in the shader.
const Blood = (() => {
  const canvas = document.getElementById("blood")
  const hero = canvas.parentElement
  const panel = document.getElementById("panel")
  const isStill = matchMedia("(prefers-reduced-motion: reduce)")
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" })
  const none = () => { }
  if (!gl) return { drip: none, spill: none, flood: none, reflect: none, wake: none }

  const MOST_DROPS = 40, MOST_RINGS = 28
  const shader = `#version 300 es
precision highp float;
uniform vec2 size;       // Of the canvas, in CSS pixels
uniform float scale;
uniform vec4 panel;      // left, top, right, bottom
uniform float seep;      // How far the blood has come out of the panel, 0 to 1
uniform int hangCount;   // The first of the drops, which hang from the panel
uniform float contact;   // Where drops meet the pool
uniform vec4 bounds;     // Around all drops
uniform int dropCount, ringCount;
uniform vec4 drops[${MOST_DROPS}];   // x, top, bottom, radius
uniform float necks[${MOST_DROPS}];
uniform vec4 rings[${MOST_RINGS}];   // x, depth, age, strength
uniform sampler2D mirror;
uniform vec3 lamp;       // The light that the panel gives
out vec4 color;

const float CAMERA = 170., FOCAL = 800.;

float random(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float roundBox(vec2 p, vec4 b, float r) {
  vec2 q = abs(p - (b.xy + b.zw) * .5) - (b.zw - b.xy) * .5 + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
vec2 melt(vec2 a, vec2 b, float k) {
  float h = clamp(.5 + .5 * (b.x - a.x) / k, 0., 1.);
  return vec2(mix(b.x, a.x, h) - k * h * (1. - h), mix(b.y, a.y, h) + k * .35 * h * (1. - h));
}
/// A bulb with a long neck, from the top down. y is the local radius.
vec2 drop(vec2 p, vec4 q, float neck) {
  vec2 a = vec2(p.x - q.x, p.y - clamp(p.y, q.y, q.z));
  float thread = length(a) - neck;
  vec2 b = vec2(abs(p.x - q.x), q.z - p.y);
  float h = max(min(q.z - q.y, q.w * 2.7), q.w - neck + .5);
  float s = (q.w - neck) / h, c = sqrt(max(0., 1. - s * s));
  float k = dot(b, vec2(-s, c));
  float bulb = k < 0. ? length(b) - q.w : k > c * h ? length(b - vec2(0, h)) - neck : dot(b, vec2(c, s)) - q.w;
  return vec2(melt(vec2(thread, 1), vec2(bulb, 1), q.w * .5).x, mix(q.w, neck, smoothstep(0., q.w * 2.7, b.y)));
}
float ends(float x) { return smoothstep(10., 90., min(x - panel.x, panel.z - x)); }
float lip(float x) {
  return seep * ends(x) * (.6 + 3.4 * smoothstep(-.9, 1.3, sin(x * .019 + 1.) + .7 * sin(x * .047 + 2.) + .3 * sin(x * .13)));
}
/// How much of the panel's own body is blood: all of it at the lower edge, reaching up above every drop.
float soaked(vec2 p) {
  float up = panel.w - p.y;
  if (up < 0. || up > 70.) return 0.;
  float reach = 9. + 5. * sin(p.x * .031) + 3. * sin(p.x * .083 + 1.);
  for (int i = 0; i < hangCount; i++) {
    float off = (p.x - drops[i].x) / (9. + drops[i].w * 2.4);
    reach += drops[i].w * 2.6 * exp(-off * off);
  }
  float a = clamp(1. - up / max(2., reach * (.45 + .55 * seep)), 0., 1.);
  return a * a * (3. - 2. * a) * ends(p.x);
}
vec2 field(vec2 p) {
  vec2 d = vec2(1e4, 1.);
  // The panel itself, with a lip where it has turned to blood. Drops melt into it.
  d = vec2(roundBox(p, panel, 20.) - lip(p.x) * smoothstep(panel.w - 14., panel.w, p.y), 5.);
  for (int i = 0; i < dropCount; i++) d = melt(d, drop(p, drops[i], necks[i]), 15.);
  return d;
}
float box(vec2 p, vec2 c, vec2 r, float soft) {
  vec2 q = smoothstep(r + soft, r - soft, abs(p - c));
  return q.x * q.y;
}
/// The dark room that blood reflects: a tall window, a strip light and the red pool.
vec3 room(vec3 r) {
  vec3 light = vec3(1., .94, .92) * box(r.xy, vec2(-.56, -.28), vec2(.10, .40), .07);
  light += vec3(1., .82, .78) * box(r.xy, vec2(.80, -.05), vec2(.035, .45), .05) * .35;
  light += vec3(1., .30, .28) * box(r.xy, vec2(0., .70), vec2(.55, .06), .16) * .16;
  return light * smoothstep(.0, .35, r.z); // What is behind the drop does not show in it.
}
vec4 blood(vec2 p) {
  const vec3 flesh = vec3(.25, .0, .010);
  if (roundBox(p, panel, 20.) < 0.) return vec4(mix(flesh * .5 + vec3(.56, .02, .05) * smoothstep(.3, 1., lamp.r), flesh, smoothstep(16., 0., panel.w - p.y)), 1) * soaked(p);
  if (p.x < bounds.x || p.x > bounds.z || p.y < bounds.y || p.y > bounds.w) return vec4(0);
  vec2 f = field(p);
  float cover = clamp(.5 - f.x * scale, 0., 1.);
  if (p.y > panel.w - 20. && p.y < panel.w + 6.) cover *= smoothstep(0., .25, ends(p.x)); // The rest of the outline stays dry.
  if (cover <= 0.) return vec4(0);
  const vec2 e = vec2(.6, 0);
  vec2 out_ = vec2(field(p + e.xy).x - field(p - e.xy).x, field(p + e.yx).x - field(p - e.yx).x);
  out_ /= max(length(out_), .6);
  float s = clamp(1. + f.x / f.y, 0., 1.);
  vec3 n = vec3(out_ * s, sqrt(max(0., 1. - s * s)));
  vec3 r = reflect(vec3(0, 0, -1), n);
  // Dark where one looks along the skin, and lit from inside opposite the window.
  vec3 c = flesh * (.18 + .82 * n.z * n.z);
  c += vec3(.52, .012, .032) * smoothstep(-.1, .8, n.y + n.x * .45) * n.z * smoothstep(1.2, 4., f.y) * smoothstep(panel.w - 2., panel.w + 12., p.y);
  c += room(r) * smoothstep(.8, 3., f.y);
  return vec4(c, 1) * cover;
}
vec3 haze(vec2 p) {
  vec2 q = (p - vec2(size.x * .5, (panel.y + panel.w) * .5)) / vec2(620., 330.);
  return vec3(.085, .006, .012) * exp(-dot(q, q)) + lamp * .05 * exp(-max(roundBox(p, panel, 20.), 0.) / 46.);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float inPanel = roundBox(p, panel, 20.) < 0. ? 1. : 0.;
  float horizon = contact - CAMERA;
  vec4 c = vec4(haze(p) * (1. - inPanel), 0);

  if (p.y > horizon + 1. && (inPanel < .5 || p.y > contact)) {
    float s = p.y - horizon;
    float depth = FOCAL * CAMERA / s;
    vec2 at = vec2((p.x - size.x * .5) * depth / FOCAL, depth - FOCAL);
    vec2 slope = vec2(0);
    for (int i = 0; i < ringCount; i++) {
      vec2 to = at - rings[i].xy;
      float far = length(to), age = rings[i].z, front = age * 175.;
      if (far > front + 40.) continue;
      float behind = front - far;
      float wave = sin(far * .17 - age * 30.) * exp(-behind * behind / (900. + 9000. * age)) * exp(-age * 1.05) / (1. + far * .007);
      slope += to / max(far, 6.) * wave * rings[i].w * smoothstep(0., 9., far + age * 40.);
    }
    float fog = smoothstep(70., 260., s);
    float sides = exp(-pow((p.x - size.x * .5) / (size.x * .5), 2.) * 1.6);
    float edge = 1. - smoothstep(size.y - 190., size.y - 10., p.y);

    float c0 = s / sqrt(s * s + FOCAL * FOCAL);
    float shine = .34 + .62 * pow(1. - c0, 3.);
    vec2 m = vec2(p.x + slope.x * 150., 2. * contact - p.y + slope.y * 130.);
    vec3 seen = haze(m) * 1.3;
    {
      float away = max(0., contact - m.y);
      float inside = smoothstep(1.5 + away * .012, -1.5 - away * .012, roundBox(m, panel, 20.));
      if (inside > 0.) seen = mix(seen, textureLod(mirror, clamp((m - panel.xy) / (panel.zw - panel.xy), 0., 1.), .4 + away * .012).rgb, inside);
    }
    if (m.y < contact) { vec4 b = blood(m); seen = seen * (1. - b.a) + b.rgb * 1.5; }

    float tilt = dot(slope, normalize(vec2(-.35, 1.)));
    vec3 body = vec3(.17, .003, .012) * (.35 + .65 * sides) * (1. + clamp(tilt * 3.5, -.8, 1.6));
    body += lamp * vec3(.20, .008, .012) * exp(-pow(max(0., p.y - contact) / 190., 2.)) * sides;
    vec3 water = body + seen * shine * vec3(1., .62, .6);
    water += vec3(1., .60, .55) * pow(clamp(tilt * 2.6, 0., 1.), 2.5) * .8 * sides;
    c = vec4(mix(haze(p), water * edge * (.25 + .75 * sides), fog), fog);
  }

  if (p.y < contact + 1.) {
    vec4 b = blood(p) * clamp(contact + 1. - p.y, 0., 1.);
    c = c * (1. - b.a) + b;
  }
  c.rgb += (random(gl_FragCoord.xy) - .5) / 170. * (1. - inPanel); // Keeps dark gradients free of bands.
  color = max(c, 0.);
}`

  function compile(type, source) {
    const s = gl.createShader(type)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    return s
  }
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl.VERTEX_SHADER, "#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }"))
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, shader))
  gl.linkProgram(program)
  gl.useProgram(program)
  const u = {}
  for (const name of ["size", "scale", "panel", "seep", "hangCount", "contact", "bounds", "dropCount", "ringCount", "drops", "necks", "rings", "mirror", "lamp"]) u[name] = gl.getUniformLocation(program, name)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))

  const GRAVITY = 1700, CAMERA = 170, FOCAL = 800
  let width = 0, height = 0, scale = 1, quality = 1, pool = 300
  let falling = [], rings = [], lamp = [0.1, 0.05, 0.05]
  let rise = 0, rising = 0 // How far the pool has come up, and until when it does.
  let seep = isStill.matches ? 1 : 0.25, age = 0
  let isRunning = false, isSeen = true, last = 0, slow = 0, edge = null

  // Place along the panel, length at rest, radius.
  const hanging = [[0.06, 12, 3.6], [0.14, 44, 7], [0.22, 9, 3.2], [0.33, 25, 5], [0.45, 11, 3.8], [0.54, 58, 8.5], [0.66, 14, 4.2], [0.77, 35, 6], [0.86, 8, 3.2], [0.94, 20, 4.6]]
    .map(([at, rest, radius]) => ({ at, rest, radius, length: 0, speed: 0, load: 0, wait: Math.abs(at - 0.54) * 1.6 }))
  const random = (from, to) => from + Math.random() * (to - from)
  const contact = () => height - pool - rise

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    pool = parseFloat(getComputedStyle(hero).getPropertyValue("--pool")) || 300
    scale = Math.min(devicePixelRatio || 1, 2) * quality
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    gl.viewport(0, 0, canvas.width, canvas.height)
    edge = null
    wake()
  }

  function box() {
    const a = canvas.getBoundingClientRect(), b = panel.getBoundingClientRect()
    return { left: b.left - a.left, top: b.top - a.top, right: b.right - a.left, bottom: b.bottom - a.top }
  }

  function ring(x, y, strength) {
    const s = Math.max(12, y - (contact() - CAMERA)), depth = FOCAL * CAMERA / s
    rings.push({ x: (x - width / 2) * depth / FOCAL, z: depth - FOCAL, age: 0, strength })
    if (rings.length > MOST_RINGS) rings.shift()
  }

  function move(dt) {
    const now = box()
    if (!edge) edge = now
    edge = { ...now, bottom: edge.bottom + (now.bottom - edge.bottom) * Math.min(1, dt * 13) }
    rise += ((performance.now() < rising ? 190 : 0) - rise) * Math.min(1, dt * 0.9)
    if (rise < 0.3) rise = 0
    const level = contact()
    age += dt
    seep = Math.min(1, seep + dt * 0.35)

    for (const h of hanging) {
      if (h.load > 0) {
        // Thick, so it gathers slowly, and then the thread cannot hold it.
        h.load += dt * 1.9
        h.length += dt * (12 + 95 * h.load * h.load)
        if (h.load > 1.7) {
          falling.push({ x: at(h), y: edge.bottom + h.length, speed: 150, radius: h.radius * 1.15 })
          h.load = 0
          h.speed = -210
        }
      } else {
        // At first it seeps out of the panel, slowly. Later it springs back when a drop has gone.
        if (!h.isOut) {
          const out = Math.min(1, Math.max(0, age - h.wait) / 2.6)
          h.length = h.rest * out * out * (3 - 2 * out)
          h.isOut = out == 1
          continue
        }
        h.speed += ((h.rest - h.length) * 70 - h.speed * 13) * dt
        h.length = Math.max(3, h.length + h.speed * dt)
      }
    }
    for (const d of falling) {
      d.speed += GRAVITY * dt
      d.y += d.speed * dt
      d.x += (d.side || 0) * dt
      if (d.speed > 0 && d.y >= level) {
        d.isGone = true
        ring(d.x, level + (d.near || 0), Math.min(0.62, d.radius * (d.isSpray ? 0.022 : 0.075)))
        if (!d.isSpray) for (let i = 0; i < 3; i++) falling.push({ x: d.x, y: level - 2, speed: -random(120, 190 + d.radius * 22), side: random(-55, 55), radius: random(0.9, 1.7), isSpray: true })
      }
    }
    falling = falling.filter(d => !d.isGone).slice(-(MOST_DROPS - hanging.length))
    for (const r of rings) r.age += dt
    rings = rings.filter(r => r.age < 4.5)
  }

  const at = h => edge.left + 26 + (edge.right - edge.left - 52) * h.at

  function draw() {
    if (!edge) return
    const list = [], necks = []
    for (const h of hanging) {
      const load = Math.max(0, h.load), radius = h.radius * (1 + load * 0.22) * Math.min(1, 0.3 + h.length / 14)
      list.push(at(h), edge.bottom, edge.bottom + h.length, radius)
      necks.push(Math.min(radius * 0.9, Math.max(1, h.radius * 0.3 - load * 0.5)))
    }
    for (const d of falling) {
      const tail = d.isSpray ? 0.6 : Math.min(d.radius * 5, 4 + Math.abs(d.speed) * 0.016)
      list.push(d.x, d.y - tail, d.y, d.radius)
      necks.push(d.isSpray ? d.radius * 0.9 : 0.5)
    }
    let left = edge.left, right = edge.right, top = edge.bottom - 24, low = edge.bottom + 10
    for (let i = 0; i < list.length; i += 4) {
      left = Math.min(left, list[i] - 14); right = Math.max(right, list[i] + 14)
      top = Math.min(top, list[i + 1] - 10); low = Math.max(low, list[i + 2] + 14)
    }
    gl.uniform2f(u.size, width, height)
    gl.uniform1f(u.scale, scale)
    gl.uniform4f(u.panel, edge.left, edge.top, edge.right, edge.bottom)
    gl.uniform1f(u.seep, seep)
    gl.uniform1i(u.hangCount, hanging.length)
    gl.uniform1f(u.contact, contact())
    gl.uniform4f(u.bounds, left, top, right, low)
    gl.uniform1i(u.dropCount, necks.length)
    if (necks.length) { gl.uniform4fv(u.drops, list); gl.uniform1fv(u.necks, necks) }
    gl.uniform1i(u.ringCount, rings.length)
    if (rings.length) gl.uniform4fv(u.rings, rings.flatMap(r => [r.x, r.z, r.age, r.strength]))
    gl.uniform3fv(u.lamp, lamp)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const isCalm = () => seep == 1 && hanging.every(h => h.isOut || h.load) && !falling.length && !rings.length && !rise && performance.now() > rising && hanging.every(h => !h.load && Math.abs(h.speed) < 0.5) && Math.abs(edge.bottom - box().bottom) < 0.3

  function frame(now) {
    if (!isSeen || document.hidden) { isRunning = false; return }
    const took = now - last
    last = now
    // A slow graphics chip gets fewer pixels, not fewer frames.
    slow = took > 24 && took < 200 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 14 && quality > 0.45) { slow = 0; quality *= 0.75; resize() }
    move(Math.min(0.032, took / 1000))
    draw()
    if (isCalm()) { isRunning = false; return }
    requestAnimationFrame(frame)
  }

  function wake() {
    if (!width) return
    if (isStill.matches) {
      falling = []; rings = []
      seep = 1
      for (const h of hanging) { h.length = h.rest; h.load = 0; h.isOut = true }
      edge = box()
      draw()
      return
    }
    if (isRunning || !isSeen || document.hidden) return
    isRunning = true
    if (!last) { edge = box(); draw() } // Together with the panel, not after it.
    last = performance.now()
    requestAnimationFrame(frame)
  }

  /// Lets some of what hangs from the panel go.
  function drip(count = 1) {
    if (isStill.matches) return
    const ready = hanging.filter(h => !h.load && h.length > 2).sort(() => Math.random() - 0.5)
    for (const h of ready.slice(0, count)) h.load = count > 1 ? random(0.4, 1.1) : 0.8
    wake()
  }

  function spill() {
    drip(4)
    setTimeout(() => drip(3), 260)
  }

  /// The pool rises over the panel, and goes down again.
  function flood() {
    if (isStill.matches) return
    rising = performance.now() + 4200
    for (let i = 0; i < 46; i++) setTimeout(() => {
      falling.push({ x: random(0.02, 0.98) * width, y: -10, speed: random(200, 600), radius: random(2.5, 6), near: random(-60, 150) })
      if (i % 4 == 0) drip(3)
      wake()
    }, i * 95)
    wake()
  }

  /// `picture` is what the pool shows of the panel, `light` how bright it is.
  function reflect(picture, light) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.generateMipmap(gl.TEXTURE_2D)
    lamp = light
    wake()
  }

  // Now and then a drop falls by itself.
  function wander() {
    if (isSeen && !document.hidden) drip()
    setTimeout(wander, random(3500, 8000))
  }
  setTimeout(wander, 4200)

  let trail = null
  hero.addEventListener("pointermove", event => {
    if (isStill.matches) return
    const a = canvas.getBoundingClientRect(), x = event.clientX - a.left, y = event.clientY - a.top
    if (y < contact() - 60 || event.target.closest("a, button, .panel")) { trail = null; return }
    if (trail && Math.hypot(x - trail.x, (y - trail.y) * 3) < 46) return
    if (trail) { ring(x, y, 0.1); wake() }
    trail = { x, y }
  })
  hero.addEventListener("click", event => {
    if (isStill.matches || event.target.closest("a, button, .panel")) return
    const a = canvas.getBoundingClientRect(), x = event.clientX - a.left, y = event.clientY - a.top
    if (y > contact() - 60) ring(x, y, 0.55)
    else falling.push({ x, y, speed: 0, radius: random(4.5, 6) })
    wake()
  })

  resize()
  new ResizeObserver(() => { if (canvas.clientWidth != width || canvas.clientHeight != height) resize() }).observe(canvas)
  new ResizeObserver(wake).observe(panel)
  new IntersectionObserver(([entry]) => { isSeen = entry.isIntersecting; wake() }).observe(canvas)
  document.addEventListener("visibilitychange", wake)
  isStill.addEventListener("change", wake)

  return { drip, spill, flood, reflect, wake }
})()
