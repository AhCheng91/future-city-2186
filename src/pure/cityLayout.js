import {mulberry32} from './prng.js'
import {L,point} from './circuit.js'
import {landmarks,ribs,supports} from './landmarks.js'
export const canalHalfWidth=19,embankmentWidth=10,consist=6
export const prototypes=['glass','steel','stone']
export const bridges=[{s:420,base:22,h:4,d:13,towerHeight:191},{s:800,base:18,h:4,d:14,towerHeight:148}]
const block=(s,lateral)=>({s,lateral,...point(s,lateral)})
// Raised return curves leave the entire playable altitude range open.
export const railHeight=s=>14+53*Math.max(0,Math.min(1,(Math.abs(s-575)-393)/86))**2
function railLoop(){
  const track=[]
  for(const side of [1,-1]){
    for(let i=0;i<64;i++){
      const s=575+side*(485-i*970/64)
      track.push({x:side*32,y:railHeight(s),z:575-s})
    }
    for(let i=0;i<16;i++){
      const a=i*Math.PI/16
      track.push({x:side*32*Math.cos(a),y:67,z:side*(485+32*Math.sin(a))})
    }
  }
  return track
}
export function cityLayout(seed=2186){
  const random=mulberry32(seed), buildings=[]
  const tower=landmarks.find(p=>p.id==='neonSpire')
  const spire={...tower,...block(tower.s,tower.lateral)}
  const platforms=[[260,-30,92,9],[544,31,82,13],[696,-33,68,8],[912,30,74,10],[1020,-30,89,9]]
    .map(([s,l,y,radius])=>({...block(s,l),y,radius}))
  for(const side of [-1,1])for(let row=0;row<3;row++){
    for(let i=0;i<28;i++){
      const s=50+(i+.26*row)*38+random()*4
      if(row<2&&(Math.abs(s-122)<32||side<0&&Math.abs(s-spire.s)<36||
         !row&&bridges.some(b=>Math.abs(s-b.s)<35)))continue
      const w=17+random()*12,d=22+random()*10
      const p=block(s,side*(36+w*.5+random()*5+row*32))
      const h=60+154*(.68*random()+.16*row)
      buildings.push({...p,w,d,h,type:prototypes[Math.floor(random()*3)],row,side})
    }
  }
  const lanes=[-13,10,-6,14,-18].map((lateral,i)=>({
    lateral,y:[34,39,46,52,60][i],direction:i%2?-1:1,
    speed:[27,38,49,44,34][i],length:L
  }))
  return {buildings,bridges,spire,platforms,track:railLoop(),lanes,canalHalfWidth,embankmentWidth,landmarks,ribs,supports}
}
