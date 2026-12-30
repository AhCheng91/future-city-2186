import assert from 'node:assert/strict'
import {busGains,defaultVolumes,volumeKey} from '../src/pure/audioModel.js'
import {musicStates} from '../src/pure/musicModel.js'
import {cityLayout} from '../src/pure/cityLayout.js'
import {colliders,clearance,surfaceFloor} from '../src/pure/collision.js'
import {trackCoordinates} from '../src/pure/cinematic.js'
import {biomes,resolvePalette} from '../src/pure/biomes.js'

export async function controls({send,evaluate,configure,metrics,hero,checkRingUI}){
  const result={passed:0,checks:{},techniques:{}}
  function check(name,ok,details=true){
    console.log(name,details)
    assert.ok(ok,name+' '+JSON.stringify(details))
    result.checks[name]=details;result.passed++
  }
  const state=()=>evaluate('__city.state()')
  const run=code=>evaluate('(()=>{const c=__city;'+code+';return c.state()})()')
  const advance=t=>run('c.advance('+t+')')
  const mouse=(type,x,y,buttons=0)=>send('Input.dispatchMouseEvent',{type,x,y,buttons,button:'left',clickCount:1})
  const down=(x,y)=>mouse('mousePressed',x,y,1)
  const up=(x,y)=>mouse('mouseReleased',x,y)
  const drag=(x,y)=>mouse('mouseMoved',x,y,1)
  const key=(type,code)=>send('Input.dispatchKeyEvent',{type,code})
  const center=sel=>evaluate(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`)
  const click=async selector=>{
    await evaluate(`document.querySelector('${selector}').scrollIntoView({block:'nearest'})`)
    const p=await center(selector)
    await down(...p);await up(...p)
  }
  async function layout(w,h=844){
    await metrics(true,w,h)
    const problems=await evaluate(`(async()=>{
      await new Promise(requestAnimationFrame)
      const problems=[]
      const nodes=['#hudPill','#sound','#eye','#menu','#radar','#rise','#fall','#turbo','#joystick','#telemetry']
      for(const [i,id] of nodes.entries()){
        const el=document.querySelector(id),a=el.getBoundingClientRect()
        if(a.x<0||a.y<0||a.right>innerWidth+.1||a.bottom>innerHeight+.1||el.scrollWidth>el.clientWidth+1)problems.push([id,a.toJSON(),el.scrollWidth])
        for(const id2 of nodes.slice(0,i)){
          const b=document.querySelector(id2).getBoundingClientRect()
          if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)problems.push([id,id2])
        }
      }
      return problems
    })()`)
    check('layout'+w+'x'+h,!problems.length,problems)
  }
  await run(hero+';c.setHudHidden(false)')
  const fps=await evaluate("document.querySelector('#fps').textContent")
  check('initialFPS',fps==='--',fps)
  check('audioLazy',!(await state()).audio.unlocked)
  const minimal=await evaluate(`(()=>{
    const el=q=>document.querySelector(q),rect=q=>el(q).getBoundingClientRect()
    const ids=['#hudPill','#sound','#eye','#menu','#radar','#rise','#fall','#turbo','#joystick','#telemetry']
    const area=ids.reduce((n,q)=>n+rect(q).width*rect(q).height,0)/(innerWidth*innerHeight)
    const center=[]
    for(const node of document.querySelectorAll('#city *')){
      if(node.matches('#view,header,#actions,#tools')||node.closest('#tools,#radar,#joystick,#actions,#hudPill'))continue
      const r=node.getBoundingClientRect()
      if(r.width&&r.height&&getComputedStyle(node).visibility==='visible'&&r.bottom>innerHeight*.1&&r.top<innerHeight*.9&&
        r.right>innerWidth*.07&&r.left<innerWidth*.93)center.push(node.id)
    }
    return {area,center,top:rect('header').height,radar:rect('#radar').width,
      closed:el('#drawer').inert&&getComputedStyle(el('#drawer')).visibility==='hidden',
      telemetry:el('#telemetry').textContent,opacity:getComputedStyle(el('#joystick')).opacity,
      edge:rect('#tools').right>=innerWidth-16&&rect('#tools').width<=46&&rect('#radar').bottom<=innerHeight*.16,
      actions:el('#actions').children.length}
  })()`)
  check('hudMinimal',minimal.top<=44&&minimal.area<=.1&&minimal.closed&&!minimal.center.length&&minimal.actions===3&&
    minimal.edge&&minimal.radar<=72&&/^\d+ km\/h · \d+m$/.test(minimal.telemetry)&&+minimal.opacity<=.15,minimal)
  const home=await center('#joystick')
  for(const [x,y] of [[162,516],[117,625]]){
    await down(x,y)
    const anchor=await center('#joystick')
    await drag(x+33,y-42)
    const s=await advance(.5)
    await up(x+33,y-42)
    const end=await center('#joystick')
    check('stick'+x,Math.hypot(anchor[0]-x,anchor[1]-y)<1&&s.lateral>0&&s.speed>0&&s.roll<0&&
      end.every((v,i)=>v===home[i])&&(await state()).axes.x===0,{anchor,home,end,speed:s.speed,lateral:s.lateral})
  }
  const audio=(await state()).audio
  check('audioUnlock',audio.unlocked&&audio.contextState==='running',audio)
  await evaluate('new Promise(resolve=>setTimeout(resolve,850))')
  const music=(await state()).audio.music
  check('audioMusic',music.playing&&music.notes>audio.music.notes&&music.step>audio.music.step,music)
  for(const [id,label] of [['sfx','仅音效'],['mute','静音'],['all','全开']]){
    await click('#sound')
    const a=(await state()).audio
    check('cycle'+id,a.mode===id&&a.muted===(id==='mute')&&a.musicOn===(id==='all')&&
      a.sfxOn===(id!=='mute')&&await evaluate(`document.querySelector('#sound').dataset.mode==='${id}'&&
      document.querySelector('#sound').getAttribute('aria-label')==='♪ ${label}'&&
      [...document.querySelectorAll('#soundModes button')].every(b=>b.getAttribute('aria-pressed')===String(b.dataset.id==='${id}'))`))
  }
  await click('#menu')
  const drawer=await evaluate(`!document.querySelector('#drawer').inert&&
    document.querySelector('#menu').getAttribute('aria-expanded')==='true'&&
    ['modes','weather','restart','soundModes','switches','allOn','allOff','tiers','telemetryDetail'].every(id=>document.querySelector('#drawer #'+id))`)
  const sameMix=(a,b)=>Object.keys(b).every(k=>Math.abs(a[k]-b[k])<1e-5)
  const readSliders=()=>evaluate(`[...document.querySelectorAll('#drawer input[type=range]')].map(el=>{
    const r=el.getBoundingClientRect()
    return {kind:el.dataset.volume,n:el.valueAsNumber,text:el.nextElementSibling.value,
      label:el.getAttribute('aria-label'),aria:el.getAttribute('aria-valuetext'),
      x:r.x,y:r.y+r.height/2,w:r.width,h:r.height,accessible:!el.disabled&&r.bottom<innerHeight&&
        document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el}
  })`)
  const sliders=await readSliders()
  check('volumeDefaults',sliders.length===2&&sameMix(audio.volumes,defaultVolumes)&&
    sliders.every(v=>v.n===100*defaultVolumes[v.kind])&&sameMix(audio.gains,busGains('all')))
  const values={...defaultVolumes}
  for(const [i,{kind,n,x,y,w}] of sliders.entries()){
    const thumb=v=>x+8.5+(w-17)*v/100
    const end=thumb(i?71:32)
    await down(thumb(n),y)
    await drag(thumb(60),y)
    const mid=(await state()).audio
    await drag(end,y)
    const live=(await state()).audio
    await up(end,y)
    values[kind]=live.volumes[kind]
    check('drag'+kind,Math.abs(values[kind]-(i?.71:.32))<.02&&
      Math.abs(mid.volumes[kind]-.6)<.02&&mid.gains[kind]!==live.gains[kind]&&
      sameMix(live.gains,busGains('all',values))&&sameMix(live.volumes,values),live.volumes)
  }
  await evaluate('new Promise(resolve=>setTimeout(resolve,180))')
  const settled=(await state()).audio
  check('volumeSliders',sameMix(settled.liveGains,busGains('all',values))&&
    sameMix(await evaluate('JSON.parse(localStorage.getItem("'+volumeKey+'"))'),values),settled.liveGains)
  const matchesUI=(ui,a)=>ui.length===2&&ui.every(v=>v.n===Math.round(values[v.kind]*100)&&
    a.volumePercent[v.kind]===v.n&&v.text===v.n+'%'&&v.aria===v.text)
  const ui=await readSliders()
  check('volumeAccessibility',matchesUI(ui,settled)&&ui.every((v,i)=>v.accessible&&v.h>=40&&
    v.label.includes(i?'音效音量':'音乐音量')),ui)
  for(const id of ['sfx','mute','all']){
    await click('#sound')
    const a=(await state()).audio
    check('volumeMode'+id,a.mode===id&&sameMix(a.volumes,values)&&sameMix(a.gains,busGains(id,values))&&
      matchesUI(await readSliders(),a),a.gains)
  }
  const solo=(await run("c.setVolume('sfx',0)")).audio
  check('volumeIsolation',!solo.sfxOn&&solo.gains.sfx===0&&solo.gains.music===settled.gains.music)
  await run("c.setVolume('sfx',"+values.sfx+")")
  await click('#soundModes [data-id=sfx]')
  check('drawerSound',(await state()).soundMode==='sfx'&&await evaluate("document.querySelector('#sound').dataset.mode==='sfx'"))
  check('mute',(await run('c.setMuted(true)')).audio.muted)
  check('restoreSound',(await run('c.setMuted(false)')).soundMode==='sfx')
  check('soundModes',(await run("c.setSoundMode('all');c.setSoundMode('invalid')")).soundMode==='all')
  await down(9,400);await up(9,400)
  check('hudDrawer',drawer&&!(await state()).drawerOpen)
  await click('#menu');await click('#menu')
  check('menuToggle',!(await state()).drawerOpen)
  await click('#menu');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'})
  check('escape',!(await state()).drawerOpen)
  const morph={}
  for(const b of biomes){
    const audio=(await run('c.teleport({s:'+(b.start+400)+'})')).audio.music,m=musicStates[b.id]
    morph[b.id]=[audio.bpm,audio.cutoff,audio.arpOctave]
    assert.equal(audio.biome,b.id)
    assert.deepEqual(morph[b.id],[m.bpm,m.cutoff,m.arpOctave])
  }
  check('musicBiomeMorph',new Set(Object.values(morph).map(a=>a[0])).size===4,morph)
  for(const b of biomes){
    const left=await run('c.restart();c.teleport({s:'+(b.start-1)+',alt:6,speed:24})')
    const right=await advance(.1)
    const shift=Math.hypot(left.x-right.x,left.z-right.z)
    check('gate'+b.id,left.biome!==right.biome&&right.biome===b.id&&Math.abs(shift-2.4)<.01&&
      !left.biomeToast&&right.biomeToast?.text==='进入 · '+b.name&&right.speed===24&&
      left.biomeMix<.5&&right.biomeMix>.5&&right.biomeMix-left.biomeMix<.01,{shift,mix:right.biomeMix})
  }
  const before=await run('c.restart();c.teleport({s:1144,speed:30})')
  const after=await advance(.4)
  const start=resolvePalette('neon'),end=resolvePalette('abyss')
  check('biomeTransition',before.biome==='neon'&&after.biome==='abyss'&&before.biomeMix<.5&&after.biomeMix>.5&&
    after.biomeMix-before.biomeMix<.05&&after.palette.density>start.density&&after.palette.density<end.density,
    [before.biomeMix,after.biomeMix])
  const toast=await evaluate("!document.querySelector('#biomeToast').hidden&&document.querySelector('#biomeToast').textContent")
  const expired=await advance(2.9)
  check('biomeToast',!before.biomeToast&&after.biomeToast.visible&&toast==='进入 · 深海穹顶'&&
    !expired.biomeToast.visible&&await evaluate("document.querySelector('#biomeToast').hidden"),toast)
  check('radarBiomes',new Set(expired.radarColors).size===4&&expired.biomes.length===4&&
    await evaluate("document.querySelector('#radar').width===136"),expired.radarColors)
  check('orbitalDry',!(await run('c.teleport({s:3610,alt:2,speed:30});c.advance(.5)')).wakeParticles)
  check('solarisWake',(await run('c.teleport({s:2520,alt:2,speed:30});c.advance(.5)')).wakeParticles>0)
  await run('c.restart()')
  for(const [id,sign] of [['rise',1],['fall',-1]]){
    const p=await center('#'+id),before=await state()
    await down(...p);const s=await advance(.5);await up(...p)
    check(id,(s.alt-before.alt)*sign>1&&s.vy*sign>0,{alt:s.alt,vy:s.vy})
  }
  for(const code of ['Space','KeyE','ShiftLeft','ShiftRight','KeyQ']){
    const sign=['Space','KeyE'].includes(code)?1:-1
    await run('c.teleport({alt:22})')
    await key('keyDown',code);const s=await advance(.5);await key('keyUp',code)
    check(code,(s.alt-22)*sign>2,s.alt)
  }
  await run('c.restart()')
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3})
  const touch=(type,points)=>send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))})
  const rise=await center('#rise')
  await touch('touchStart',[[144,665],rise])
  await touch('touchMove',[[105,620],rise])
  let s=await advance(.55)
  await touch('touchEnd',[])
  check('multiTouch',s.lateral<0&&s.speed>0&&s.alt>8,{lateral:s.lateral,speed:s.speed,alt:s.alt})
  await send('Emulation.setTouchEmulationEnabled',{enabled:false})
  await click('#turbo')
  check('turboBlocked',!(await state()).turbo)
  await run('c.giveTurboCharge(75)')
  await click('#turbo')
  const boosted=await state()
  check('turbo',boosted.turbo===2&&boosted.speed>s.speed&&boosted.turboCharge===25,
    {speed:boosted.speed,charge:boosted.turboCharge,timer:boosted.turbo})
  for(const code of ['KeyB','KeyF']){
    await run('c.restart();c.giveTurboCharge(50)')
    await key('keyDown',code);s=await state();await key('keyUp',code)
    check(code,s.turbo===2&&s.turboCharge===0)
  }
  await click('#menu');await click('#eye')
  check('eyeHidden',(await state()).hudHidden&&!(await state()).drawerOpen&&await evaluate(`['header','#joystick','#telemetry','#drawer','#radar','#tools','#toast','#biomeToast','#comboPing'].every(q=>getComputedStyle(document.querySelector(q)).visibility==='hidden')`))
  await down(99,636);await drag(50,601);await up(50,601)
  s=await state()
  check('restore',!s.hudHidden&&!s.axes.x&&s.turbo===2)
  const route=await evaluate(`(()=>{
    const c=__city
    c.restart()
    const {ringsTotal}=c.state(),rings=[]
    for(let i=0;i<ringsTotal;i++){
      const r=c.state().nextRing
      rings.push(r)
      c.teleport({s:r.s})
    }
    return rings
  })()`)
  const zones=biomes.map(b=>route.filter(r=>r.biome===b.id).length)
  const tiers=['water','bridge','mid','high'].map(t=>route.filter(r=>r.tier===t).length)
  check('corridor24',route.length===24&&route.every((r,i)=>r.id===i)&&zones.every(n=>n===6)&&
    zones.reduce((a,b)=>a+b,0)===24&&tiers.every(n=>n>=4),
    {rings:route.length,zones,tiers})
  const idle=await run('c.restart()')
  const cruise=await run('c.teleport({speed:26,alt:54})')
  const fired=await run('c.giveTurboCharge(100);c.triggerTurbo()')
  const punch=await advance(.35)
  check('speedLines',idle.fx.speedLine===0&&punch.fx.speedLine>.5&&punch.fx.speedLine<=1,punch.fx.speedLine)
  await advance(1.75)
  await key('keyDown','KeyS')
  const coast=await advance(2.7)
  await key('keyUp','KeyS')
  const through=`c.restart();const r=c.state().nextRing;
    c.teleport({s:r.s-.1,lateral:r.lateral,alt:r.alt,speed:8});c.advance(1/60)`
  const hit=await run(through)
  check('afterburner',cruise.fx.afterburner.lengthScale===1&&fired.fx.afterburner.lengthScale===3&&
    hit.boost>0&&!hit.turbo&&hit.fx.afterburner.lengthScale===3,[cruise.fx.afterburner,fired.fx.afterburner,hit.fx.afterburner])
  check('fovPunch',idle.fov===58&&hit.fx.fovTarget===78&&punch.fx.fovTarget===86&&punch.fov>80&&
    coast.speed===0&&Math.abs(coast.fov-58)<.2,{boost:hit.fx.fovTarget,turbo:punch.fx.fovTarget,fov:punch.fov,settled:coast.fov})
  const readPing=()=>evaluate(`(()=>{
    const p=document.querySelector('#comboPing')
    return {hidden:p.hidden,text:p.textContent,width:p.getBoundingClientRect().width}
  })()`)
  const shown=await readPing()
  const during=(await advance(.12)).fx
  const faded=(await advance(.6)).fx
  check('shockwave',hit.fx.shockActive&&hit.fx.shockWaves===2&&hit.fx.shockCount===1&&hit.fx.streaks>=40&&
    hit.fx.rimFlash>0&&hit.fx.exposurePulse>0&&hit.fx.exposurePulse<=.1&&during.shockAge>=.08&&during.shockAge<=.16&&
    during.shockActive&&!faded.shockActive&&!faded.shockCount&&faded.shockAge===-1&&!faded.streaks&&
    !faded.rimFlash&&!faded.exposurePulse,during)
  await run(through)
  const expiredPing=await advance(1)
  const hidden=await readPing()
  check('comboPing',hit.fx.ping.visible&&!shown.hidden&&shown.width>0&&shown.text.includes('×1')&&
    shown.text.includes('BOOST')&&!faded.ping.visible&&!expiredPing.fx.ping.visible&&hidden.hidden&&!hidden.width,shown)
  const second=await run(`const r=c.state().nextRing;
    c.teleport({s:r.s-.5,lateral:r.lateral,alt:r.alt,speed:30});c.advance(.1)`)
  check('comboRefresh',second.combo===2&&second.fx.ping.visible&&second.fx.ping.text==='×2'&&(await readPing()).text==='×2BOOST')
  const replay=await run(through+';c.advance(.12)')
  check('fxReplay',JSON.stringify(replay.fx)===JSON.stringify(during))
  const overlap=await run(`c.restart();const r=c.state().nextRing;
    c.teleport({s:r.s-.1,lateral:r.lateral,alt:r.alt,speed:120})
    c.giveTurboCharge(50);c.triggerTurbo();c.advance(1/60)
    const second=c.state().nextRing
    c.teleport({s:second.s-.1,lateral:second.lateral,alt:second.alt,speed:120})
    c.advance(1/60)`)
  check('overlap',overlap.ringsPassed===2&&overlap.boost>0&&overlap.turbo>0&&overlap.fx.shockCount===2&&overlap.fx.streaks>72&&
    overlap.fx.afterburner.lengthScale===3&&overlap.fx.fovTarget===86,overlap.fx)
  const miss=await run(`c.restart();const r=c.state().nextRing;
    c.teleport({s:r.s-1,lateral:r.lateral,alt:r.alt+22,speed:30});c.advance(.1)`)
  check('missQuiet',miss.ringIndex===1&&!miss.fx.shockActive&&!miss.fx.streaks&&!miss.fx.ping.visible&&(await readPing()).hidden)
  s=await run(`c.restart();const r=c.state().nextRing;
    c.teleport({s:r.s-2,lateral:r.lateral,speed:32,alt:3});c.advance(.4)`)
  check('burstWake',s.wakeParticles>0&&s.burstParticles>0&&s.combo===1,{wake:s.wakeParticles,burst:s.burstParticles})
  s=await run('c.teleport({alt:35});c.advance(1)')
  check('wakeFade',!s.wakeParticles&&!s.burstParticles)
  await click('#menu');await click('#restart')
  s=await state()
  check('restart',s.alt===6.5&&s.lapCount===1&&[s.s,s.speed,s.lateral,s.score,s.combo,s.ringIndex,s.turboCharge,s.lapTime].every(v=>v===0))
  await key('keyDown','KeyW');await key('keyDown','ArrowRight');s=await advance(.6)
  await key('keyUp','KeyW');await key('keyUp','ArrowRight')
  check('steering',s.roll<0&&s.s>0&&s.lateral>0&&s.fov>58)
  await key('keyDown','KeyS');const slower=await advance(.2);await key('keyUp','KeyS')
  check('braking',slower.speed<s.speed)
  for(const speed of [72,96,120]){
    const fast=await run(`c.restart();const r=c.state().nextRing;c.teleport({s:r.s-4,alt:r.alt,lateral:r.lateral,speed:${speed}});
      c.giveTurboCharge(50);c.triggerTurbo();c.teleport({speed:${speed}});c.advance(.1)`)
    check('sweep'+speed,fast.s>route[0].s&&fast.speed>=speed&&fast.score===100&&fast.ringsPassed===1&&
      fast.burstParticles>0&&fast.turboCharge===25,{s:fast.s,speed:fast.speed,hits:fast.ringsPassed})
  }
  const seam=await run(`c.restart();const r=c.state().nextRing;
    c.teleport({s:-3,alt:r.alt,lateral:r.lateral,speed:120});c.giveTurboCharge(50);c.triggerTurbo();c.advance((r.s+7)/120)`)
  check('sweepSeam',seam.s>route[0].s&&seam.s<route[0].s+6&&seam.score===100&&seam.ringsPassed===1,seam.s)
  const rim=await run(`c.restart();const r=c.state().nextRing;
    c.teleport({s:r.s-20,lateral:r.lateral+12.5,alt:r.alt,speed:30});c.advance(.7)`)
  check('magnet',rim.lateral-route[0].lateral<=10.5&&rim.lateral-route[0].lateral>10&&rim.score===100&&Math.abs(rim.lateral-rim.x)<1e-8,rim.lateral)
  await run('c.restart()')
  const under=await run('c.teleport({s:775,lateral:0,alt:8,speed:60});c.advance(.8)')
  check('underpass',under.s>812&&under.collision.count===0)
  await run('c.restart()')
  const collision=await run('c.teleport({s:775,lateral:0,alt:20,speed:120});c.advance(.2)')
  const clear=await advance(1)
  check('bridge',collision.collision.count>0&&clear.s>810,{impact:collision.collision.impact,exit:clear.s})
  await run('c.restart()')
  await click('#menu');await click('#modes [data-id=orbit]');await click('.close')
  const orbit=await configure('')
  await down(115,300);await drag(240,330);await up(240,330)
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:222,y:310,deltaY:-300,deltaX:0})
  const animate=()=>evaluate(`(async()=>{
    await new Promise(requestAnimationFrame)
    __city.advance(.55)
    return __city.state()
  })()`)
  const rotated=await animate()
  const radius=o=>Math.hypot(o.camera[0]-o.x,o.camera[1]-o.alt,o.camera[2]-o.z)
  check('orbit',orbit.mode==='orbit'&&!orbit.speed&&rotated.s>orbit.s&&rotated.cinematic.hold>0&&Math.abs(orbit.camera[0]-rotated.camera[0])>1&&radius(rotated)<radius(orbit)-1,{from:orbit.camera,to:rotated.camera,initial:radius(orbit),final:radius(rotated)})
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
  await touch('touchStart',[[145,360],[235,360]])
  await touch('touchMove',[[100,360],[280,360]])
  const pinched=await animate()
  await touch('touchEnd',[])
  await send('Emulation.setTouchEmulationEnabled',{enabled:false})
  check('pinch',radius(pinched)<radius(rotated)-.5,radius(pinched))
  const shots=['skim','side','hero','aerial','orbit']
  const beginCruise="c.restart();c.setMode('orbit')"
  const safe=o=>o.cinematic.clearance>=1.5&&o.cinematic.minClearance>=1.5&&o.collision.count===0
  const quiet=o=>!o.fx.shockActive&&o.fx.shockAge===-1&&o.fx.shockCount===0&&o.fx.streaks===0&&
    !o.fx.ping.visible&&o.fx.rimFlash===0&&o.fx.exposurePulse===0&&o.burstParticles===0&&o.boost===0
  const noRings=o=>o.mode==='orbit'&&o.ringsVisible===false&&o.radarRingsVisible===false&&
    o.ringHudVisible===false&&o.combo===0&&o.comboTimer===0&&quiet(o)
  const pristine=o=>o.ringsPassed===0&&o.score===0&&o.ringIndex===0&&o.lapCount===1&&
    o.turboCharge===0&&o.armed.length===24&&o.armed.every(Boolean)
  const startFilm=await run(beginCruise)
  await checkRingUI(startFilm)
  const touring=await advance(16)
  const filmUI=await checkRingUI(touring)
  const readRadar=()=>evaluate(`(()=>{
    const c=document.querySelector('#radar')
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let drawn=0,gold=0
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]>0)drawn++
      if(pixels[i]>240&&pixels[i+1]>175&&pixels[i+2]<150&&pixels[i+3]>80)gold++
    }
    return {drawn,gold}
  })()`)
  const radarPixels=await readRadar()
  check('cruiseNoRings',noRings(startFilm)&&noRings(touring)&&pristine(touring)&&safe(touring)&&
    touring.s>route[2].s&&filmUI.width===136&&radarPixels.drawn>0&&radarPixels.gold===0,
    {s:touring.s,score:touring.score,ui:filmUI,radarPixels})
  const back=await run("c.setMode('drive')")
  const driveUI=await checkRingUI(back)
  assert.ok((await readRadar()).gold>0)
  const restoredHit=await run(`const r=c.state().nextRing
    c.teleport({s:r.s-.5,lateral:r.lateral,alt:r.alt,speed:30});c.advance(.1)`)
  await checkRingUI(restoredHit)
  const clean=await run("c.setMode('orbit')")
  await checkRingUI(clean)
  const again=await run("c.advance(7);c.setMode('drive')")
  await checkRingUI(again)
  const savedProgress=o=>o.score===100&&o.ringsPassed===1&&o.lapCount===1&&o.turboCharge===25&&
    o.armed.every((v,i)=>v===(i!==back.ringIndex))
  const aimed=o=>o.mode==='drive'&&o.ringIndex===route.find(r=>r.s>o.s).id
  check('cruiseRestore',aimed(back)&&driveUI.count==='0/24'&&back.ringsPassed===0&&
    savedProgress(restoredHit)&&restoredHit.combo===1&&restoredHit.fx.shockCount===1&&
    restoredHit.fx.streaks>0&&restoredHit.fx.ping.visible&&noRings(clean)&&savedProgress(clean)&&
    aimed(again)&&quiet(again)&&again.combo===0&&savedProgress(again),
    {next:back.ringIndex,ui:driveUI,score:again.score,streaks:restoredHit.fx.streaks,after:again.ringIndex})
  const initial=await run(beginCruise)
  const film=await advance(6)
  check('cinematic',film.cinematic.active&&film.s>initial.s+140&&film.speed>=28&&film.speed<=46&&
    noRings(film)&&pristine(film)&&safe(film)&&film.fx.fov===film.fov&&
    !await evaluate('__city.triggerTurbo()'),{s:film.s,speed:film.speed,hits:film.ringsPassed,...film.cinematic})
  let current=film
  const sequence=[film.cinematic.preset]
  for(let i=1;i<=5;i++){
    const d=current.cinematic
    const transition=await advance(d.duration-d.elapsed+.3)
    assert.ok(safe(transition)&&transition.cinematic.blend>0&&transition.cinematic.blend<1)
    assert.equal(transition.cinematic.preset,shots[i%5])
    current=await advance(2)
    assert.ok(safe(current)&&current.cinematic.blend===1)
    sequence.push(current.cinematic.preset)
  }
  check('cinematicCycle',current.cinematic.cycles>=5&&new Set(sequence).size===5,
    {sequence,cycles:current.cinematic.cycles,minimum:current.cinematic.minClearance})
  await down(120,320);await drag(235,365);await up(235,365)
  const held=(await state()).cinematic
  const manual=await advance(3)
  const released=await advance(5)
  const resumedShot=await advance(held.duration+.5)
  const next=await run('c.nextShot()')
  await down(136,321);await up(136,321)
  const tapped=await state()
  check('cinematicDrag',held.hold>=6&&held.hold<=8&&manual.cinematic.preset===held.preset&&
    manual.cinematic.elapsed===held.elapsed&&manual.s>current.s&&manual.cinematic.hold<held.hold&&
    released.cinematic.hold===0&&released.cinematic.elapsed>held.elapsed&&
    resumedShot.cinematic.index===(held.index+1)%5&&next.cinematic.index===(held.index+2)%5&&
    tapped.cinematic.index===(held.index+3)%5&&tapped.cinematic.blend===0&&safe(tapped),
    {hold:held.hold,resumed:resumedShot.cinematic.preset,next:next.cinematic.preset,tap:tapped.cinematic.preset})
  const clearShot=await run(beginCruise+';c.advance(30)')
  const [x,y,z]=clearShot.camera
  const coord=trackCoordinates({x,z})
  const nearest=Math.min(...colliders(cityLayout()).map(b=>clearance({x,y,z},b)))
  check('cinematicClear',safe(clearShot)&&noRings(clearShot)&&clearShot.camera.every(Number.isFinite)&&nearest>=2&&
    Math.abs(nearest-clearShot.cinematic.clearance)<1e-6&&y>=surfaceFloor(coord.s,coord.lateral)+.8,
    {nearest,minimum:clearShot.cinematic.minClearance,point:clearShot.camera,collisions:clearShot.collision.count})
  const fixed=await run("c.setShot('side');c.setShot('invalid')")
  const indexed=await run('c.setOrbit({theta:.2,phi:.3,radius:11});c.setShot(2);c.setShot(-1)')
  const replayFilm=await run(beginCruise+';c.advance(2);c.advance(4)')
  check('cinematicReplay',fixed.cinematic.preset==='side'&&indexed.cinematic.preset==='hero'&&
    [fixed,indexed].every(o=>o.cinematic.elapsed===0&&o.cinematic.blend===1&&!o.cinematic.hold)&&
    JSON.stringify(replayFilm.camera)===JSON.stringify(film.camera)&&replayFilm.s===film.s&&
    JSON.stringify(replayFilm.cinematic)===JSON.stringify(film.cinematic))
  await click('#menu');await click('#modes [data-id=drive]')
  await click('#weather [data-id=rain]')
  check('rain',(await state()).weather==='rain')
  await click('#weather [data-id=dusk]')
  check('dusk',(await state()).weather==='dusk')
  await click('#weather [data-id=morning]')
  await click('#switches [data-id=volumetric]')
  check('switchClick',!(await state()).toggles.volumetric)
  await click('#switches [data-id=volumetric]')
  const scroll=await evaluate("document.querySelector('#drawer').scrollHeight-document.querySelector('#drawer').clientHeight")
  check('drawer',(await state()).drawerOpen&&scroll<=1,scroll)
  await click('#tiers [data-id=low]')
  s=await configure('')
  check('low',s.dpr===1&&!s.effective.planarReflection&&await evaluate("document.querySelector('[data-id=planarReflection]').disabled"))
  await click('#tiers [data-id=ultra]')
  s=await configure('')
  check('ultra',s.dpr===2&&s.effective.planarReflection)
  await click('#tiers [data-id=balanced]')
  await click('#allOff');check('allOff',Object.values((await state()).toggles).every(v=>!v))
  await click('#allOn');await click('.close')
  check('allOn',!(await state()).drawerOpen&&Object.values((await state()).toggles).every(Boolean))
  const baseline=await configure(hero)
  check('balanced',baseline.dpr===1.5&&baseline.drawCalls<=150&&baseline.triangles<=450000,[baseline.dpr,baseline.drawCalls,baseline.triangles])
  await evaluate(`window.readPixels=()=>{
    const el=document.querySelector('#view'),gl=el.getContext('webgl2')
    const p=new Uint8Array(el.width*el.height*4)
    gl.readPixels(0,0,el.width,el.height,gl.RGBA,gl.UNSIGNED_BYTE,p)
    return p
  };window.original=readPixels();true`)
  for(const k of Object.keys(baseline.toggles)){
    await configure("c.setAllTechniques(true);c.setTechnique('"+k+"',false)")
    const change=await evaluate(`(()=>{
      const p=readPixels(),a=original
      let sum=0,changed=0,max=0
      for(let i=0;i<a.length;i+=4){
        const d=(Math.abs(a[i]-p[i])+Math.abs(a[i+1]-p[i+1])+Math.abs(a[i+2]-p[i+2]))/3
        sum+=d;if(d>8)changed++;max=Math.max(max,d)
      }
      return {mean:sum*4/a.length,percent:changed*400/a.length,max}
    })()`)
    result.techniques[k]=change
    check(k,change.mean>.1&&change.max>20,change)
  }
  await run(hero)
  for(const w of [360,390,430])await layout(w)
  await layout(844,390)
  await click('#menu')
  await click('#tiers [data-id=low]')
  await click('#allOff')
  const landscape=await state()
  check('landscapeDrawer',landscape.quality==='low'&&Object.values(landscape.toggles).every(v=>!v)&&await evaluate(`(()=>{
    const d=document.querySelector('#drawer'),r=d.getBoundingClientRect()
    d.scrollTop=d.scrollHeight
    return r.top>=0&&r.bottom<=innerHeight&&d.scrollHeight>d.clientHeight&&d.scrollTop>0&&
      Math.abs(d.scrollHeight-d.scrollTop-d.clientHeight)<=1&&document.querySelector('#telemetryDetail').getBoundingClientRect().bottom<=r.bottom
  })()`))
  await click('#menu')
  await run("c.setAllTechniques(true);c.setQuality('balanced')")
  await metrics(true)
  s=await run(`c.restart();for(let i=0;i<c.state().ringsTotal;i++){
    const r=c.state().nextRing
    c.teleport({s:r.s-4,lateral:r.lateral,alt:r.alt,speed:25});c.advance(.32)
  }`)
  check('lap',s.lapCount===2&&s.score===30000&&s.records.laps===1&&s.armed.every(Boolean)&&
    await evaluate("!document.querySelector('#toast').hidden"),s.records)
  await click('#toast button')
  check('toastRestart',(await state()).score===0)
  await run("c.setSoundMode('mute')")
  await evaluate('window.beforeCityReload=true')
  await send('Page.reload',{ignoreCache:true})
  const deadline=Date.now()+90000
  while(Date.now()<deadline){
    try{if(await evaluate("!window.beforeCityReload&&!!window.__city&&__city.state().time===0&&document.querySelector('#fps').textContent==='--'"))break}catch{}
  }
  check('reload',await evaluate("!window.beforeCityReload&&!!window.__city"))
  const restored=await state()
  check('persistence',restored.records.bestLapMs===s.records.bestLapMs&&restored.records.highScore===30000&&restored.audio.muted)
  await click('#menu')
  const reloadedUI=await readSliders()
  await click('#sound')
  const resumed=(await state()).audio
  check('volumePersistence',restored.audio.muted&&sameMix(restored.audio.gains,busGains('mute'))&&
    matchesUI(reloadedUI,restored.audio)&&sameMix(restored.audio.volumes,values)&&
    sameMix(resumed.gains,busGains('all',values)),resumed.volumes)
  await evaluate('new Promise(resolve=>setTimeout(resolve,220))')
  const restoredNodes=(await state()).audio
  check('volumeNodesAfterReload',restoredNodes.unlocked&&sameMix(restoredNodes.liveGains,busGains('all',values)),restoredNodes.liveGains)
  const full=await run(beginCruise+';c.advance(126)')
  const wrapped=await advance(2)
  assert.ok(wrapped.s<route[0].s&&safe(wrapped)&&pristine(wrapped)&&noRings(wrapped))
  check('cinematicLap',noRings(full)&&pristine(full)&&full.cinematic.cycles>=10&&safe(full)&&full.s>route.at(-1).s,
    {s:full.s,score:full.score,hits:full.ringsPassed,lapCount:full.lapCount,lapTime:full.lastLap,collisions:full.collision.count,
      minimum:full.cinematic.minClearance,cycles:full.cinematic.cycles})
  console.log('Controls passed',result.passed)
  return result
}
