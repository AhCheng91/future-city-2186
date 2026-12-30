import { damp, clamp, bank } from '../pure/camera.js'
import { startZ } from '../pure/cityLayout.js'
import { advanceCanal } from '../pure/canal.js'
import { joystick } from './joystick.js'

export function driveController(){
  const car={x:0,y:5,z:startZ,speed:0,yaw:0,roll:0,pitch:0,power:0,passage:0}
  const stick=joystick(document.querySelector('#joystick'))
  const keys=new Set(), keyboard=['KeyW','ArrowUp','KeyS','ArrowDown','KeyA','ArrowLeft','KeyD','ArrowRight']
  let enabled=true, vx=0
  window.addEventListener('keydown',e=>{
    if(enabled&&keyboard.includes(e.code)){
      keys.add(e.code)
      e.preventDefault()
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  const key=(a,b)=>+(keys.has(a)||keys.has(b))
  function enable(on){
    enabled=on
    keys.clear(); stick.reset()
    if(!on) {car.speed=0;vx=0;car.power=0}
  }
  function step(dt,t){
    const x=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
    const y=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')
    if(!stick.axes.x&&!stick.axes.y)stick.draw(x,y)
    const steer=clamp(x+stick.axes.x,-1,1)
    const gas=clamp(y+stick.axes.y,-1,1)
    car.speed=clamp(car.speed+dt*gas*(gas>0?24:39),0,70)
    const limit=Math.max(0,1-Math.pow(Math.abs(car.x)/14,6))
    const lateral=steer*(4+car.speed*.28)*(steer*car.x>0?limit:1)-car.x*.17*(1-Math.abs(steer))
    vx=damp(vx,enabled?lateral:0,5,dt)
    car.x=clamp(car.x+vx*dt,-14,14)
    if(enabled)advanceCanal(car,dt)
    car.y=5+Math.sin(t*1.76)*.09
    car.yaw=damp(car.yaw,-Math.atan2(vx,Math.max(11,car.speed)),7,dt)
    car.roll=damp(car.roll,-bank(steer)*(.52+car.speed*.0065),6,dt)
    car.pitch=damp(car.pitch,gas*.066+Math.sin(t*1.8)*.012,4,dt)
    car.power=damp(car.power,Math.max(gas,car.speed/85),5,dt)
  }
  return {car,step,enable,setSpeed(s){if(enabled)car.speed=70*clamp(s,0,1)}}
}
