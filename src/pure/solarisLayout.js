import {biomes,sectionWidth,duneHeight} from './biomes.js'

const {start}=biomes[2]
export const GANTRY_BOTTOM=67
export const gantries=[
  [2341,135,102],[2530,154,112],[2800,142,186],[3040,124,96],[3260,116,163]
].map(([s,left,right])=>({s,left,right,span:116,bottom:GANTRY_BOTTOM}))

// Stagger the two free-standing heat exchangers between the supported spans.
export const collectorSpires=[
  ...gantries.flatMap(({s,left,right})=>[[s,-67,left],[s,67,right]]),
  [2446,-68,183],[3174,68,118]
].map(([s,lateral,height])=>({s,lateral,height,halfWidth:16,halfDepth:18}))

// Keep the outer mirror rows out of foundations and align the pedestals to the dunes.
export const heliostats=[]
for(const side of [-1,1])for(let row=0;row<3;row++)for(let i=0;i<14;i++){
  let s=start+32+i*81+row*17+side*12
  const d=17+row*17
  if(row>0){
    for(const tower of collectorSpires){
      if(tower.lateral*side>0&&Math.abs(s-tower.s)<25)s=tower.s+(s<tower.s?-25:25)
    }
  }
  heliostats.push({s,side,lateral:side*(sectionWidth(s)+d),y:duneHeight(s,d)+8.5})
}

export const mesas=[]
for(const side of [-1,1])for(let i=0;i<13;i++){
  const s=start+52+i*87+(side>0?18:0)
  const inner=i%3===1||i>=11
  const radius=inner?37:52+(i%3)*6
  const offset=inner?134:188+26*Math.sin(i*1.5+side)
  // Leave room around the two pyramids on the west bank.
  const x=side<0&&(Math.abs(s-2290)<110||Math.abs(s-3120)<110)?Math.max(offset,135+radius):offset
  const height=inner?161+side*8:66+(i*47+(side+1)*15)%98
  mesas.push({s,lateral:side*x,radius,height})
}
export const saltTowers=[
  [2930,96,162],[2962,-87,139],[2998,92,190],[3044,-103,135],
  [3096,86,120],[3184,-90,157],[3220,82,148],[3306,-82,174]
].map(([s,lateral,height])=>({s,lateral,height}))
export const skiffs=Array.from({length:14},(_,i)=>({
  s:start+117+Math.floor(i/2)*151+i%2*18,
  lateral:(i%4<2?1:-1)*(25+i%2*9),alt:32+i%3*5
}))
