import React,{useState,useEffect,useLayoutEffect,useRef,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {ShieldCheck,PenTool,Type,Upload,SlidersHorizontal,Download,Scan,Undo2,Trash2,Check,ChevronDown,LockKeyhole,FileImage,Grid2X2,Plus} from 'lucide-react'
import {surface,stroke,drawText,crop,uploadedImage} from './canvas'
import brandInitial from './brand-a.svg'
import './style.css'

const fonts=['Allura','Sacramento','Parisienne','Cherish','Mrs Saint Delafield']
const colors=['#202122','#203d69','#3f6655','#854355','#785395']
const modes=[['Draw',PenTool],['Type',Type],['Upload',Upload]]
function App(){
  const [mode,setMode]=useState('Type'),[name,setName]=useState('Alex Morgan'),[font,setFont]=useState(fonts[0])
  const [size,setSize]=useState(146),[color,setColor]=useState(colors[0]),[weight,setWeight]=useState(4)
  const [image,setImage]=useState(null),[remove,setRemove]=useState(true),[grid,setGrid]=useState(true)
  const [message,report]=useState(''),[loaded,setLoaded]=useState(false),[count,setCount]=useState(0),[drag,setDrag]=useState(false)
  const canvas=useRef(), strokes=useRef([]), active=useRef(null), frame=useRef(0),input=useRef(),ticket=useRef(0)
  const bitmap=useMemo(()=>image && uploadedImage(image,remove),[image,remove])
  useEffect(()=>{Promise.all(fonts.map(f=>document.fonts.load('140px "'+f+'"'))).then(()=>setLoaded(true)).catch(()=>report('A signature font could not load. Reload to try again.'))},[])
  function render(ctx){
    if(mode==='Type')drawText(ctx,name,font,size,color)
    if(mode==='Draw')for(const s of strokes.current)stroke(ctx,s.points,s.color,s.weight)
    if(mode==='Upload' && bitmap){
      const scale=Math.min(850/bitmap.width,310/bitmap.height)
      ctx.drawImage(bitmap,(1000-bitmap.width*scale)/2,(400-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale)
    }
  }
  function paint(){
    const c=canvas.current
    if(!c)return
    const ratio=window.devicePixelRatio||1
    const w=Math.round(c.clientWidth*ratio),h=Math.round(c.clientHeight*ratio)
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    const ctx=c.getContext('2d')
    ctx.resetTransform();ctx.clearRect(0,0,w,h)
    const scale=Math.min(w/1000,h/400)
    ctx.setTransform(scale,0,0,scale,(w-1000*scale)/2,(h-400*scale)/2)
    render(ctx)
  }
  useLayoutEffect(()=>{paint();const ob=new ResizeObserver(paint);ob.observe(canvas.current);return ()=>{ob.disconnect();cancelAnimationFrame(frame.current);frame.current=0}},[mode,name,font,size,color,bitmap,loaded,count])
  function refresh(){if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;paint()})}
  function point(e){
    const r=canvas.current.getBoundingClientRect(),s=Math.min(r.width/1000,r.height/400)
    return {x:Math.max(0,Math.min(1000,(e.clientX-r.left-(r.width-1000*s)/2)/s)),y:Math.max(0,Math.min(400,(e.clientY-r.top-(r.height-400*s)/2)/s))}
  }
  function start(e){
    if(mode!=='Draw'||active.current!==null||e.button!==0)return
    e.currentTarget.setPointerCapture(e.pointerId);active.current=e.pointerId
    strokes.current.push({points:[point(e)],weight,color});setCount(strokes.current.length);refresh()
  }
  function move(e){if(active.current===e.pointerId && strokes.current.length){const samples=e.nativeEvent.getCoalescedEvents?.() || [];for(const sample of samples.length?samples:[e])strokes.current.at(-1).points.push(point(sample));refresh()}}
  function end(e){if(active.current===e.pointerId){active.current=null;refresh()}}
  async function upload(file){
    const id=++ticket.current
    report('')
    if(!file)return
    if(!['image/png','image/jpeg'].includes(file.type)){report('Choose a PNG or JPEG image.');return}
    if(file.size>10*1024*1024){report('Choose an image smaller than 10 MB.');return}
    const header=new Uint8Array(await file.slice(0,8).arrayBuffer())
    const png=[137,80,78,71,13,10,26,10].every((v,i)=>header[i]===v)
    const jpeg=header[0]===255 && header[1]===216 && header[2]===255
    if(id!==ticket.current)return
    if(!png && !jpeg){report('This file is not a PNG or JPEG image.');return}
    const url=URL.createObjectURL(file)
    try{const img=new Image();img.src=url;await img.decode();if(id===ticket.current)setImage(img)}
    catch{if(id===ticket.current)report('This image could not be opened. Try another file.')}
    finally{URL.revokeObjectURL(url)}
  }
  async function download(){
    try{
      let original=bitmap
      if(mode!=='Upload'){
        let left=0,top=0,right=1000,bottom=400
        if(mode==='Draw')for(const s of strokes.current)for(const p of s.points){left=Math.min(left,p.x-s.weight);right=Math.max(right,p.x+s.weight);top=Math.min(top,p.y-s.weight);bottom=Math.max(bottom,p.y+s.weight)}
        original=surface((right-left)*2,(bottom-top)*2);const ctx=original.getContext('2d');ctx.scale(2,2);ctx.translate(-left,-top);render(ctx)
      }
      const out=crop(original)
      const blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'))
      if(!blob)throw Error('PNG export failed. Please try again.')
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='autograph-signature.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);report('Your PNG is ready.')
    }catch(err){report(err.message)}
  }
  const empty=mode==='Type'?!name.trim():mode==='Draw'?!count:!image
  return <><header><div className="brand" role="img" aria-label="Autograph"><img src={brandInitial} alt=""/><span aria-hidden="true">utograph</span></div><span className="privacy"><i/>100% Private <b>·</b> No uploads</span></header><main>
    <div className="intro"><div className="eyebrow"><span/> SIGNATURE STUDIO</div><h1>Create your <em>signature.</em></h1><p>Your signature, your style. Create it in seconds.</p></div>
    <div className="workspace"><section className="editor"><div className="tabs" aria-label="Creation mode">{modes.map(([m,Icon])=><button key={m} aria-pressed={m===mode} className={m===mode?'selected':''} onClick={()=>{setMode(m);active.current=null;report('')}}><Icon size={17}/>{m}</button>)}</div>
    <div className={'paper '+(grid?'dots ':'')+(mode==='Draw'?'drawing':'')} onDragOver={e=>{if(mode==='Upload'){e.preventDefault();setDrag(true)}}} onDragLeave={()=>setDrag(false)} onDrop={e=>{if(mode==='Upload'){e.preventDefault();setDrag(false);upload(e.dataTransfer.files[0])}}}>
    <canvas ref={canvas} aria-label={mode==='Draw'?'Draw your signature':'Signature preview'} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}/>
    <span className="paperlabel"><span/> SIGNATURE CANVAS</span>
    {empty&&<div className="hint">{mode==='Upload'?<button onClick={()=>input.current.click()}><Upload/>{drag?'Drop image here':'Choose or drop an image'}</button>:mode==='Draw'?'Draw your signature here':'Enter your name to preview'}</div>}
    <span className="cross tl"/><span className="cross tr"/><span className="cross bl"/><span className="cross br"/></div>
    <div className="canvasfoot"><span><Scan size={15}/>Live preview</span><button aria-pressed={grid} onClick={()=>setGrid(!grid)}><Grid2X2 size={14}/>Grid {grid?'on':'off'}</button></div></section>
    <aside><h2><SlidersHorizontal size={18}/> Signature settings</h2><div className="settings">
    {mode==='Type'&&<><label>Your name<input value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label><label>Signature style<div className="select"><select value={font} onChange={e=>setFont(e.target.value)}>{fonts.map(f=><option key={f}>{f}</option>)}</select><ChevronDown size={15}/></div></label></>}
    {mode==='Upload'&&<><input hidden ref={input} type="file" accept="image/png,image/jpeg" onChange={e=>{upload(e.target.files[0]);e.target.value=''}}/><button className="action" onClick={()=>input.current.click()}><FileImage size={16}/>{image?'Replace image':'Choose image'}</button><small>PNG or JPEG · Up to 10 MB</small><label className="check"><input type="checkbox" checked={remove} onChange={e=>setRemove(e.target.checked)}/>Remove plain background</label></>}
    {mode!=='Upload'&&<><label><span className="rangehead">{mode==='Type'?'Font size':'Stroke width'}<small>{mode==='Type'?size:weight} px</small></span><input type="range" aria-label={mode==='Type'?'Font size':'Stroke width'} min={mode==='Type'?48:1} max={mode==='Type'?220:18} value={mode==='Type'?size:weight} onChange={e=>(mode==='Type'?setSize:setWeight)(+e.target.value)}/></label>
    <div><div className="fieldtitle">Ink color</div><div className="swatches">{colors.map(v=><button key={v} style={{background:v}} className={color===v?'chosen':''} aria-label={'Use ink '+v} aria-pressed={color===v} onClick={()=>setColor(v)}>{color===v&&<Check size={13}/>}</button>)}<label className="custom"><Plus size={14}/><input type="color" aria-label="Custom ink color" value={color} onChange={e=>setColor(e.target.value)}/></label></div></div></>}
    {mode==='Draw'&&<div className="actions"><button disabled={!count} onClick={()=>{active.current=null;strokes.current.pop();setCount(strokes.current.length)}}><Undo2/>Undo</button><button disabled={!count} onClick={()=>{active.current=null;strokes.current=[];setCount(0)}}><Trash2/>Clear</button></div>}
    </div><div className="export"><button className="download" disabled={empty||(mode==='Type'&&!loaded)} onClick={download}><Download size={17}/>Download PNG</button><small>{mode==='Upload' && !remove?'Auto-cropped · Original background':'Auto-cropped · Transparent background'}</small></div></aside></div>
    <div role="status" className="status">{message}</div></main><footer><span><ShieldCheck size={16}/>Made with privacy in mind.</span><span>Your signature never leaves your device.<LockKeyhole size={13}/></span></footer></>
}
createRoot(document.getElementById('root')).render(<App/>)

