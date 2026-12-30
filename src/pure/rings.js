import {surfaceFloor} from './collision.js'
import {wrapS,deltaS,point,L} from './circuit.js'
import {biomeAt} from './biomes.js'
import {reward} from './turbo.js'
export const RING_HIT_RADIUS=10.5,MAGNET_RANGE=14.5,MAGNET_PULL=8
export const RING_COUNT=88,RING_SPACING=L/RING_COUNT
// Phase separates the grid from the two straight-ahead gates. The longer
// waves start after the second bridge, with matching flat troughs at the seam.
export const rings=Array.from({length:RING_COUNT},(_,id)=>{
  const s=43+id*RING_SPACING
  const turn=2*Math.PI/RING_COUNT
  const wave=id<16?id/8:(id-16)/18
  const height=id<16?20:46+2*Math.cos((id-25)*turn)
  const alt=4+height*Math.abs(Math.sin(Math.PI*wave))**2.2
  // Ease out to the left of the dome gate over four gaps on either side.
  const detour=Math.abs(id-23)<4?Math.cos((id-23)*Math.PI/8)**2:0
  const lateral=7.6*Math.sin(6*turn*id)-17*detour
  return Object.freeze({id,s,lateral,alt,radius:7,hitRadius:RING_HIT_RADIUS,
    biome:biomeAt(s).id,tier:alt<=5.2?'water':alt<=9.5?'bridge':alt<=32?'mid':'high'})
})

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
