import { damp, clamp, bank } from '../pure/camera.js'
import { point,wrapS } from '../pure/circuit.js'
import { initialAltitude,heightLimit,climbPitch,liftKeys } from '../pure/altitude.js'
import { collision,colliders } from '../pure/collision.js'
import { accelerate } from '../pure/turbo.js'
import { joystick } from './joystick.js'

export function driveController(layout,onTurbo){
  const car={}, boxes=colliders(layout), physics=collision(boxes)
  const stick=joystick(document.querySelector('#joystick'))
  const keys=new Set(), holds=new Map()
  const keyboard=['KeyW','ArrowUp','KeyS','ArrowDown','KeyA','ArrowLeft','KeyD','ArrowRight','KeyF','KeyB',...Object.keys(liftKeys)]
  let enabled=true,target=null
  window.addEventListener('keydown',e=>{
    if(enabled&&keyboard.includes(e.code)&&!document.body.matches('.inspecting')){
      e.preventDefault()
      if(!e.repeat&&!keys.has(e.code)&&(e.code==='KeyF'||e.code==='KeyB'))onTurbo()
      keys.add(e.code)
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  function release(){
    keys.clear();holds.clear();stick.reset()
    for(const b of document.querySelectorAll('#tools .pressed'))b.classList.remove('pressed')
  }
  window.addEventListener('blur',release)
  for(const [id,value] of [['rise',1],['fall',-1]]){
    const button=document.getElementById(id)
    button.onpointerdown=e=>{
      if(!enabled)return
      e.preventDefault();button.setPointerCapture(e.pointerId);holds.set(e.pointerId,value)
      button.classList.add('pressed')
    }
    const end=e=>{
      holds.delete(e.pointerId)
      if(![...holds.values()].includes(value))button.classList.remove('pressed')
    }
    button.onpointerup=button.onpointercancel=button.onpointerleave=button.onlostpointercapture=end
    button.onpointermove=e=>{
      const r=button.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)end(e)
    }
  }
  const key=(a,b)=>+(keys.has(a)||keys.has(b))
  function enable(on){
    enabled=on;target=null;release();stick.enable(on)
    if(!on)car.speed=car.vl=car.vy=car.power=0
  }
  function position(){
    point(car.s,car.lateral,car.alt,car)
    car.yaw+=car.heading
  }
  function place({s=car.s,lateral=car.lateral,alt=car.alt,speed=car.speed}){
    target=null;physics.reset()
    Object.assign(car,{s:wrapS(s),travel:wrapS(s),lateral:clamp(lateral,-46,46),alt:heightLimit(alt),
      speed:clamp(speed,0,120),vl:0,vy:0,heading:0,pitch:0,roll:0,power:speed/95})
    position()
  }
  const reset=()=>{release();place({s:0,lateral:0,alt:initialAltitude,speed:0})}
  reset()
  function step(dt,t,g){
    if(!enabled)return 0
    const x=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
    const y=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')
    if(!stick.axes.x&&!stick.axes.y)stick.draw(x,y)
    const steer=clamp(x+stick.axes.x,-1,1),gas=clamp(y+stick.axes.y,-1,1)
    let lift=0
    for(const k of keys)lift+=liftKeys[k]||0
    for(const v of holds.values())lift+=v
    if(lift)target=null
    if(target!==null)lift=clamp((target-car.alt)*.23,-1,1)
    car.speed=accelerate(car.speed,gas,g,dt)
    car.vl=damp(car.vl,steer*Math.min(28,10+car.speed*.32),6.5,dt)
    const impact=physics.move(car,dt,lift)
    car.heading=damp(car.heading,-Math.atan2(car.vl,Math.max(24,car.speed)),7,dt)
    car.roll=damp(car.roll,-bank(steer)*(.56+car.speed*.005),6,dt)
    car.pitch=damp(car.pitch,climbPitch(car.vy)+gas*.048+.008*Math.sin(t*1.8),8,dt)
    car.power=damp(car.power,Math.max(gas,car.speed/90)+(g.turbo?1.7:g.boost?1.1:0),9,dt)
    position()
    return impact
  }
  return {car,step,place,position,reset,release,enable,physics,boxes,axes:stick.axes,
    target:m=>{target=heightLimit(m)},setSpeed:s=>{if(enabled)car.speed=70*clamp(s,0,1)}}
}
