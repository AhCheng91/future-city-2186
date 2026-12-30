import {straight,radius,point} from './circuit.js'
export const bounds={minX:0,maxX:radius*2,minZ:-straight/2-radius,maxZ:straight/2+radius}
export function radarProject(x,z,b,size){
  const w=b.maxX-b.minX,h=b.maxZ-b.minZ,k=size*.87/Math.hypot(w,h)
  return {x:size/2+(x-b.minX-w*.5)*k,y:size/2+(z-b.minZ-h*.5)*k}
}
export const radarPoint=(s,l,size)=>{const p=point(s,l);return radarProject(p.x,p.z,bounds,size)}
export const radarRingAngle=car=>-car.yaw
