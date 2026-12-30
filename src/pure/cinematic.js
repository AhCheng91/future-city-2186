import {clamp,damp,spherical,cartesian,pitch} from './camera.js'
import {point,wrapS,deltaS,L,straight,radius} from './circuit.js'
import {rings,RING_PHASE,RING_SPACING} from './rings.js'
import {catmull} from './spline.js'
import {climbPitch,MAX_VY} from './altitude.js'
import {ease} from './biomes.js'
import {bodyRadius,clearance,surfaceFloor} from './collision.js'
import {bridges} from './cityLayout.js'
import {gantries} from './solarisLayout.js'

export const PRESETS=[
  {id:'skim',duration:12,fov:63},
  {id:'side',duration:11,fov:58},
  {id:'hero',duration:10,fov:54},
  {id:'aerial',duration:13,fov:61},
  {id:'orbit',duration:12,fov:57}
]
export const BLEND_TIME=1.6
export const createDirector=()=>({index:0,elapsed:0,blend:1,hold:0,cycles:0})
export function holdDirector(d,seconds=7){
  d.hold=seconds
}
export function setShot(d,id){
  const index=typeof id==='string'?PRESETS.findIndex(p=>p.id===id):id
  if(!Number.isInteger(index)||!PRESETS[index])return false
  Object.assign(d,{index,elapsed:0,blend:1,hold:0})
  return true
}
export function nextShot(d){
  setShot(d,(d.index+1)%PRESETS.length)
  d.blend=0
}
export function stepDirector(d,dt){
  if(d.hold>0){
    const paused=Math.min(dt,d.hold)
    d.hold-=paused
    if(d.hold<1e-9)d.hold=0
    dt-=paused
  }
  if(dt<=0)return
  d.elapsed+=dt
  while(d.elapsed+1e-9>=PRESETS[d.index].duration){
    const rest=d.elapsed-PRESETS[d.index].duration
    nextShot(d)
    d.cycles++
    d.elapsed=Math.max(0,rest)
  }
  if(d.blend<1)d.blend=d.elapsed+1e-9>=BLEND_TIME?1:d.elapsed/BLEND_TIME
}

const centers=rings.map(r=>({x:r.lateral,y:r.alt,z:0}))
export function flightPath(s){
  // Parameterize the closed spline by ring interval, not by its 3D length.
  const u=(wrapS(s)-RING_PHASE)/RING_SPACING
  const i=Math.round(u)
  const p=catmull(centers,Math.abs(u-i)<1e-10?i:u)
  return {lateral:p.x,alt:p.y}
}

export function cruiseSpeed(time,boost=0){
  const cruise=33.5+1.5*Math.sin(Math.PI*time/13)
  // Spread the ring impulse over its boost timer, with zero slope at both ends.
  const pulse=.8*Math.sin(Math.PI*boost/2)**2
  const t=clamp((time%13-9)/2.6,0,1)
  return cruise+pulse+(43-cruise-pulse)*Math.sin(Math.PI*t)**2
}

export function stepCruise(car,physics,time,dt,boost){
  car.speed=cruiseSpeed(time,boost)
  const here=flightPath(car.s),next=flightPath(car.s+dt*car.speed)
  // Follow the moving reference while damping the offset from manual flight.
  function velocity(key,limit){
    const target=next[key]+damp(car[key]-here[key],0,4,dt)
    return clamp((target-car[key])/dt,-limit,limit)
  }
  car.vl=velocity('lateral',24)
  car.vy=velocity('alt',MAX_VY)
  // A handover from high manual flight may leave too little runway to dive
  // below a deck. In that case stay above it until the tail is clear.
  for(const bridge of bridges){
    const ahead=deltaS(bridge.s,car.s),edge=bridge.d/2+.9+bodyRadius
    if(ahead< -edge||ahead>90||car.alt<=bridge.base-1.6)continue
    const descent=Math.max(0,ahead-edge)*MAX_VY/43
    if(car.alt-descent>bridge.base-2){
      const rise=bridge.base+bridge.h+2.6-car.alt
      car.vy=Math.max(car.vy,Math.min(MAX_VY,rise/dt))
      // If starting directly against the fascia, gain height first.
      if(car.alt<bridge.base+bridge.h+1.2)car.speed=Math.min(car.speed,Math.max(0,ahead-edge)*MAX_VY/rise)
    }
  }
  const impact=physics.move(car,dt,car.vy/MAX_VY)
  car.heading=damp(car.heading,-Math.atan2(car.vl,car.speed),6,dt)
  car.roll=damp(car.roll,clamp(-car.vl*.045,-.25,.25),5,dt)
  car.pitch=damp(car.pitch,climbPitch(car.vy),7,dt)
  car.power=damp(car.power,car.speed/65+(boost>0?1.1:0),9,dt)
  point(car.s,car.lateral,car.alt,car)
  car.yaw+=car.heading
  return impact
}

