import {createServer,get} from 'node:http'
import {mkdtemp,readFile,writeFile,rm,mkdir} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {extname,resolve} from 'node:path'
import {strict as assert} from 'node:assert'

const local='http:'+'//127.0.0.1'
const root=resolve('dist'), start=Date.now()
const report={screenshots:[],consoleErrors:0,pageExceptions:0,logErrors:0,failedRequests:0,externalRequests:0,issues:[],warnings:[]}
const quick=process.argv.includes('--quick'),check=process.argv.includes('--controls')
const output='screenshots'
await mkdir(output,{recursive:true})
const server=createServer(async(req,res)=>{
  const route=new URL(req.url,local).pathname
  if(route==='/favicon.ico'){res.writeHead(204);res.end();return}
  const file=resolve(root,'.'+(route==='/'?'/index.html':route))
  try{
    if(!file.startsWith(root+'/'))throw Error('outside build')
    const data=await readFile(file)
    res.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[extname(file)]||'application/octet-stream')
    res.end(data)
  }catch{res.writeHead(404);res.end()}
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const site=local+':'+server.address().port+'/?capture=1'
const profile=await mkdtemp('/tmp/city2186-')
const chrome=spawn('/usr/lib/chromium/chromium',[
  '--headless=new','--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars',
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
  '--disable-background-networking','--disable-sync','--disable-component-update','--disable-default-apps',
  '--no-default-browser-check','--no-first-run','--disable-extensions','--disable-breakpad',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  '--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1280,800','about:blank',
],{stdio:['ignore','ignore','pipe']})
const exit=once(chrome,'exit')
let socket, serial=0
const pending=new Map()
function issue(type,details){
  report[type]++
  report.issues.push({type,details})
  console.error(type,details)
}
function receive(e){
  const {id,result,error,method,params:p}=JSON.parse(e.data)
  if(id){
    const cb=pending.get(id)
    if(cb){pending.delete(id);clearTimeout(cb.timer);if(error)cb.reject(Error(error.message));else cb.resolve(result)}
    return
  }
  if(method==='Runtime.exceptionThrown')issue('pageExceptions',p.exceptionDetails.exception?.description||p.exceptionDetails.text)
  if(method==='Log.entryAdded'&&p.entry.level==='error')issue('logErrors',p.entry.text)
  if(method==='Runtime.consoleAPICalled'){
    const msg=p.args.map(v=>v.value||v.description).join(' ')
    if(p.type==='error')issue('consoleErrors',msg)
    if(p.type==='warning')report.warnings.push(msg)
  }
  if(method==='Network.loadingFailed')issue('failedRequests',p.errorText)
  if(method==='Network.requestWillBeSent'){
    const url=new URL(p.request.url)
    if(['http:','https:'].includes(url.protocol)&&url.hostname!=='127.0.0.1')issue('externalRequests',url.href)
  }
}
function send(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++serial
    const timer=setTimeout(()=>reject(Error(method+' timed out')),180000)
    pending.set(id,{resolve,reject,timer})
    socket.send(JSON.stringify({id,method,params}))
  })
}
async function evaluate(expression){
  const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
  return r.result.value
}
const metrics=(mobile,width=390,height=844)=>send('Emulation.setDeviceMetricsOverride',mobile?
  {width,height,deviceScaleFactor:2,mobile:true}:{width:1280,height:720,deviceScaleFactor:1,mobile:false})
