import {point} from './circuit.js'

export const landmarks=[
  {id:'gate2186',biome:'neon',name:'2186 之门',s:122,lateral:0,height:242,kind:'gate',span:112,clearance:69},
  {id:'neonSpire',biome:'neon',name:'霓虹尖塔',s:360,lateral:-78,height:252,kind:'tower'},
  {id:'domeGate',biome:'abyss',name:'水晶穹门',s:1180,lateral:0,height:132,kind:'arch',span:162,clearance:88},
  {id:'jellySpire',biome:'abyss',name:'澜光',s:1260,lateral:80,height:266,kind:'jelly'},
  {id:'jellyCrown',biome:'abyss',name:'海月',s:1330,lateral:-88,height:292,kind:'jelly'},
  {id:'jellyReef',biome:'abyss',name:'星礁',s:1410,lateral:73,height:216,kind:'jelly'},
  {id:'coralGarden',biome:'abyss',name:'珊瑚庭',s:1840,lateral:-77,height:102,kind:'jelly'},
  {id:'obeliskPyramid',biome:'solaris',name:'日冕方尖碑',s:2290,lateral:-96,height:308,kind:'obelisk'},
  {id:'sunFocusTower',biome:'solaris',name:'光热聚焦塔',s:2380,lateral:76,height:198,kind:'focus'},
  {id:'westPyramid',biome:'solaris',name:'暮金沙塔',s:3120,lateral:-92,height:146,kind:'obelisk'},
  {id:'tetherSpire',biome:'orbital',name:'轨道天梯',s:3490,lateral:-78,height:438,kind:'tether'},
  {id:'orbitalRing',biome:'orbital',name:'白钛星环',s:3500,lateral:0,height:210,kind:'ring',radius:408,clearance:95},
  {id:'lightGate',biome:'orbital',name:'云海信标',s:4050,lateral:-78,height:272,kind:'tether'},
]
export const ribs=Array.from({length:10},(_,i)=>1200+i*105)
export const supports=Array.from({length:8},(_,i)=>3390+i*130)

// Extend the destination skyline around each bend. The entrance itself is
// beyond the portrait camera's horizontal field of view at mid-turn.
export const approaches={
  neon:[[-144,131],[-98,188],[-51,241],[51,241],[102,171],[144,109]],
  solaris:[[-138,152],[-53,213],[55,281],[133,117]]
}
export function approachPoint(gate,offset=0,height=0){
  const frame=point(gate-500,offset+14,height)
  return {...frame,x:frame.x+530*frame.tx,z:frame.z+530*frame.tz}
}
