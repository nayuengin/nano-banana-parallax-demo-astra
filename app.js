import { chime, soundscape } from './sound.js'
import { illuminate, scatter, sizeLight } from './light.js'

const $ = selector => document.querySelector(selector)
const shots = [...document.querySelectorAll('.shot')].map(section => {
  const world = section.querySelector('.world')
  const light = document.createElement('canvas')
  light.className = 'beams'
  world.append(light)
  return {
    section, light,
    base: world.querySelector('.base'), bank: world.querySelector('.bank'), leaf: world.querySelector('.leaf'),
    title: world.querySelector('.title'), copy: section.lastElementChild
  }
})
const [bough, trunk, crown] = document.querySelectorAll('.wipe')
const barriers = [bough, trunk, null, crown]
const bloom = $('#bloom'), header = $('header'), dialog = $('dialog'), still = $('#still')
const query = new URLSearchParams(location.search)
const capture = query.get('screenshot') === '1'
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const fine = matchMedia('(pointer: fine)')
const clamp = t => Math.max(0, Math.min(1, t))
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const stops = [0, .2625, .4875, .7125, 1]
const cuts = [.11, .335, .56, .785]
const span = .09
let w, h, width, height, track
let p = 0, goal = 0, last = 0, time = 0, trip, frame, ready = false
let dx = 0, dy = 0, mx = 0, my = 0, heat = 0, touched = -10
still.checked = motion.matches || query.get('reducedMotion') === '1'
history.scrollRestoration = 'manual'

function resize() {
  w = innerWidth
  h = innerHeight
  width = Math.max(1.08 * w, 1.92 * h)
  height = width * 9 / 16
  track = document.documentElement.scrollHeight - h
  sizeLight(w, h, shots)
  if (ready) {
    scrollTo(0, goal * track)
    wake()
  }
}

