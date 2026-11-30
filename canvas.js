export function surface(width, height) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(width))
  c.height = Math.max(1, Math.round(height))
  return c
}
export function stroke(ctx, points, color, weight) {
  if (!points.length) return
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.fillStyle = ctx.strokeStyle = color
  ctx.lineWidth = weight
  const first = points[0]
  ctx.beginPath()
  if (points.length === 1) {
    ctx.arc(first.x, first.y, weight / 2, 0, 2 * Math.PI)
    ctx.fill()
    return
  }
  ctx.moveTo(first.x, first.y)
  let last = first
  for (let i=1;i<points.length;i++) {
    const p=points[i]
    ctx.quadraticCurveTo(last.x, last.y, (last.x+p.x)/2, (last.y+p.y)/2)
    last = p
  }
  ctx.lineTo(last.x,last.y)
  ctx.stroke()
}
export function drawText(ctx, name, font, size, color) {
  if (!name.trim()) return
  ctx.font = size + 'px "' + font + '"'
  const m = ctx.measureText(name.trim())
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const fit = Math.min(1, 830 / Math.max(width,1), 275 / Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
  ctx.save()
  ctx.translate(500,200)
  ctx.scale(fit,fit)
  ctx.fillStyle = color
  ctx.fillText(name.trim(),(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)
  ctx.restore()
}
export function crop(source) {
  const w=source.width,h=source.height
  const pixels=source.getContext('2d').getImageData(0,0,w,h).data
  let left=w,right=-1,top=h,bottom=-1
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    if(pixels[(y*w+x)*4+3]) {
      left=Math.min(left,x);right=Math.max(right,x)
      top=Math.min(top,y);bottom=Math.max(bottom,y)
    }
  }
  if(right<0) throw Error('Add a visible signature before downloading.')
  const pad=Math.max(4,Math.ceil(Math.max(right-left,bottom-top)*0.035))
  const out=surface(right-left+1+pad*2,bottom-top+1+pad*2)
  out.getContext('2d').drawImage(source,left,top,right-left+1,bottom-top+1,pad,pad,right-left+1,bottom-top+1)
  return out
}
export function uploadedImage(img, remove) {
  const scale=Math.min(1,3000/Math.max(img.width,img.height))
  const c=surface(img.width*scale,img.height*scale), ctx=c.getContext('2d')
  ctx.drawImage(img,0,0,c.width,c.height)
  if(remove) {
    const data=ctx.getImageData(0,0,c.width,c.height), p=data.data
    // Estimate the paper from the perimeter, even when ink touches a corner.
    const channels=[[],[],[]]
    for(let n=0;n<32;n++) {
      const x=Math.round(n*(c.width-1)/31),y=Math.round(n*(c.height-1)/31)
      for(const offset of [x,(c.height-1)*c.width+x,y*c.width,(y+1)*c.width-1]){
        const i=offset*4
        if(p[i+3]>=240)for(let k=0;k<3;k++)channels[k].push(p[i+k])
      }
    }
    if(channels[0].length>=96){
      const [r,g,b]=channels.map(values=>values.sort((a,b)=>a-b)[values.length>>1])
      for(let i=0;i<p.length;i+=4){
        const d=Math.max(Math.abs(r-p[i]),Math.abs(g-p[i+1]),Math.abs(b-p[i+2]))
        p[i+3]*=Math.max(0,Math.min(1,(d-4)/28))
      }
    }
    ctx.putImageData(data,0,0)
  }
  return c
}
