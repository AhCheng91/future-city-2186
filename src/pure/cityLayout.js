import { mulberry32 } from './prng.js'
import { L,deltaS,districtAt,point,waterWidth } from './circuit.js'
export const canalHalfWidth=19,embankmentWidth=10
export const prototypes=['glass','steel','stone']
export const railHeight=s=>12.2+9*Math.cos(Math.PI*.5*Math.min(1,Math.abs(deltaS(s,2380))/384))**2
export const railLat=s=>waterWidth(s)+4.6+1.7*Math.sin(8*Math.PI*s/L)
export const consist=6
export const bridges=[{s:800,base:18,h:4,d:16,towerHeight:218},
  {s:963,base:22,h:3.5,d:11,towerHeight:72},
  {s:1110,base:26,h:5,d:14,towerHeight:98}]
const block=(s,lateral)=>({s,lateral,...point(s,lateral),district:districtAt(s).id})
export function cityLayout(seed=2186){
  const random=mulberry32(seed), buildings=[]
  const spire={...block(2390,-52),height:308}
  const platforms=[[448,-31,64,11],[1580,-30,46,15],[1750,29,62,17],
    [2220,-30,78,14],[2500,29,69,12]].map(([s,l,y,radius])=>({...block(s,l),y,radius}))
  const ranges={neon:[60,200],canyon:[92,214],plaza:[27,90],viaduct:[77,232]}
  for(const side of [-1,1])for(let row=0;row<3;row++){
    const count=82
    for(let i=0;i<count;i++){
      const s=(i+.19+row*.27)*L/count+random()*2
      if(row===0&&(bridges.some(b=>Math.abs(s-b.s)<(b===bridges[0]?42:24))||
        side<0&&Math.abs(s-spire.s)<39))continue
      const w=17+random()*12
      const d=(18+random()*9)*(side>0&&s%(L/2)>700?1-.16*(row+1):1)
      const l=side*(waterWidth(s)+16+w*.5+random()*5+row*36)
      const p=block(s,l), [low,high]=ranges[p.district]
      const h=low+(high-low)*(.67*random()+.155*row)
      const type=prototypes[Math.floor(random()*3)]
      buildings.push({...p,w,d,h,type,row,side})
    }
  }
  const lanes=[-13,10,-6,14,-18].map((lateral,i)=>({
    lateral,y:[34,39,46,52,60][i],direction:i%2?-1:1,
    speed:[27,38,49,44,34][i],length:L
  }))
  const track=Array.from({length:136},(_,i)=>{
    const s=i*L/136,{x,y,z}=point(s,railLat(s),railHeight(s))
    return {x,y,z}
  })
  return {buildings,bridges,spire,platforms,track,lanes,canalHalfWidth,embankmentWidth}
}