const configure=async code=>evaluate(`(async()=>{const c=window.__city;c.pause(true);${code};await c.renderOnce();return c.state()})()`)
async function photo(name,code=''){
  const state=await configure(code)
  const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true})
  const png=Buffer.from(data,'base64')
  const file=name+'.png', width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  const {drawCalls,triangles,mode,weather,quality,effective,time}=state
  const {s,lateral,speed,altitude,ringIndex,ringsPassed,nextRingDistance,combo,score,boost,turbo,turboCharge,
    biome,biomeName,biomeFrom,biomeTo,biomeMix,district,drawerOpen,hudHidden,burstParticles,wakeParticles,fov}=state
  report.screenshots.push({file,width,height,drawCalls,triangles,mode,weather,quality,effective,time,
    s,lateral,speed,altitude,ringIndex,ringsPassed,nextRingDistance,combo,score,boost,turbo,turboCharge,
    biome,biomeName,biomeFrom,biomeTo,biomeMix,district,drawerOpen,hudHidden,burstParticles,wakeParticles,fov,
    volumePercent:state.audio.volumePercent})
  await writeFile(output+'/'+file,png)
  console.log(file,width,height,drawCalls+' calls',triangles+' tris',Date.now()-start+' ms')
  assert.deepEqual([width,height],name.includes('landscape')?[1688,780]:name.includes('mobile')?[780,1688]:[1280,720])
  assert.ok(drawCalls>10&&drawCalls<=(name.includes('mobile')?125:140))
  assert.ok(triangles>1000&&triangles<=380000)
  assert.equal(drawerOpen,name.includes('drawer'))
  if(name.includes('solaris')){
    assert.equal(biome,'solaris')
    assert.ok(s>=state.circuitLength/2+200&&s<=state.circuitLength/2+950)
    assert.ok(drawCalls<=105)
  }
  if(drawerOpen){
    assert.deepEqual(state.audio.volumePercent,{music:80,sfx:50})
    assert.ok(await evaluate(`[...document.querySelectorAll('#drawer input')].every(slider=>{
      const r=slider.getBoundingClientRect()
      return r.top>0&&r.bottom<innerHeight&&slider.nextElementSibling.value===slider.value+'%'
    })`))
  }
  if(report.issues.length)throw Error('Browser errors')
}
const hero="c.setQuality('balanced');c.setMode('drive');c.restart();c.setAllTechniques(true);c.setWeather('morning');c.setDrawer(false)"
try{
  const port=await new Promise((resolve,reject)=>{
    let log=''
    const timer=setTimeout(()=>reject(Error('Chromium startup timed out')),30000)
    chrome.stderr.on('data',buf=>{
      log=(log+buf).slice(-4096)
      const m=log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)
      if(m){clearTimeout(timer);resolve(m[1])}
    })
    chrome.once('exit',()=>{clearTimeout(timer);reject(Error('Chromium stopped'))})
  })
  const targets=await new Promise((resolve,reject)=>{
    get(local+':'+port+'/json',res=>{
      let raw=''
      res.on('data',chunk=>{raw+=chunk})
      res.on('end',()=>resolve(JSON.parse(raw)))
    }).on('error',reject)
  })
  socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl)
  await once(socket,'open')
  socket.onmessage=receive
  for(const domain of ['Runtime','Log','Network','Page'])await send(domain+'.enable')
  await metrics(true)
  await send('Page.navigate',{url:site})
  const deadline=Date.now()+180000
  while(!await evaluate("!!window.__city")){
    if(report.issues.length||Date.now()>deadline)throw Error('City initialization failed')
  }
  await evaluate('window.__city.whenReady()')
  report.renderer=await evaluate(`(()=>{const gl=document.querySelector('canvas').getContext('webgl2');const ext=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)})()`)
  console.log(report.renderer)
  const initial=await evaluate('__city.state()')
  Object.assign(report,{circuitLength:initial.circuitLength,ringCount:initial.ringsTotal,biomeCount:initial.biomes.length,distinctBiomes:initial.biomes})
  if(!check){
    const trial=hero+`;c.teleport({s:4,alt:4,speed:22});c.advance(3.25);
      c.teleport({s:237,lateral:-8,alt:38,speed:29});c.advance(2.5)`
    const pose=(s,alt,speed,lateral=0)=>trial+`;c.teleport({s:${s},alt:${alt},speed:${speed},lateral:${lateral}})`
    const wide=";c.setCameraPose('panorama')"
    await photo('01-mobile-neon-v31',pose(659,10,32))
    await photo('02-mobile-abyss-v31',pose(1618,10,30))
    await photo('03-mobile-solaris-v31',pose(2534,13.5,32)+wide)
    await photo('04-mobile-orbital-v31',pose(3798,48,38,-6)+wide)
    await photo('05-mobile-drawer-volumes-v31',pose(659,10,32)+';c.setDrawer(true)')
    await metrics(false)
    await photo('06-desktop-solaris-v31',pose(2612,16,30)+wide)
  }
  if(!quick){
    await metrics(true)
    const {controls}=await import('./controls.mjs')
    report.controls=await controls({send,evaluate,configure,metrics,hero})
  }
  assert.equal(report.issues.length,0)
}catch(err){
  process.exitCode=1
  report.failure=err.message
  console.error(err)
}finally{
  if(socket?.readyState===1) {
    socket.send(JSON.stringify({id:++serial,method:'Browser.close'}))
    socket.close()
  }else chrome.kill()
  const killer=setTimeout(()=>chrome.kill('SIGKILL'),6000)
  await exit
  clearTimeout(killer)
  for(const cb of pending.values())clearTimeout(cb.timer)
  server.close()
  await rm(profile,{recursive:true,force:true,maxRetries:4})
  report.elapsedMs=Date.now()-start
  if(!quick){
    const file=output+'/report.json'
    if(check){
      try{
        const original=JSON.parse(await readFile(file,'utf8'))
        original.controls=report.controls
        original.controlsRun={...report,screenshots:undefined,controls:undefined}
        await writeFile(file,JSON.stringify(original,null,2)+'\n')
      }catch{await writeFile(file,JSON.stringify(report,null,2)+'\n')}
    }else await writeFile(file,JSON.stringify(report,null,2)+'\n')
  }
  console.log('Errors:',report.issues.length,'Warnings:',report.warnings.length,'Time:',report.elapsedMs+' ms')
}
