import {clamp,damp} from './camera.js'
export const initialAltitude=6.5
export const heightLimit=m=>clamp(m,1.8,55)
export const liftKeys={Space:1,KeyE:1,ShiftLeft:-1,ShiftRight:-1,KeyQ:-1}
export const climbPitch=vy=>clamp(vy/12,-1,1)*.14
export function climb(car,input,dt){
  car.vy=damp(car.vy,12*clamp(input,-1,1),4,dt)
  const next=car.alt+car.vy*dt
  car.alt=heightLimit(next)
  if(car.alt!==next)car.vy=0
}
