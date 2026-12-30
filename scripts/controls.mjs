import assert from 'node:assert/strict'

export async function controls({send,evaluate,configure,metrics,hero}){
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
    const p=await center(selector)
    await down(...p);await up(...p)
  }
  async function layout(w,h=844){
    await metrics(true,w,h)
    const problems=await evaluate(`(async()=>{
      await new Promise(requestAnimationFrame)
      const problems=[]
      const nodes=['#stats','#modes','#actions','#weather','#race','#radar','#rise','#fall','#turbo','#joystick','#speedometer','#open']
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
  await click('#mute')
  check('mute',(await state()).audio.muted!==audio.muted)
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
  await click('#eye')
  check('hidden',(await state()).hudHidden&&await evaluate(`['header','footer','#race','#radar','#tools'].every(q=>getComputedStyle(document.querySelector(q)).visibility==='hidden')`))
  await down(99,636);await drag(50,601);await up(50,601)
  s=await state()
  check('restore',!s.hudHidden&&!s.axes.x&&s.turbo===2)
  s=await run('c.restart();c.teleport({s:72,speed:32,alt:3});c.advance(.4)')
  check('burstWake',s.wakeParticles>0&&s.burstParticles>0&&s.combo===1,{wake:s.wakeParticles,burst:s.burstParticles})
  s=await run('c.teleport({alt:12});c.advance(1)')
  check('wakeFade',!s.wakeParticles&&!s.burstParticles)
  await click('#restart')
  s=await state()
  check('restart',s.alt===6.5&&s.lapCount===1&&[s.s,s.speed,s.lateral,s.score,s.combo,s.ringIndex,s.turboCharge,s.lapTime].every(v=>v===0))
  await key('keyDown','KeyW');await key('keyDown','ArrowRight');s=await advance(.6)
  await key('keyUp','KeyW');await key('keyUp','ArrowRight')
  check('steering',s.roll<0&&s.s>0&&s.lateral>0&&s.fov>58)
  await key('keyDown','KeyS');const slower=await advance(.2);await key('keyUp','KeyS')
  check('braking',slower.speed<s.speed)
  const collision=await run('c.teleport({s:775,lateral:0,alt:20,speed:120});c.advance(.2)')
  const clear=await advance(1)
  check('bridge',collision.collision.count>0&&clear.s>810,{impact:collision.collision.impact,exit:clear.s})
  await run('c.restart()')
  await click('#modes [data-id=orbit]')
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
  check('orbit',orbit.mode==='orbit'&&!orbit.speed&&Math.abs(orbit.camera[0]-rotated.camera[0])>1&&radius(rotated)<radius(orbit)-1,{from:orbit.camera,to:rotated.camera,initial:radius(orbit),final:radius(rotated)})
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
  await touch('touchStart',[[145,360],[235,360]])
  await touch('touchMove',[[100,360],[280,360]])
  const pinched=await animate()
  await touch('touchEnd',[])
  await send('Emulation.setTouchEmulationEnabled',{enabled:false})
  check('pinch',radius(pinched)<radius(rotated)-.5,radius(pinched))
  await click('#modes [data-id=drive]')
  await click('#weather [data-id=rain]')
  check('rain',(await state()).weather==='rain')
  await click('#weather [data-id=dusk]')
  check('dusk',(await state()).weather==='dusk')
  await click('#weather [data-id=morning]')
  await click('#open')
  const scroll=await evaluate("document.querySelector('#panel').scrollHeight-document.querySelector('#panel').clientHeight")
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
  check('balanced',baseline.dpr===1.5&&baseline.drawCalls<=150&&baseline.triangles<=450000)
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
  await metrics(true)
  s=await run(`c.restart();for(let i=0;i<20;i++){
    const r=c.state().nextRing
    c.teleport({s:r.s-4,lateral:r.lateral,alt:r.alt,speed:25});c.advance(.32)
  }`)
  check('lap',s.lapCount===2&&s.score===21000&&s.records.laps===1&&s.armed.every(Boolean)&&
    await evaluate("!document.querySelector('#toast').hidden"),s.records)
  await click('#toast button')
  check('toastRestart',(await state()).score===0)
  await evaluate('window.beforeCityReload=true')
  await send('Page.reload',{ignoreCache:true})
  const deadline=Date.now()+90000
  while(Date.now()<deadline){
    try{if(await evaluate("!window.beforeCityReload&&!!window.__city&&__city.state().time===0&&document.querySelector('#fps').textContent==='--'"))break}catch{}
  }
  check('reload',await evaluate("!window.beforeCityReload&&!!window.__city"))
  const restored=await state()
  check('persistence',restored.records.bestLapMs===s.records.bestLapMs&&restored.records.highScore===21000&&restored.audio.muted)
  console.log('Controls passed',result.passed)
  return result
}
