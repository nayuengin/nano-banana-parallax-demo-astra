const air = document.querySelector('#air')
const sky = air.getContext('2d')
const { sin, cos, PI } = Math
const tau = PI * 2
const wrap = x => x - Math.floor(x)
const limit = x => Math.max(0, Math.min(1, x))
let w, h, pixel, pulse
let seed = 314147
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
const grains = Array.from({length: 250}, () => [random(), random(), random(), random()])

// Soft sprites are cached once. Draw cores separately so near pollen can drift out of focus.
function halo(rgb) {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 128
  const ctx = sprite.getContext('2d')
  const gradient = ctx.createRadialGradient(64,64,0,64,64,64)
  for (const [stop,a] of [[0,1],[.09,.78],[.26,.37],[.55,.12],[1,0]]) {
    gradient.addColorStop(stop, 'rgba(' + rgb + ',' + a + ')')
  }
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,128,128)
  return sprite
}
const amber = halo('255,189,59'), blue = halo('48,243,244'), milk = halo('255,248,198')
function glow(ctx, color, x, y, radius, opacity, ry = radius) {
  ctx.globalAlpha = opacity
  ctx.drawImage(color, x - radius, y - ry, radius * 2, ry * 2)
}

export function sizeLight(width, height, shots) {
  w = width
  h = height
  pixel = Math.min(devicePixelRatio, 2, 1500 / w, 1250 / h)
  air.width = w * pixel
  air.height = h * pixel
  sky.setTransform(pixel, 0, 0, pixel, 0, 0)
  for (const shot of shots) shot.light.width = 0
}
export function scatter(x,y,at) { pulse = {x,y,at} }

const suns = [[765,22],[652,38],[511,0],[706,84],[480,119]]
const water = [[474,403,46],[513,398,152],null,[646,443,120],[514,302,70]]
const antlers = [[560,214],[574,201],[579,213],[570,230],[587,230],[596,244],[632,225],[636,201],[649,213],[659,229],[651,246],[626,249]]

function scenery({ i, light, travel }, time, dx, dy, trans) {
  if (!light.width) {
    light.width = 800
    light.height = 450
  }
  const c = light.getContext('2d')
  c.setTransform(5/6,0,0,5/6,0,0)
  c.clearRect(0,0,960,540)
  const [sx,sy] = suns[i]
  const rise = .55 + .12 * sin(time * .92) + .22 * (1 + dx)
  light.style.opacity = 1 - trans
  c.save()
  c.translate(sx,sy)
  c.rotate([.77,.44,.38,.59,.08][i] + dx * .13)
  for (let j = 0; j < 16; j++) {
    const [u,v,a,b] = grains[j]
    const radius = 4 + u ** 3 * 35
    const x = (v - .5) * 245 + cos(time*.24 + b*8) * 11
    c.save()
    c.translate(x,0)
    c.rotate(-x*.0007)
    const shaft = c.createLinearGradient(-radius,0,radius,0)
    shaft.addColorStop(0,'#fff8b800')
    shaft.addColorStop(.42,'#fff6c4')
    shaft.addColorStop(1,'#fff8b800')
    c.fillStyle = shaft
    c.globalAlpha = (.02 + .095 * rise * (.5 + .5 * sin(time*.57 + a*5))) * (i === 4 ? .4 : 1)
    c.fillRect(-radius,-138,radius*2,610)
    c.restore()
  }
  c.restore()
  const fade = c.createLinearGradient(0,0,0,400)
  fade.addColorStop(0,'#10252c')
  fade.addColorStop(1,'#10252c00')
  c.globalCompositeOperation = 'destination-in'
  c.fillStyle = fade
  c.fillRect(0,0,960,540)
  c.globalCompositeOperation = 'lighter'
  glow(c, milk,sx,sy+dy*15,200,.33 * rise)
  for (let j = 0; j < 140; j++) {
    const [u,v,a,b] = grains[j]
    const twinkle = .5 + .5 * sin(7*a + time * (1.4 + b))
    glow(c,j%4 ? amber : blue,960*u + sin(time*.32+6*b)*19 - dx*5,
      540*wrap(v - time*(a+.1)*.009 - travel*.11), 1.3 + b*2.5,twinkle*.9)
  }
  if (water[i]) {
    const [wx,wy,length] = water[i]
    for (let j = 0; j < 74; j++) {
      const [u,v,a,b] = grains[j]
      const y = wrap(v+time*.042)
      const x = (u-.5) * length * (1+y) + wx + 4 * sin(14*b+time*1.7)
      glow(c, milk, x, wy + y * (i === 4 ? 26 : 86), 2+11*a, (.5+.49*sin(time*3+70*u)) * sin(y*PI), 1+b)
      if (i === 1) {
        const fall = wrap(v + time*(1.65+a))
        glow(c, milk, 514 + 39*u - 25*fall, 299+fall*94, 1.3, .49*sin(fall*PI), 5+a*8)
      }
    }
  }
  if (i === 1 || i === 3) {
    const [x,y] = water[i]
    c.lineWidth = 1
    c.strokeStyle = '#fff9cf'
    for (let j = 0; j < 5; j++) {
      const r = wrap(time*.34 + j/5)
      c.globalAlpha = .4 * sin(PI * r) ** 2
      c.beginPath()
      c.ellipse(x,y,15+r*94,2+r*10,0,.18+j*.18,2.97+j*.27)
      c.stroke()
    }
  }
  if (i === 2 || i === 3) {
    for (let j = 0; j < 100; j++) {
      const [u,v,a,b] = grains[j]
      const angle = 5*tau*u + time*.56 + travel*5
      let x = 311 + (32 + v * 145) * cos(angle)
      let y = 425 - 210 * u + sin(angle) * 41
      if (i === 3) {
        const [tx,ty] = antlers[j % antlers.length]
        const drift = .01 + (1-limit(travel*1.6 - b*.45)) ** 3
        x = tx + (a - .5)*14 + cos(angle)*drift*210
        y = ty + (b - .5)*12 + sin(angle)*drift*169
      }
      const bright = .5+.48*sin(a*16+time*2)
      glow(c,j%3===0 ? amber : blue,x,y,10*v+4,bright*.68)
      glow(c,milk,x,y,1.7+a*2,bright)
    }
  }
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = 1
}

