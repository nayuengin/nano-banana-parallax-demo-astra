import assert from 'node:assert/strict'
import { chromium, webkit } from '../../vendor-demolab/skills/nano-banana-parallax/scripts/node_modules/playwright/index.mjs'
import fs from 'node:fs/promises'
const url = process.env.SITE || 'http://127.0.0.1:8279/'
const folder = '.build/' + (process.argv[2] ?? 'walk')
await fs.mkdir(folder,{recursive:true})
const errors = []
const browser = await (process.argv.includes('webkit') ? webkit : chromium).launch()
async function open(mobile, still=false) {
  const page = await browser.newPage({ viewport:mobile ? {width:390,height:844}:{width:1366,height:768},isMobile:mobile,hasTouch:mobile,reducedMotion:still?'reduce':'no-preference' })
  page.setDefaultTimeout(13000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(!r.ok() && r.status()!==304) errors.push([r.url(),r.status()])})
  await page.addInitScript(()=>{
    window.stats={peak:0,blank:0,frames:0,notes:0,context:0,vol:[],gaps:[]}
    const Base = window.AudioContext
    window.AudioContext = class extends Base {
      constructor(...args){super(...args); stats.context++; window.audio=this}
      createOscillator(){stats.notes++;return super.createOscillator()}
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (to,...a) {
      if (to instanceof AudioDestinationNode) {
        const analyser=this.context.createAnalyser()
        connect.call(this,analyser)
        window.meter=analyser
      }
      return connect.call(this,to,...a)
    }
    function measure(now) {
      if (document.querySelector('#stage-loader')?.hidden) {
        const visible=[...document.images].filter(img=>img.matches('.world>img,.wipe') && !img.closest('[hidden]'))
        stats.frames++
        stats.peak=Math.max(stats.peak,visible.length)
        if (visible.some(img=>!img.naturalWidth) || !visible.length) stats.blank++
        if(stats.last) stats.gaps.push(now-stats.last)
        stats.last=now
        if(window.meter) {
          const data=new Float32Array(meter.fftSize)
          meter.getFloatTimeDomainData(data)
          stats.vol.push(Math.max(...data))
        }
      }
      requestAnimationFrame(measure)
    }
    requestAnimationFrame(measure)
  })
  await page.goto(url)
  await page.locator('#stage-loader').waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>stats.context),0)
  return page
}
async function report(page) {
  const s=await page.evaluate(()=>stats)
  console.log({maxLayers:s.peak,empty:s.blank,frames:s.frames,medianMS:s.gaps.sort((a,b)=>a-b)[Math.floor(s.gaps.length/2)],audioPeak:Math.max(...s.vol),notes:s.notes,errors})
  assert.ok(s.peak<=6)
  assert.equal(s.blank,0)
  assert.deepEqual(errors,[])
}
try {
 const page=await open(false)
 const shot = tag=> page.screenshot({path:folder+'/'+tag+'.png',timeout:20000})
 await page.mouse.move(334,514)
 await page.mouse.click(331,515)
 await page.locator('.entry .mute').click()
 await page.locator('.entry input').focus()
 await page.keyboard.press('ArrowRight')
 await shot('pointer')
 assert.equal(await page.locator('.entry input').inputValue(),'36')
 await page.locator('.entry .action').click()
 await page.waitForTimeout(3040)
 await shot('entered')
 await page.locator('#spring .next').waitFor({state:'visible'})
 await page.locator('#settings').click()
 await shot('sound')
 assert.equal(await page.locator('dialog input[type=range]').inputValue(),'36')
 assert.ok(await page.evaluate(()=>Math.max(...stats.vol)>.001 && stats.notes>=8))
 await page.locator('dialog .mute').click()
 await page.waitForTimeout(660)
 assert.ok(await page.evaluate(()=>stats.vol.at(-1)<.001))
 await page.keyboard.press('Escape')
 for (let i=0;i<9;i++) { await page.mouse.wheel(0,575); await page.waitForTimeout(285) }
 await page.waitForTimeout(500)
 await shot('last')
 assert.ok(await page.locator('#dawn .action').isVisible())
 await page.mouse.wheel(0,-1830)
 await page.waitForTimeout(870)
 await shot('back')
 await page.keyboard.press('Home')
 await page.waitForTimeout(850)
 assert.ok(await page.locator('.entry .action').isVisible())
 await report(page)
 await page.close()
 const phone=await open(true,true)
 await phone.locator('.entry .action').tap()
 await phone.locator('#spring .next').tap()
 await phone.locator('#hollow .next').tap()
 await phone.locator('#ford .next').tap()
 await phone.locator('#dawn .action').tap()
 await phone.locator('.entry .action').waitFor({state:'visible'})
 assert.equal(await phone.evaluate(()=>stats.context),0)
 await report(phone)
 await phone.close()
} finally {await browser.close()}
