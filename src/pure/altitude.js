import {clamp,damp} from './camera.js'
export const MAX_VY=26
export const initialAltitude=6.5
export const heightLimit=m=>clamp(m,1.8,58)
export const liftKeys={Space:1,KeyE:1,ShiftLeft:-1,ShiftRight:-1,KeyQ:-1}
export const climbPitch=vy=>clamp(vy/MAX_VY,-1,1)*.14
export function climb(car,input,dt){
  car.vy=damp(car.vy,MAX_VY*clamp(input,-1,1),12.5,dt)
  const next=car.alt+car.vy*dt
  car.alt=heightLimit(next)
  if(car.alt!==next)car.vy=0
}