const fore = new Path2D('M0 0 C6 -13 21 -13 29 -20 C27 -5 22 2 4 1 Q21 3 16 10 Q11 16 17 22 Q5 15 0 0')
const vein = new Path2D('M0 0 Q14 -3 27 -17 M0 0 Q13 4 12 12 M6 -2 Q16 0 22 -4 M0 -1 Q1 -10 6 -11')
function moth(ctx, x, y, time, size, tilt) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(tilt)
  ctx.scale(size,size)
  glow(ctx,blue,0,0,72,.66)
  glow(ctx,milk,0,0,32,.65)
  const beat = .32 + .68 * (.5 + .5 * cos(time*13 + .76*sin(time*6)))
  for (const sign of [-1,1]) {
    ctx.save()
    ctx.scale(sign*beat,1)
    ctx.rotate((beat-1)*.49)
    ctx.globalAlpha = .95
    ctx.fillStyle = '#acfff0'
    ctx.strokeStyle = '#fffbce'
    ctx.lineWidth = 1.1
    ctx.fill(fore)
    ctx.stroke(fore)
    ctx.stroke(vein)
    ctx.restore()
  }
  ctx.restore()
}

const path = [[0,.62,.624],[.065,.33,.61],[.135,.53,.35],[.19,.73,.39],
    [.265,.63,.65],[.35,.52,.46],[.408,.42,.31],[.486,.34,.62],
    [.54,.37,.53],[.6,.43,.56],[.638,.47,.43],[.72,.675,.32],
    [.78,.74,.36],[.82,.52,.32],[.9,.39,.436],[1,.5,.209]]
function flight(p, time) {
  let k = 1
  while (k < path.length - 1 && p > path[k][0]) k++
  const [pa,xa,ya] = path[k-1], [pb,xb,yb] = path[k]
  const r = limit((p - pa)/(pb - pa))
  const curve = r*r*(3-2*r)
  const arc = sin(PI*r)
  const x = xa + (xb-xa)*curve + cos(k*7)*arc*.074
  const y = ya + (yb-ya)*curve + sin(k*3)*arc*.125
  const tremor = 1 - limit((p-.95)*20)
  return [(x + sin(time*.89)*.021*tremor)*w, (y+(.023*sin(1.48*time)+.009*cos(time*3.1))*tremor)*h]
}

