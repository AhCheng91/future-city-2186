import {imageStats} from './pixels.mjs'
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
// Sample the live controls even when capture mode has paused the render loop.
async function checkRingUI(state){
  const driving=state.mode==='drive'
  const ui=await evaluate(`(()=>{
    const el=id=>document.getElementById(id)
    const visible=id=>el(id).getClientRects().length>0&&getComputedStyle(el(id)).visibility==='visible'
    const radar=el('radar')
    return {passed:visible('passed'),combo:visible('combo'),timer:visible('timer'),fps:visible('fps'),
      ping:visible('comboPing'),count:el('passed').textContent,multiplier:el('combo').textContent,
      radar:visible('radar'),width:radar.width}
  })()`)
  assert.equal(ui.passed,driving)
  assert.equal(ui.combo,driving)
  assert.ok(ui.fps&&ui.timer&&ui.radar)
  assert.equal(ui.count,state.ringsPassed+'/24')
  assert.equal(ui.multiplier,'×'+state.combo)
  assert.equal(ui.ping,state.fx.ping.visible)
  assert.equal(state.ringsVisible,driving)
  assert.equal(state.radarRingsVisible,driving)
  assert.equal(state.ringHudVisible,driving)
  return ui
}
async function photo(name,code=''){
  const state=await configure(code)
  const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true})
  const png=Buffer.from(data,'base64')
  const file=name+'.png', width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  const {drawCalls,triangles,mode,weather,quality,effective,time}=state
  const {ringsVisible,radarRingsVisible,ringHudVisible}=state
  const rings={visible:ringsVisible,radar:radarRingsVisible,hud:ringHudVisible}
  const ui=await checkRingUI(state)
  const {s,lateral,speed,altitude,ringIndex,ringsPassed,nextRingDistance,combo,score,boost,turbo,turboCharge,
    biome,biomeName,biomeFrom,biomeTo,biomeMix,district,drawerOpen,hudHidden,burstParticles,wakeParticles,fov}=state
  const {afterburner,speedLine,shockAge,shockActive,shockCount,shockWaves,streaks,rimFlash,ping,exposurePulse}=state.fx
  const fx={afterburnerLength:afterburner.lengthScale,fov,speedLine,shockAge,shockActive,shockCount,shockWaves,streaks,
    rimFlash,pingVisible:ping.visible,turbo,boost,exposurePulse}
  assert.equal(state.fx.fov,fov)
  assert.equal(state.fx.boost,boost)
  assert.equal(state.fx.turbo,turbo)
  assert.equal(state.fx.afterburnerLength,turbo||boost?3:1)
  assert.ok(speedLine>=0&&speedLine<=1)
  assert.ok(!hudHidden&&weather==='morning'&&quality==='balanced'&&Object.values(effective).every(Boolean))
  let cinematic
  const cruising=name.includes('cruise')
  assert.equal(mode,cruising?'orbit':'drive')
  if(cruising){
    assert.ok(!shockActive&&shockAge===-1&&shockCount===0&&streaks===0&&!ping.visible)
    assert.ok(!rimFlash&&!exposurePulse&&!burstParticles&&!boost&&!combo&&!score&&!ringsPassed)
    assert.equal(ui.width,136)
    assert.equal(state.collision.count,0)
    assert.ok(state.cinematic?.active&&state.cinematic.clearance>=1.5)
    const {preset,index,elapsed,blend,clearance}=state.cinematic
    assert.ok(Number.isInteger(index)&&index>=0&&index<5)
    assert.equal(['skim','side','hero','aerial','orbit'][index],preset)
    assert.ok(elapsed>=.8&&blend===1)
    cinematic={preset,index,elapsed,blend,clearance}
  }
  const stats=imageStats(png,width,height,file)
  report.screenshots.push({file,width,height,fx,cinematic,stats,drawCalls,triangles,mode,weather,quality,effective,time,
    s,lateral,speed,altitude,ringIndex,ringsPassed,nextRingDistance,combo,score,boost,turbo,turboCharge,
    biome,biomeName,biomeFrom,biomeTo,biomeMix,district,drawerOpen,hudHidden,burstParticles,wakeParticles,fov,
    ringsVisible,radarRingsVisible,ringHudVisible,rings,volumePercent:state.audio.volumePercent})
  await writeFile(output+'/'+file,png)
  console.log(file,width,height,drawCalls+' calls',triangles+' tris',Date.now()-start+' ms',fx)
  assert.deepEqual([width,height],name.includes('landscape')?[1688,780]:name.includes('mobile')?[780,1688]:[1280,720])
  assert.ok(drawCalls>10&&drawCalls<=(name.includes('mobile')?130:140))
  assert.ok(triangles>1000&&triangles<=380000)
  assert.equal(drawerOpen,false)
  if(name.startsWith('01')){
    assert.equal(biome,'neon')
    assert.ok(s>=150&&s<=1000&&ringsPassed===0)
    assert.equal(ui.count,'0/24')
  }
  if(name.startsWith('02'))assert.equal(biome,'neon')
  if(name.startsWith('04'))assert.ok(biome==='neon'&&state.turbo>0&&fx.afterburnerLength===3&&fx.speedLine>.5&&fov>84)
  if(name.startsWith('05')){
    assert.ok(fx.shockActive&&fx.shockAge>=.08&&fx.shockAge<=.16&&fx.shockWaves===2&&fx.streaks>0)
    assert.ok(fx.rimFlash>0&&fx.pingVisible&&await evaluate("!document.querySelector('#comboPing').hidden"))
  }
  if(name.includes('solaris')){
    assert.equal(biome,'solaris')
    assert.ok(s>=state.circuitLength/2+200&&s<=state.circuitLength/2+950)
    assert.ok(drawCalls<=105)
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
  assert.equal(initial.ringsTotal,24)
  Object.assign(report,{circuitLength:initial.circuitLength,ringCount:initial.ringsTotal,biomeCount:initial.biomes.length,distinctBiomes:initial.biomes})
  if(!check){
    const pose=(s,alt,speed,lateral=0)=>hero+`;c.teleport({s:${s},alt:${alt},speed:${speed},lateral:${lateral}})`
    await photo('01-mobile-drive-neon-24rings-v322',pose(565,16.5,32,4.6))
    // Reframe the front shot along the canal, then lift the desert horizon above the gantry.
    await photo('02-mobile-cruise-norings-v322',hero+`;c.setMode('orbit')
      c.teleport({s:610,alt:14,lateral:3});c.setShot('hero');c.advance(1.2);c.setOrbit({theta:.29})`)
    await photo('03-mobile-cruise-solaris-v322',hero+`;c.setMode('orbit')
      c.teleport({s:2320,alt:23,lateral:-3});c.setShot('orbit');c.advance(6.65);c.setOrbit({phi:.215})`)
    await photo('04-mobile-turbo-afterburner-v322',pose(490,16,68,-1)+
      ';c.giveTurboCharge(100);c.triggerTurbo();c.advance(.38)')
    await photo('05-mobile-ring-shockwave-v322',hero+`;c.teleport({s:570})
      const r=c.state().nextRing
      c.teleport({s:r.s-.1,alt:r.alt+5.7,lateral:r.lateral+3.1,speed:12})
      c.advance(.1)`)
    await metrics(false)
    await photo('06-desktop-corridor-v322',pose(2695,33,34,1))
  }
  if(!quick){
    await metrics(true)
    const {controls}=await import('./controls.mjs')
    report.controls=await controls({send,evaluate,configure,metrics,hero,checkRingUI})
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