function position(el, x, y, scale = 1) {
  el.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`
}

function phase(value) {
  const cut = cuts.findIndex(at => value < at + span)
  if (cut === -1) return { from: 4, t: 0, index: 4 }
  const t = clamp((value - cuts[cut]) / span)
  return { from: cut, t, index: cut + Number(t >= .5) }
}

function fade(el, amount) {
  el.style.opacity = amount
  el.inert = amount < .5
  el.style.visibility = amount <= 0 ? 'hidden' : 'visible'
}

// Anchors are measured in the unscaled plates. Each foreground exits through its own edges.
const focus = [[.5,.56], [.574,.65], [.32,.74], [.657,.52], [.5,.22]]
const bankX = [-1,1,1,-1,-1]
const leafX = [1,-1,-1,1,1]
function compose(i, travel, enter, exit) {
  const { base, bank, leaf, copy, title, light } = shots[i]
  const [fx, fy] = focus[i]
  const tunnel = i === 2 ? smooth(exit * 2) : 0
  const zoom = 1.94 * tunnel ** 2
  const scale = 1 + .115 * travel + .05 * exit + zoom
  const pan = Math.min(1, (1 - w / width) * 1.42 + tunnel)
  const x = (pan + scale - 1) * (.5 - fx) * width + dx * w * .008
  const y = (scale - 1 + tunnel) * (.5 - fy) * height + dy * h * .008
  position(base, x, y, scale)
  position(light, x, y, scale)
  const crop = Math.max(0, width - w * 1.16) / width
  const foreground = 1 - crop * .52
  const gap = height * (1 - foreground) / 2
  const edge = (w * 1.12 - width * foreground) / 2
  const drift = travel + exit * .76
  const bx = bankX[i], lx = leafX[i]
  const bankInset = [.034,.156,.245,.224,.015][i]
  const bxOffset = [.012,.012,.018,.064,.04][i] + crop * [.045,.06,.086,.064,.12][i]
  position(bank, bx * (edge + width * foreground * (bxOffset + .067 * drift + enter * .075)) - dx * w * .012,
    gap + height * foreground * (bankInset + .094 * drift + enter * .1) - dy * h * .012,
    foreground * (1 + .14 * drift))
  const bottom = i === 1 ? 1 : -1
  // Only one of the two near planes is on camera while a wipe occupies a texture.
  const departing = smooth(exit * 2)
  const arriving = smooth(enter * 2)
  const pass = departing + arriving
  leaf.hidden = pass >= 1
  if (!leaf.hidden) {
    const offset = [.07,.02,0,.145,.18][i] + crop * [.19,.14,0,.06,.175][i]
    position(leaf, lx * (edge + width * foreground * (offset + .11 * travel + .7 * pass)) - dx * w * .03,
      bottom * (gap + height * foreground * (.109 * travel + .85 * pass + [.016,.044,0,.036,.11][i])) - dy * h * .03,
      foreground * (1 + .135 * travel + .12 * pass))
  }
  if (title) {
    position(title, -dx * w * .006, -dy * h * .006 - h * travel * .105, 1 + travel * .22)
    fade(title, 1 - smooth((travel - .44) / .38))
  }
  const visibility = i === 0 ? 1 - smooth((travel - .22) / .32)
    : smooth((travel + .03) / .18) * (i === 4 ? 1 : 1 - smooth((travel - .78) / .22))
  position(copy, 0, (i === 0 ? travel * .065 : (.5 - travel) * .073) * h)
  fade(copy, visibility)
  return { i, travel, light }
}

function paint() {
  const reduced = still.checked
  const { from, t, index } = phase(p)
  const passing = !reduced && t > 0
  const through = passing && from === 2
  const side = passing && from === 1
  const down = from === 3
  const wipe = passing && barriers[from]
  const needed = passing ? [from, from + 1] : [index]
  if (needed.some(i => !shots[i].loaded) || (wipe && !(wipe.complete && wipe.naturalWidth))) return
  soundscape(index)
  header.hidden = reduced ? index === 0 : p < .062
  for (const img of barriers) if (img) img.hidden = img !== wipe
  bloom.hidden = !through
  let mask = 'none'
  if (through) {
    bloom.style.opacity = smooth((.5 - Math.abs(.5 - t)) / .485)
  } else if (wipe) {
    const ww = width * (side ? 1.21 : down ? 1.28 : 1.08)
    const wh = ww * 9 / 16
    wipe.style.width = ww + 'px'
    const edge = (1 - 2 * t) * (side ? w / 2 + ww * .27 : h / 2 + wh * .5)
    // The opaque stripe on the high branch is centred at 48% of the image height.
    position(wipe, side ? edge : 0, side ? 0 : down ? -edge + wh*.02 : edge)
    mask = side ? `inset(0 0 0 ${Math.max(0, w/2 + edge)}px)`
      : down ? `inset(0 0 ${Math.max(0, h/2 + edge)}px 0)` : `inset(${Math.max(0, h/2 + edge)}px 0 0)`
  }
  let camera
  shots.forEach(({section, light}, i) => {
    const active = passing && !through ? i === from || i === from + 1 : i === index
    if (!active) {
      if (!section.hidden) {
        section.hidden = true
        light.width = 0
      }
      return
    }
    section.hidden = false
    section.style.clipPath = passing && i > from ? mask : 'none'
    const begin = i === 0 ? 0 : cuts[i - 1] + span
    const finish = cuts[i] ?? 1
    const travel = reduced ? (i === 0 ? 0 : .5) : clamp((p - begin) / (finish - begin))
    const view = compose(i, travel, passing && i > from ? 1 - t : 0, passing && i === from ? t : 0)
    if (i === index) camera = view
    else if (light.width) light.width = 0
  })
  illuminate(camera, time, reduced ? stops[index] : p, dx, dy, heat, reduced ? 0 : t)
}

function wake() {
  if (!capture && ready && !frame) frame = requestAnimationFrame(update)
}
function update(now) {
  frame = 0
  const dt = Math.min(.07, (now - last) / 1000)
  last = now
  if (trip) {
    const fraction = clamp((now - trip.start) / trip.duration)
    goal = trip.origin + (trip.end - trip.origin) * smooth(fraction)
    scrollTo(0, goal * track)
    if (fraction === 1) trip = null
  }
  if (still.checked) {
    p = goal
    time = dx = dy = heat = 0
  } else {
    p += (goal - p) * (1 - Math.exp(-dt * 15))
    if (Math.abs(goal - p) < .00008) p = goal
    time += dt
    dx = Math.abs(mx-dx) < .0005 ? mx : dx + (mx - dx) * (1 - Math.exp(-dt * 6))
    dy = Math.abs(my-dy) < .0005 ? my : dy + (my - dy) * (1 - Math.exp(-dt * 6))
    heat += ((time - touched < 2.6 ? 1 : 0) - heat) * (1 - Math.exp(-dt * 4))
    if (heat < .001) heat = 0
  }
  paint()
  if (!still.checked || trip) wake()
}

function go(index) {
  const end = stops[index]
  chime(0)
  if (index === 0 || still.checked) {
    trip = null
    p = goal = end
    scrollTo(0, end * track)
    wake()
  } else trip = { origin: p, end, start: performance.now(), duration: 2280 }
}
function interrupt() { trip = null }
for (const event of ['wheel','touchstart','keydown','pointerdown']) {
  addEventListener(event, interrupt, { passive: true })
}
addEventListener('scroll', () => {
  if (!trip && ready) {
    goal = clamp(scrollY / track)
    wake()
  }
}, { passive: true })
addEventListener('resize', resize)
addEventListener('keydown', event => {
  if (dialog.open || event.target.matches('input') || event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key === 'Home') {
    event.preventDefault()
    return go(0)
  }
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const next = phase(p).index + (event.key === 'ArrowRight' ? 1 : -1)
    if (stops[next] !== undefined) go(next)
  }
})
function point(event) {
  if (still.checked || dialog.open) return
  mx = event.clientX / w * 2 - 1
  my = event.clientY / h * 2 - 1
  touched = time
}
addEventListener('pointermove', event => { if (fine.matches) point(event) })
document.documentElement.addEventListener('pointerleave', () => { mx = my = 0; touched = -10 })
$('#stage').addEventListener('click', event => {
  if (event.target.closest('button,input')) return
  if (fine.matches) point(event)
  chime(event.clientX / w * 2 - 1)
  if (!still.checked) scatter(event.clientX, event.clientY, time)
})
document.querySelectorAll('[data-go]').forEach(button => {
  button.onclick = () => go(Number(button.dataset.go))
})
$('#settings').onclick = () => dialog.showModal()
dialog.onclick = event => { if (event.target === dialog) dialog.close() }
still.onchange = () => {
  trip = null
  mx = my = 0
  wake()
}
motion.onchange = () => { still.checked = motion.matches; still.onchange() }

function load(img) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Loading timed out')), 30000)
    function complete() {
      clearTimeout(timer)
      if (img.complete && img.naturalWidth) resolve(img)
      else reject(new Error('Image unavailable'))
    }
    img.onload = img.onerror = complete
    if (img.dataset.img) img.src = 'assets/' + img.dataset.img + '.webp'
    if (img.complete) complete()
  })
}

async function boot() {
  resize()
  goal = p = clamp(Number(query.get('p')) || 0)
  scrollTo(0, p * track)
  const {from, t} = phase(p)
  const initial = t ? [from, from + 1] : [from]
  async function loadShot(i, warm) {
    const { base, bank, leaf } = shots[i]
    const parts = await Promise.all([base, bank, leaf].map(load))
    if (warm) await Promise.all(parts.map(img => img.decode()))
    shots[i].loaded = true
    wake()
  }
  await Promise.all([document.fonts.ready, ...initial.map(i => loadShot(i, false)),
    ...(t && barriers[from] ? [load(barriers[from])] : [])])
  const loader = $('#stage-loader')
  loader.hidden = true
  ready = true
  paint()
  if (capture) {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    document.body.id = 'screenshot-ready'
  } else {
    wake()
    // Keep the last complete composition on screen when a fast jump outruns the network.
    const wipes = barriers.filter(img => img && !img.src)
    await Promise.all([...wipes.map(load), ...shots.map((_, i) => initial.includes(i) ? null : loadShot(i, true))])
    wake()
  }
}
boot().catch(() => {
  const loader = $('#stage-loader')
  loader.hidden = false
  loader.innerHTML = '<button class="action">Reload the forest</button>'
  loader.firstChild.onclick = () => location.reload()
})
