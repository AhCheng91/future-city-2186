import {clamp} from './camera.js'
export const canTurbo=n=>n>=50
export function reward(g,car){
  g.boost=2
  g.turboCharge=Math.min(100,g.turboCharge+25)
  car.speed=Math.max(car.speed,Math.min(g.turbo>0?120:112,car.speed+16))
}
export function triggerTurbo(g,car){
  if(!canTurbo(g.turboCharge)||g.turbo>0)return false
  g.turboCharge-=50;g.turbo=2;car.speed=Math.min(120,car.speed+22)
  return true
}
export function accelerate(speed,gas,g,dt){
  const limit=g.turbo>0?120:g.boost>0?112:70
  const thrust=g.turbo>0?16:g.boost>0?10:0
  const change=gas<0?gas*45:gas*24+thrust
  if(speed>limit)return Math.max(0,limit+(speed-limit)*Math.exp(-2.6*dt)+Math.min(0,change)*dt)
  return clamp(speed+change*dt,0,limit)
}
