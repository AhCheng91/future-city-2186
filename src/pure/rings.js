import {surfaceFloor} from './collision.js'
import {wrapS,deltaS,point,L} from './circuit.js'
import {biomeAt} from './biomes.js'
import {reward} from './turbo.js'
export const RING_HIT_RADIUS=10.5,MAGNET_RANGE=14.5,MAGNET_PULL=8
export const rings=[
  [74,0,4],[244,-8,38],[420,3,8],[616,-9,27],[800,4,8],[950,-8,40],[1090,1,5],
  [1220,-4,5],[1360,9,23],[1510,-9,46],[1702,3,9],[1844,-7,24],[1974,10,43],[2120,-5,4],
  [2264,3,4],[2420,-8,21],[2588,7,44],[2750,-5,5],[2930,6,19],[3088,-9,47],[3260,3,9],
  [3420,-6,4.6],[3570,7,26],[3710,-8,52],[3880,5,48],[4010,-7,28],[4160,4,4.4],[4300,-5,20]
].map(([s,lateral,alt],id)=>Object.freeze({id,s,lateral,alt,radius:7,hitRadius:RING_HIT_RADIUS,
  biome:biomeAt(s).id,tier:alt<=5.2?'water':alt<=9.5?'bridge':alt<=32?'mid':'high'}))

export function race(){
  return {ringIndex:0,ringsPassed:0,combo:0,comboTimer:0,score:0,lapTime:0,lapCount:1,
    boost:0,turbo:0,turboCharge:0,armed:rings.map(()=>true),wave:0,lastLap:null}
}
export function ringGuide(car,ring){
  const dx=ring.lateral-car.lateral,dy=ring.alt-car.alt
  const distance=wrapS(ring.s-car.s)
  return {dx,dy,distance,angle:dx||dy?Math.atan2(dx,dy):0,ahead:deltaS(ring.s,car.s)>=0}
}
const progress=(a,b)=>Number.isFinite(b.travel-a.travel)?b.travel-a.travel:deltaS(b.s,a.s)
const epsilon=1e-8
// For very long replays split the arc into chords to avoid cutting across the
// opposite straight. A normal simulation step uses its exact world endpoints.
function sweep(before,after,ring,ds,distance){
  const n=Math.ceil(ds/220)
  const i=Math.min(n-1,Math.floor(distance*n/ds))
  const at=t=>point(before.s+t*ds,before.lateral+(after.lateral-before.lateral)*t,
    before.alt+(after.alt-before.alt)*t)
  const a=at(i/n),b=at((i+1)/n),o=point(ring.s,ring.lateral,ring.alt)
  const signed=p=>(p.x-o.x)*o.tx+(p.z-o.z)*o.tz
  const d0=signed(a),d1=signed(b)
  if(d0>epsilon||d1< -epsilon||d1<=d0)return null
  const t=Math.max(0,Math.min(1,d0/(d0-d1)))
  const x=a.x+(b.x-a.x)*t-o.x,z=a.z+(b.z-a.z)*t-o.z
  const error=Math.hypot(x*o.nx+z*o.nz,a.y+(b.y-a.y)*t-o.y)
  return {hit:error<=(ring.hitRadius??RING_HIT_RADIUS)+epsilon,t:(i+t)/n,error}
}
export function crossing(before,after,ring){
  const ds=progress(before,after),d=wrapS(ring.s-before.s)
  if(!(ds>0)||d>ds&&ring.s!==wrapS(after.s))return null
  return sweep(before,after,ring,ds,d)
}
export function ringMagnet(car,ring,dt){
  if(!(car.speed>0&&dt>0))return false
  const d=wrapS(ring.s-car.s)
  if(d<6||d>20)return false
  const dx=ring.lateral-car.lateral,dy=ring.alt-car.alt,error=Math.hypot(dx,dy)
  if(error<=RING_HIT_RADIUS||error>MAGNET_RANGE)return false
  const pull=Math.min(error-RING_HIT_RADIUS+.12,MAGNET_PULL*dt*(.6+.4*(d-6)/14))
  car.lateral+=dx*pull/error
  car.alt=Math.max(surfaceFloor(car.s,car.lateral),car.alt+dy*pull/error)
  return true
}
export function tickRace(g,dt){
  g.lapTime+=dt
  for(const key of ['comboTimer','boost','turbo','wave'])g[key]=g[key]>dt+1e-9?g[key]-dt:0
  if(g.comboTimer<1e-8)g.combo=g.comboTimer=0
}
export function pass(g,car,ring,hit){
  if(!g.armed[ring.id])return
  g.armed[ring.id]=false
  if(hit){
    g.ringsPassed++;g.combo++;g.score+=100*g.combo;g.comboTimer=12
    reward(g,car)
  }else g.combo=g.comboTimer=0
  const event={ring,hit,combo:g.combo}
  g.ringIndex=(ring.id+1)%rings.length
  if(g.ringIndex===0){
    g.lastLap=event.lapTime=g.lapTime
    event.lap=g.lapCount++
    g.lapTime=g.ringsPassed=g.combo=g.comboTimer=0
    g.armed.fill(true);g.wave=.6
  }
  return event
}
export function checkRings(g,prev,car,onPass){
  const ds=progress(prev,car)
  if(!(ds>0&&Number.isFinite(ds)))return
  // Select (prev, car] by exact endpoint order. An epsilon here could arm
  // the last ring early and then count it again on the very next step.
  const start=wrapS(prev.s),end=wrapS(car.s)
  const wraps=Math.round((ds+start-end)/L)
  const stop=wraps*rings.length+upperBound(end)
  let last
  for(let k=upperBound(start);k<stop;k++){
    const i=k%rings.length,ring=rings[i]
    if(!g.armed[i])continue
    const distance=ring.s-start+Math.floor(k/rings.length)*L
    const result=sweep(prev,car,ring,ds,distance)
    if(result){
      last=pass(g,car,ring,result.hit)
      onPass?.(last)
    }
  }
  return last
}
function upperBound(s){
  let lo=0,hi=rings.length
  while(lo<hi){
    const mid=(lo+hi)>>>1
    if(rings[mid].s<=s)lo=mid+1
    else hi=mid
  }
  return lo
}
export const nextIndex=s=>upperBound(wrapS(s))%rings.length
