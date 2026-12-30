import {clamp} from './camera.js'

export const SHOCK_LIFE=.42,SHOCK_WAVES=2
export function createShockPool(capacity=6){
  const slots=Array.from({length:Math.max(1,Math.floor(capacity))},()=>({age:-1,waves:SHOCK_WAVES}))
  return {slots,next:0}
}
export function spawnShock(pool,{x=0,z=0,lateral=0,alt=0,yaw=0,tier,color,t=0,speed=0}){
  const slot=pool.slots[pool.next]
  pool.next=(pool.next+1)%pool.slots.length
  Object.assign(slot,{x,z,lateral,alt,yaw,tier,color,t,speed,age:0})
  return slot
}
export const activeShocks=pool=>pool.slots.filter(s=>s.age>=0)
export function stepShock(pool,dt){
  if(!(dt>0))return
  for(const s of pool.slots)if(s.age>=0){
    s.age+=dt
    if(s.age>=SHOCK_LIFE-1e-9)s.age=-1
  }
}
export const shockProgress=age=>1-(1-clamp(age/SHOCK_LIFE||0,0,1))**2
export function shockOpacity(age){
  if(!(age>=0))return 0
  const u=clamp((age/SHOCK_LIFE-.18)/.82,0,1)
  return 1-u*u*(3-2*u)
}
export function flashEnvelope(age){
  const decay=life=>age>=0?Math.max(0,1-age/life)**2:0
  return {rimFlash:decay(.35),exposurePulse:.08*decay(.31)}
}