// Invert the stadium frame at the camera, including when the car and lens
// straddle the straight/bend boundary. The desert floor varies across the bank.
export function trackCoordinates({x,z}){
  const half=straight/2
  if(Math.abs(z)<=half)return x<radius
    ?{s:half-z,lateral:x}
    :{s:wrapS(L/2+z+half),lateral:2*radius-x}
  const reverse=z>half,along=Math.abs(z)-half
  const angle=Math.atan2(along,reverse?x-radius:radius-x)
  return {s:wrapS((reverse?L/2:0)+straight+angle*radius),lateral:radius-Math.hypot(x-radius,along)}
}
function floorAt(p){
  const {s,lateral}=trackCoordinates(p)
  return surfaceFloor(s,lateral)+.8
}
export function cameraClearance(p,boxes){
  let nearest=Infinity
  for(const b of boxes){
    // A box fits inside this horizontal square even at a bend.
    const reach=b.hw+b.hd+nearest
    if(Math.abs(p.x-b.x)>reach||Math.abs(p.z-b.z)>reach)continue
    nearest=Math.min(nearest,clearance(p,b))
  }
  return nearest
}
export function resolveCamera(desired,anchor,boxes,minClear=2){
  const safe=p=>p.y>=floorAt(p)&&cameraClearance(p,boxes)>=minClear
  if(safe(desired))return desired
  // Manual flight can hand over directly against a wall or under a deck.
  if(!safe(anchor)){
    const {s}=trackCoordinates(anchor),path=flightPath(s)
    anchor=point(s,path.lateral,path.alt+1.5)
  }
  const x=desired.x-anchor.x,y=desired.y-anchor.y,z=desired.z-anchor.z
  const at=t=>({x:anchor.x+t*x,y:anchor.y+t*y,z:anchor.z+t*z})
  // Search from the lens back to the car to isolate the outermost free span.
  const step=1/Math.max(1,Math.ceil(Math.hypot(x,y,z)*2))
  let hi=1,lo=1-step
  while(lo>0&&!safe(at(lo))){hi=lo;lo-=step}
  lo=Math.max(0,lo)
  for(let i=0;i<18;i++){
    const mid=(lo+hi)/2
    if(safe(at(mid)))lo=mid
    else hi=mid
  }
  return at(lo)
}

// Local axes are right, up and back. Interpolate the spherical boom instead
// of cutting straight through the car when crossing between front and rear.
export function shotPose(index,elapsed){
  const {id,duration,fov}=PRESETS[index],u=clamp(elapsed/duration,0,1)
  const drift=Math.sin(Math.PI*u)
  const pose=(x,y,z,lead,lift)=>({...spherical(x,y,z),lead,lift,fov})
  switch(id){
    case 'skim':return pose(2.5+.65*drift,-1.35,6.9-.45*drift,.65,.24)
    case 'side':return pose(11.9-.4*drift,2.1+.5*drift,2.8-1.4*u,.16,.28)
    case 'hero':return pose(5.6-1.4*u,2.15-.8*drift,-15.2-2*drift,0,.56)
    case 'aerial':return pose(10+4*u,28+10*drift,15-4*u,6,0)
    case 'orbit':{
      const a=-.7+1.4*u
      return pose(12*Math.sin(a),3+1.1*drift,12*Math.cos(a),.35,.35)
    }
  }
}
const mix=(a,b,u)=>a+(b-a)*u
function mixPose(a,b,u){
  const result={}
  for(const key of ['theta','phi','radius','lead','lift','fov'])result[key]=mix(a[key],b[key],u)
  return result
}
function worldOffset(car,{x,y,z}){
  return {x:car.x+car.nx*x-car.tx*z,y:car.alt+y,z:car.z+car.nz*x-car.tz*z}
}
function localOffset(car,p){
  const dx=p.x-car.x,dz=p.z-car.z
  return {x:dx*car.nx+dz*car.nz,y:p.y-car.alt,z:-dx*car.tx-dz*car.tz}
}
const spans=[...bridges.map(b=>({s:b.s,bottom:b.base})),...gantries,{s:122,bottom:68}]
export function desiredCamera(car,pose,{theta=0,phi=0,scale=1}={}){
  const offset=cartesian(pose.theta+theta,pitch(pose.phi+phi),clamp(pose.radius*scale,3.8,55))
  const p=worldOffset(car,offset)
  const {s,lateral}=trackCoordinates(p)
  // Ease the aerial shot below a span before the car enters its shadow.
  for(const span of spans){
    const d=Math.abs(deltaS(s,span.s))
    if(d<80&&car.alt<span.bottom){
      const ceiling=span.bottom-3+55*ease(clamp((d-18)/62,0,1))
      p.y=Math.min(p.y,ceiling)
    }
  }
  // Stay inside the glass vault even at the highest point of a flyover.
  if(s>1100&&s<2245){
    const arch=78*Math.max(0,1-(lateral/61)**2)**.35
    const edge=Math.max(0,1200-s,s-2145)
    p.y=Math.min(p.y,arch+55*ease(edge/100))
  }
  p.y=Math.max(p.y,floorAt(p))
  return p
}

export function createRig(){
  return {index:-1,pose:null,from:null,offset:null,clearance:0,minClearance:Infinity}
}
export function stepCamera(rig,d,car,boxes,manual,dt){
  if(rig.index!==d.index){
    rig.from=rig.pose
    rig.index=d.index
  }
  const shot=shotPose(d.index,d.elapsed)
  const pose=rig.from&&d.blend<1?mixPose(rig.from,shot,ease(d.blend)):shot
  rig.pose=pose
  const anchor={x:car.x,y:car.alt+1.5,z:car.z}
  const goal=resolveCamera(desiredCamera(car,pose,manual),anchor,boxes)
  let position=goal
  if(dt&&rig.offset){
    // Damp in the moving car frame so forward speed cannot pull a front
    // camera back into the nose. Recheck the intermediate point as well.
    const offset=localOffset(car,goal)
    for(const key of ['x','y','z'])offset[key]=damp(rig.offset[key],offset[key],13,dt)
    position=resolveCamera(worldOffset(car,offset),anchor,boxes)
  }
  rig.offset=localOffset(car,position)
  rig.position=position
  rig.look=worldOffset(car,{x:0,y:pose.lift,z:-pose.lead})
  rig.fov=pose.fov
  rig.clearance=cameraClearance(position,boxes)
  rig.minClearance=Math.min(rig.minClearance,rig.clearance)
}