// The lights leave the hollow along a spiral. The same seeds return to the roots on reverse scroll.
function emergence(p, time, size) {
  const progress = limit((p - .523) / .157)
  if (!progress || progress === 1) return
  const rush = sin(PI * progress) ** 2
  const aim = limit((progress - .16) * 2.8)
  const cx = w * (.5 - .165 * (1 - aim) * Math.min(w / h,1))
  const cy = h * (.5 + .24 * (1 - aim))
  const reach = Math.hypot(w,h)
  sky.save()
  sky.translate(cx,cy)
  for (let j = 0; j < 125; j++) {
    const [a,b,u,v] = grains[j]
    const age = limit((progress - u*.32) * 1.6)
    const turn = b * tau + age * 1.34
    const distance = (.025 + a * .65) * reach * age ** 2
    const x = distance * cos(turn), y = distance * sin(turn) * .75
    const r = size * (1 + age*age*8) * v
    if (j%4 === 0) {
      moth(sky, x,y,time+v*3,(r*.22+.08)*rush,turn+PI/2)
    } else {
      sky.lineWidth = .6 + r*.32
      const trail = sky.createLinearGradient(.68*x,.68*y,x,y)
      trail.addColorStop(0, '#79ece100')
      trail.addColorStop(1, a < .5 ? '#fff2b5' : '#b2fff9')
      sky.strokeStyle = trail
      sky.globalAlpha = rush * (.35+v*.63)
      sky.beginPath()
      sky.moveTo(x,y)
      sky.quadraticCurveTo(x*.84+y*.056,y*.84-x*.056,x*.65+y*.09,y*.65-x*.09)
      sky.stroke()
      glow(sky,milk,x,y,r*2,rush)
    }
  }
  sky.restore()
}

export function illuminate(camera,time,p,dx,dy,heat,t) {
  const surge = sin(t * PI)
  scenery(camera,time,dx,dy,surge)
  sky.clearRect(0,0,w,h)
  const px = (dx + 1) * w / 2, py = (dy + 1) * h / 2
  const size = Math.min(1.45, .46 + w/3000)
  if (heat) {
    glow(sky, amber, px,py,220*size, .23*heat)
    glow(sky, milk, px,py,32*size, .39*heat)
  }
  for (let j=0; j<155; j++) {
    const [u,v,a,b] = grains[j]
    const z = .23 + a*a
    const x = w*wrap(u + .026*sin(time*.52 + b*17) - dx*z*.052 + (v-.5)*p*.53*z)
    const y = h*wrap(v - time*.019*z - dy*z*.037 - p*z*1.43 + .016*cos(b*7+time*.6))
    const catchLight = heat * Math.max(0, 1 - Math.hypot(x-px,y-py)/195)
    const shine = .5 + .5*sin(time*(1.3+v)+a*40)
    const radius = size * (1 + z*2.3 + catchLight*4)
    const strength = Math.min(1,.13+.84*shine**2+catchLight)
    const color = b < .31 ? blue : amber
    if (j<12) glow(sky,color,x,y,radius*13,.25*strength)
    else {
      glow(sky,color,x,y,radius*6.4,strength*.81)
      glow(sky,milk,x,y,radius*1.52,strength)
    }
  }
  if (pulse) {
    const age = time - pulse.at
    if (age >= 0 && age < 1.8) {
      for (let j=0; j<60; j++) {
        const [u,v,a,b] = grains[j]
        const r = (18+v*150)*(1-Math.exp(-age*2.6))
        glow(sky,j%2 ? amber : blue,pulse.x+cos(tau*u+age)*r,
          pulse.y+sin(tau*u+age)*r*.53 - age*a*72,2+b*6,(1-age/1.8)**1.5)
      }
    } else pulse = null
  }
  emergence(p,time,size)
  // A silk trail follows the same path in either scroll direction.
  const [x,y] = flight(p,time)
  const big = 1 + surge * 1.5
  for (let j=0;j<68;j++) {
    const f = j/68
    const [u,v,a,b] = grains[j]
    const [tx,ty] = flight(p-f*(.009 + surge*.025),time-f*1.45)
    glow(sky,b<.48 ? milk : blue,tx+(u-.5)*48*f*big,ty+(v-.5)*35*f*big,
      (2+5*a)*size*big,(1-f)*.9)
  }
  moth(sky,x,y,time,size*big*(1-.82*limit((p-.9)*10)),.27*sin(1.47*time)+dx*.26+surge*.74)
}
