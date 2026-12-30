import assert from 'node:assert/strict'

export async function controls({send,evaluate,configure,metrics,hero}){
  const state=()=>evaluate('__city.state()')
  // Use real browser frames and input events. No timing assumptions.
  const advance=(frames=3)=>evaluate(`(async()=>{
    __city.pause(false);
    for(let i=0;i<${frames};i++)await new Promise(requestAnimationFrame);
    __city.pause(true);return __city.state()
  })()`)
  const mouse=(type,x,y,buttons=0)=>send('Input.dispatchMouseEvent',{type,x,y,buttons,button:'left',clickCount:1})
  const click=async selector=>{
    const {x,y}=await evaluate(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
    await mouse('mousePressed',x,y,1);await mouse('mouseReleased',x,y)
  }
  const bounds=()=>evaluate(`(()=>{
    const rect=q=>document.querySelector(q).getBoundingClientRect()
    const bad=Array.from(document.querySelectorAll('header button,aside button,#stats')).filter(e=>{
      const r=e.getBoundingClientRect()
      return e.scrollWidth>e.clientWidth+1 || r.x<0 || r.right>innerWidth || r.bottom>innerHeight
    }).map(e=>e.textContent)
    const a=rect('#stats'), b=rect('#modes')
    return {bad,gap:b.x-a.right,scroll:document.querySelector('#panel').scrollHeight-rect('#panel').height}
  })()`)
  await click('#open')
  assert.ok((await state()).drawerOpen)
  for(const w of [360,390,430]){
    await metrics(true,w)
    const layout=await bounds()
    console.log('layout',w,layout)
    assert.ok(layout.gap>=0&&layout.bad.length===0&&layout.scroll<=1)
  }
  await metrics(true)
  await click('#tiers [data-id=low]')
  let s=await configure('')
  assert.equal(s.dpr,1);assert.equal(s.effective.planarReflection,false)
  assert.ok(await evaluate("document.querySelector('[data-id=planarReflection]').disabled"))
  console.log('low',s.dpr,s.drawCalls,s.triangles)
  await click('#tiers [data-id=ultra]')
  s=await configure('')
  assert.equal(s.dpr,2);assert.equal(s.effective.planarReflection,true)
  console.log('ultra',s.dpr,s.drawCalls,s.triangles)
  await click('#tiers [data-id=balanced]')
  await click('#allOff');assert.ok(Object.values((await state()).toggles).every(v=>!v))
  await click('#allOn');await click('.close')
  assert.equal((await state()).drawerOpen,false)
  const baseline=await configure(hero)
  assert.equal(baseline.dpr,1.5)
  assert.ok(baseline.drawCalls<=100&&baseline.triangles<=1800000)
  await evaluate(`window.readPixels=()=>{
    const el=document.querySelector('#view'),gl=el.getContext('webgl2')
    const p=new Uint8Array(el.width*el.height*4)
    gl.readPixels(0,0,el.width,el.height,gl.RGBA,gl.UNSIGNED_BYTE,p)
    return p
  };window.original=readPixels();true`)
  for(const k of Object.keys(baseline.toggles)){
    const s=await configure("c.setAllTechniques(true);c.setTechnique('"+k+"',false)")
    const change=await evaluate(`(()=>{
      const p=readPixels(),a=original
      let sum=0,changed=0,max=0
      for(let i=0;i<a.length;i+=4){
        const d=(Math.abs(a[i]-p[i])+Math.abs(a[i+1]-p[i+1])+Math.abs(a[i+2]-p[i+2]))/3
        sum+=d;if(d>8)changed++;max=Math.max(max,d)
      }
      return {mean:sum*4/a.length,percent:changed*400/a.length,max}
    })()`)
    console.log(k,s.drawCalls,change)
    assert.ok(change.mean>.1&&change.max>20)
  }
  await configure("c.setMode('drive');c.setAllTechniques(true);c.setSpeed(0)")
  const key=(type,code)=>send('Input.dispatchKeyEvent',{type,code})
  await key('keyDown','KeyW');await key('keyDown','KeyD')
  let moving=await advance()
  await key('keyUp','KeyW');await key('keyUp','KeyD')
  console.log('keyboard',moving.speed,moving.x,moving.roll,moving.fov)
  assert.ok(moving.speed>0&&moving.x>0&&moving.roll<0&&moving.fov>58&&moving.z<400)
  await mouse('mousePressed',74,734,1)
  await mouse('mouseMoved',40,688,1)
  const joy=await advance()
  await mouse('mouseReleased',40,688)
  console.log('stick',joy.speed,joy.roll)
  assert.ok(joy.speed>moving.speed&&joy.roll>0)
  await key('keyDown','ArrowDown')
  const slower=await advance()
  await key('keyUp','ArrowDown')
  assert.ok(slower.speed<joy.speed)
  await click('#modes [data-id=orbit]')
  const orbit=await configure('')
  assert.equal(orbit.mode,'orbit')
  assert.equal(orbit.speed,0)
  await mouse('mousePressed',100,300,1);await mouse('mouseMoved',205,320,1);await mouse('mouseReleased',205,320)
  const rotated=await advance()
  assert.ok(Math.abs(orbit.camera[0]-rotated.camera[0])>1)
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:222,y:310,deltaY:-300,deltaX:0})
  const zoomed=await advance()
  const radius=s=>Math.hypot(s.camera[0]-s.x,s.camera[1]-5,s.camera[2]-s.z)
  console.log('orbit',rotated.camera,zoomed.camera)
  assert.ok(radius(zoomed)<radius(rotated)-1)
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
  const fingers=(type,d)=>send('Input.dispatchTouchEvent',{type,touchPoints:d?
    [{id:1,x:190-d,y:362},{id:2,x:190+d,y:362}]:[]})
  await fingers('touchStart',45)
  await fingers('touchMove',84)
  const pinched=await advance()
  await fingers('touchEnd',0)
  await send('Emulation.setTouchEmulationEnabled',{enabled:false})
  console.log('pinch',radius(zoomed),radius(pinched))
  assert.ok(radius(pinched)<radius(zoomed)-.5)
  await click('#weather [data-id=rain]')
  assert.equal((await state()).weather,'rain')
  await click('#open');await mouse('mousePressed',180,232,1);await mouse('mouseReleased',180,232)
  assert.equal((await state()).drawerOpen,false)
  console.log('Input and rendering checks passed')
}
