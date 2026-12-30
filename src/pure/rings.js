import {wrapS,deltaS} from './circuit.js'
import {biomeAt} from './biomes.js'
import {reward} from './turbo.js'
export const rings=[
  [74,0,4],[244,-8,38],[420,3,8],[616,-9,27],[800,4,8],[950,-8,40],[1090,1,5],
  [1220,-4,5],[1360,9,23],[1510,-9,46],[1702,3,9],[1844,-7,24],[1974,10,43],[2120,-5,4],
  [2264,3,4],[2420,-8,21],[2588,7,44],[2750,-5,5],[2930,6,19],[3088,-9,47],[3260,3,9],
  [3420,-6,4.6],[3570,7,26],[3710,-8,52],[3880,5,48],[4010,-7,28],[4160,4,4.4],[4300,-5,20]
].map(([s,lateral,alt],id)=>Object.freeze({id,s,lateral,alt,radius:7,hitRadius:8.2,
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
