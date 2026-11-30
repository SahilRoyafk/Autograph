import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const html=await readFile(new URL('./dist/index.html',import.meta.url))
const compressed=gzipSync(html)
const server=createServer((req,res)=>{
  if(req.url!=='/'){res.writeHead(204).end();return}
  res.writeHead(200,{'Content-Type':'text/html','Content-Encoding':'gzip','Content-Length':compressed.length})
  res.end(compressed)
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({deviceScaleFactor:2, viewport:{width:1200,height:900},acceptDownloads:true})
 const session=await page.context().newCDPSession(page)
 const requests=[],logs=[]
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push([r.method(),r.url()])})
 page.on('console',m=>logs.push(m.text()))
 await page.addInitScript(()=>{
   window.liveURLs=new Set()
   const make=URL.createObjectURL.bind(URL),release=URL.revokeObjectURL.bind(URL)
   URL.createObjectURL=blob=>{const url=make(blob);liveURLs.add(url);return url}
   URL.revokeObjectURL=url=>{liveURLs.delete(url);release(url)}
 })
 await session.send('Network.enable')
 await session.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:1250000,uploadThroughput:1250000})
 const origin='http://127.0.0.1:'+server.address().port+'/'
 await page.goto(origin)
 await page.waitForFunction(()=>document.querySelector('.download')?.disabled===false)
 console.log('Cold ready ms, 10 Mbps / 40 ms RTT',await page.evaluate(()=>Math.round(performance.now())))
 assert(await page.title()==='Autograph — Signature Studio')
 assert(await page.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').length===5))
 const shot=join(tmpdir(),'autograph-audit-desktop.png')
 await page.screenshot({path:shot,scale:'css'});console.log('Desktop screenshot',shot)
 const button=name=>page.getByRole('button',{name,exact:true})
 const canvas=page.locator('canvas')
 async function pixels(){return canvas.evaluate(c=>{
   const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   let l=c.width,r=-1,t=c.height,b=-1,solid=0,rgb=''
   for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=4*(y*c.width+x);if(p[i+3]){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);if(p[i+3]===255){solid++;rgb=p.slice(i,i+3).join(',')}}}
   return {width:r-l+1,height:b-t+1,solid,rgb,cx:(l+r+1-c.width)/2,cy:(t+b+1-c.height)/2}
 })}
 async function range(name,key){await page.getByRole('slider',{name}).focus();await page.keyboard.press(key)}
 const previews=new Set()
 for(const font of ['Allura','Cherish','Parisienne','Sacramento','Mrs Saint Delafield']){
   await page.locator('select').selectOption(font);previews.add(await canvas.evaluate(c=>c.toDataURL()))
   const p=await pixels();assert(Math.abs(p.cx)<4 && Math.abs(p.cy)<4)
 }
 assert.equal(previews.size,5)
 await page.getByLabel('Your name').fill('');assert(await button('Download PNG').isDisabled())
 await page.getByLabel('Your name').fill('Audit')
 await range('Font size','Home');const small=await pixels();await range('Font size','End');assert((await pixels()).width>small.width)
 await button('Use ink #203d69').click();assert.equal((await pixels()).rgb,'32,61,105')
 await button('Grid on').click();assert(await button('Grid off').isVisible())
 await button('Draw').click()
 const box=await canvas.boundingBox()
 assert.equal(await canvas.evaluate(c=>c.width),Math.round(await canvas.evaluate(c=>c.clientWidth)*2))
 async function line(y,type){
  for(const [event,x] of [['mousePressed',50],['mouseMoved',140],['mouseReleased',190]])await session.send('Input.dispatchMouseEvent',{type:event,x:box.x+x,y:box.y+y,pointerType:type,button:'left',buttons:event==='mouseReleased'?0:1,clickCount:1})
 }
 await range('Stroke width','Home');await line(70,'mouse');const thin=await pixels()
 await range('Stroke width','End');await button('Use ink #854355').click();await line(130,'pen');const thick=await pixels();assert(thick.solid>thin.solid+100);assert.equal(thick.rgb,'133,67,85')
 await button('Undo').click();const undone=await pixels();assert(Math.abs(undone.width-thin.width)<=2 && undone.height===thin.height && undone.solid===thin.solid)
 for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:850});await page.waitForTimeout(60)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const p=await pixels();assert(p.width>0)
 }
 await button('Clear').click()
 const rect=await canvas.boundingBox();await page.mouse.move(rect.x+60,rect.y+90);await page.mouse.down()
 const frames=await page.evaluate(async()=>{
   const c=document.querySelector('canvas'),r=c.getBoundingClientRect(),dt=[]
   let prev=0
   for(let i=0;i<181;i++){const now=await new Promise(requestAnimationFrame);if(prev)dt.push(now-prev);prev=now
    for(let j=0;j<4;j++)c.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,bubbles:true,clientX:r.x+40+(i*4+j)%400,clientY:r.y+90+30*Math.sin((i*4+j)/14)}))
   }
   return {fps:1000*dt.length/dt.reduce((a,b)=>a+b),p95:dt.sort((a,b)=>a-b)[Math.floor(dt.length*.95)]}
 })
 await page.mouse.up();assert((await pixels()).width>300);console.log('High-DPI active drawing frames',frames)
 await button('Upload').click()
 const input=page.locator('[type=file]')
 for(const [name,mimeType,buffer,expected] of [['bad.txt','text/plain',Buffer.from('bad'),'Choose a PNG'],['large.png','image/png',Buffer.alloc(10485761),'smaller than'],['fake.png','image/png',Buffer.from('GIF89a!'),'not a PNG']]){
   await input.setInputFiles({name,mimeType,buffer});await page.waitForFunction(t=>document.querySelector('[role=status]').textContent.includes(t),expected)
 }
 await page.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=200;c.height=100
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,200,100)
  ctx.fillStyle='#222';ctx.fillRect(0,0,1,1);ctx.fillStyle='#d5d5d5';ctx.fillRect(50,60,90,1)
  const blob=await new Promise(r=>c.toBlob(r));const dt=new DataTransfer();dt.items.add(new File([blob],'thin.png',{type:'image/png'}))
  document.querySelector('.paper').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))
 })
 await button('Download PNG').waitFor();await page.waitForFunction(()=>!document.querySelector('.download').disabled)
 const download=page.waitForEvent('download');await button('Download PNG').click()
 const stream=await (await download).createReadStream(),parts=[];for await(const p of stream)parts.push(p)
 const png=Buffer.concat(parts);console.log('Thin ink export dimensions',png.readUInt32BE(16),png.readUInt32BE(20));assert.equal(png.readUInt32BE(16),150);assert.equal(png.readUInt32BE(20),71)
 await page.getByRole('checkbox').uncheck();assert(await page.getByText('Auto-cropped · Original background').isVisible())
 await page.waitForFunction(()=>liveURLs.size===0)
 assert(requests.every(([method,url])=>method==='GET'&&url===origin))
 assert(await page.evaluate(()=>!sessionStorage.length&&!localStorage.length))
 assert(!logs.some(m=>m.includes('Audit')||m.includes('thin.png')))
 console.log('Observed HTTP requests',requests,'unreleased object URLs: 0')
}finally{await browser.close();server.close()}

