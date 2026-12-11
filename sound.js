// A stream of filtered noise beneath short, spatialised glass and water voices.
let context, master, air, water, wind, lastBell = -1
let volume = 0, previous = 35, scene = 0
const notes = [587.33, 880, 659.26, 739.99, 1174.66]
const current = () => context.currentTime

function wash(source, frequency, amount, position) {
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  filter.Q.value = 0.72
  const gain = context.createGain()
  gain.gain.value = amount
  const pan = context.createStereoPanner()
  pan.pan.value = position
  source.connect(filter).connect(gain).connect(pan).connect(master)
  return gain.gain
}

function startForest() {
  context = new AudioContext()
  master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  const bed = context.createBuffer(2, context.sampleRate * 9, context.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = bed.getChannelData(c)
    for (let i = 0; i < data.length; i++) {
      const phase = 2 * Math.PI * i / data.length
      data[i] = (Math.random() * 2 - 1) * (.66 + .2 * Math.sin(phase * 3 + c) + .11 * Math.sin(phase * 7))
    }
  }
  const loop = context.createBufferSource()
  loop.buffer = bed
  loop.loop = true
  air = wash(loop, 235, .32, -.28)
  water = wash(loop, 2550, .1, .45)
  wind = wash(loop, 540, 0, 0)
  loop.start()
  function drip() {
    if (volume && !document.hidden && scene < 2) {
      const pitch = 710 + Math.random() * 440
      voice(pitch, pitch * 1.66, .032, .12, Math.random() - .4, current())
    }
    setTimeout(drip, 750 + Math.random() * 3200)
  }
  drip()
}

function voice(hz, end, peak, length, x, at) {
  const note = context.createOscillator()
  const envelope = context.createGain()
  const pan = context.createStereoPanner()
  pan.pan.value = x
  note.frequency.setValueAtTime(hz, at)
  note.frequency.exponentialRampToValueAtTime(end, at + length * .38)
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(peak, at + Math.min(.035, length * .08))
  envelope.gain.exponentialRampToValueAtTime(.00001, at + length)
  note.connect(envelope).connect(pan).connect(master)
  note.start(at)
  note.stop(at + length)
}

export function chime(x) {
  if (!volume || current() - lastBell < .12) return
  lastBell = current()
  const note = notes[scene]
  voice(note, note, .12, 2.5, x, lastBell)
  voice(note * 2.01, note * 2, .033, 1.75, x, lastBell + .05)
  voice(note * 1.5, note * 1.5, .05, 2, -x, lastBell + .24)
}

function balance(time) {
  water.setTargetAtTime([.1, .22, .016, .06, .008][scene], time, .48)
  air.setTargetAtTime([.31, .25, .16, .25, .38][scene], time, .55)
}

export function soundscape(index) {
  const direction = Math.sign(index - scene)
  scene = index
  if (!volume || !direction) return
  const time = current()
  wind.cancelScheduledValues(time)
  wind.setTargetAtTime(.68, time, .11)
  wind.setTargetAtTime(0, time + .24, .28)
  balance(time)
  const root = notes[index] / 4
  for (const [i, ratio] of [1, 1.5, 2, 3, 4].entries()) {
    voice(root * ratio, root * ratio, .11 - i * .018, 4.8 - i * .48,
      (i - 2) * direction * .35, time + .08 + (direction > 0 ? i : 4 - i) * .125)
  }
}

function mix(next) {
  if (next && !context) startForest()
  const unmuting = !volume && next
  volume = next
  if (volume) {
    previous = volume
    if (context.state === 'suspended') context.resume()
  }
  if (context) master.gain.setTargetAtTime(volume / 100, current(), .038)
  if (unmuting) {
    balance(current())
    chime(0)
  }
  document.body.classList.toggle('audible', !!volume)
  for (const control of document.querySelectorAll('.mute')) {
    control.setAttribute('aria-label', volume ? 'Mute sound' : 'Unmute sound')
    control.querySelector('span').textContent = volume ? 'Sound on' : 'Sound off'
  }
  for (const range of document.querySelectorAll('input[type=range]')) {
    range.value = volume
    range.style.setProperty('--fill', volume + '%')
  }
}
for (const btn of document.querySelectorAll('.mute')) {
  btn.onclick = () => mix(volume ? 0 : previous)
}
for (const range of document.querySelectorAll('input[type=range]')) {
  range.oninput = () => mix(range.valueAsNumber)
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) context?.suspend()
  else if (volume) context.resume()
})
