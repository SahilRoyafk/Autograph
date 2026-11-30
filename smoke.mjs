import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 const page=await browser.newPage({hasTouch:true})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(new URL('./dist/index.html',import.meta.url).href)
 const btn=n=>page.getByRole('button',{name:n,exact:true})
 async function png(){
  const done=page.waitForEvent('download');await btn('Download PNG').click();const dl=await done,stream=await (await dl).createReadStream(),parts=[]
  for await(const chunk of stream)parts.push(chunk)
  const data=Buffer.concat(parts)
  const result=await page.evaluate(async b=>{const img=new Image();img.src='data:image/png;base64,'+b;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const p=ctx.getImageData(0,0,c.width,c.height).data;let l=c.width,r=-1,t=c.height,d=-1;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(p[(y*c.width+x)*4+3]){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y)}return [l,c.width-1-r,t,c.height-1-d]},data.toString('base64'))
  assert(result[0]>0&&result.every(v=>v===result[0]));return data
 }
 await page.getByLabel('Your name').fill('Jordan Lee')
 for(const f of ['Cherish','Sacramento','Parisienne','Mrs Saint Delafield','Allura']){await page.locator('select').selectOption(f);await png()}
 await btn('Draw').click();const c=page.locator('canvas'),box=await c.boundingBox();await page.mouse.move(box.x+70,box.y+110);await page.mouse.down();await page.mouse.move(box.x+250,box.y+160,{steps:20});await page.mouse.up();const drawn=await png()
 await btn('Undo').click();assert(await btn('Download PNG').isDisabled())
 await page.setViewportSize({width:390,height:844});const mb=await c.boundingBox();const client=await page.context().newCDPSession(page)
 for(const [type,points] of [['touchStart',[{x:mb.x+50,y:mb.y+90}]],['touchMove',[{x:mb.x+120,y:mb.y+125}]],['touchEnd',[]]])await client.send('Input.dispatchTouchEvent',{type,touchPoints:points})
 await png();await btn('Clear').click();assert(await btn('Download PNG').isDisabled());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await btn('Upload').click();await page.locator('[type=file]').setInputFiles({name:'signature.png',mimeType:'image/png',buffer:drawn});await png()
 const jpg=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=200;c.height=100;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,200,100);x.fillStyle='black';x.fillRect(55,42,95,12);return c.toDataURL('image/jpeg').split(',')[1]})
 await page.locator('[type=file]').setInputFiles({name:'paper.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpg,'base64')});await page.waitForTimeout(150);const cropped=await png();assert(cropped.readUInt32BE(16)<140)
 assert.deepEqual(errors,[]);console.log('PASS: five typefaces, PNG alpha bounds, mouse/touch drawing, undo/clear, mobile layout, PNG/JPEG uploads and background removal')
}finally{await browser.close()}


