import {wrapS,deltaS,districtAt} from './circuit.js'
import {reward} from './turbo.js'
export const rings=[
  [74,0,4],[202,-6,4.8],[346,3,5],[490,-8,18],[627,6,4],
  [800,-3,6],[963,5,8],[1110,-6,7],[1252,9,23],[1384,-8,16],
  [1513,4,4],[1665,-6,5],[1789,9,18],[1925,-9,26],[2055,8,31],
  [2177,-7,39],[2289,7,44],[2409,-9,49],[2539,8,45],[2660,-5,38]
].map(([s,lateral,alt],id)=>Object.freeze({id,s,lateral,alt,radius:7,hitRadius:8.2,
  district:districtAt(s).id,tier:alt<=5?'water':alt<=9?'bridge':alt<=32?'mid':'high'}))

export function race(){
  return {ringIndex:0,ringsPassed:0,combo:0,comboTimer:0,score:0,lapTime:0,lapCount:1,
    boost:0,turbo:0,turboCharge:0,armed:rings.map(()=>true),wave:0,lastLap:null}
}
export function ringGuide(car,ring){
  const dx=ring.lateral-car.lateral,dy=ring.alt-car.alt
  const distance=wrapS(ring.s-car.s)
  return {dx,dy,distance,angle:dx||dy?Math.atan2(dx,dy):0,ahead:deltaS(ring.s,car.s)>=0}
}
// Test a plane at the next occurrence of ring.s, even when endpoints straddle zero.
export function crossing(before,after,ring){
  const ds=after.travel-before.travel
  if(ds<=0)return null
  const d=wrapS(ring.s-before.s)
  if(!d||d>ds+1e-8)return null
  const t=Math.min(1,d/ds)
  const at=k=>before[k]+(after[k]-before[k])*t
  const error=Math.hypot(at('alt')-ring.alt,at('lateral')-ring.lateral)
  return {hit:error<=ring.hitRadius,t,error}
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
export function checkRings(g,prev,car){
  if(car.travel<=prev.travel)return
  // Normal steps are shorter than a ring gap. Also support placements at any gate.
  for(const ring of rings){
    if(!g.armed[ring.id])continue
    const result=crossing(prev,car,ring)
    if(result)return pass(g,car,ring,result.hit)
  }
}
export function nextIndex(s){
  const i=rings.findIndex(r=>r.s>wrapS(s))
  return i<0?0:i
}
