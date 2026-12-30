import {lengths,wrapS,L} from './circuit.js'
import {weather} from './weather.js'

export const biomes=[
  ['neon','霓虹运河城','Neon Canal Core','#69baca',19],
  ['abyss','深海穹顶','Abyssal Glass Dome','#66c5aa',24],
  ['solaris','沙海巨塔','Solaris Dune Spire','#d7a46b',12],
  ['orbital','云端轨道','Orbital Sky Ring','#a5ccda',16],
].map(([id,name,en,color,halfWidth],i)=>({id,name,en,color,start:lengths[i],end:lengths[i+1],
  surface:{halfWidth,water:id!=='orbital'}}))
export const blendHalf=140
export const ease=t=>t*t*(3-2*t)
export const biomeAt=s=>{
  const x=wrapS(s)
  return biomes.find(b=>x<b.end)
}
export function sampleBiome(s){
  const x=wrapS(s)
  for(let to=0;to<4;to++){
    const gate=lengths[to],d=!to&&x>=L-blendHalf?x-L:x-gate
    if(d>=-blendHalf&&d<blendHalf)return {from:(to+3)%4,to,mix:(d+blendHalf)/(2*blendHalf),gate}
  }
  const from=biomes.indexOf(biomeAt(x))
  return {from,to:from,mix:0,gate:null}
}
export function biomeVisibility(b,s,ahead=1500,behind=900){
  return biomeAt(s).id===b.id||wrapS(b.start-s)<=ahead||wrapS(s-b.end)<=behind
}
export const waterWidth=s=>biomeAt(s).surface.halfWidth
export function sectionWidth(s){
  const {from,to,mix}=sampleBiome(s)
  return lerp(biomes[from].surface.halfWidth,biomes[to].surface.halfWidth,ease(mix))
}
// The shoulders flatten into the two adjacent surfaces at the sand boundaries.
export function duneHeight(s,d){
  const wave=Math.sin(s*.037+d*.022)+.63*Math.sin(s*.081-d*.14)+.39*Math.cos(s*.109+d*.2)
  const ramp=ease(Math.max(0,Math.min(1,(s-lengths[2])/64,(lengths[3]-s)/64)))
  return .58+ramp*(Math.min(1,Math.max(0,d)/45)*(19+wave*7.9)+.55*Math.sin(d*.22+s*.19))
}
export const hexToRgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
const lerp=(a,b,t)=>a*(1-t)+b*t
export const mixRgb=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t))
export const rgbDistance=(a,b)=>255*Math.hypot(...a.map((x,i)=>x-b[i]))

export const palettes={
  neon:{
    zenith:'#11192c',sky:'#263853',horizon:'#506788',fog:'#20324c',sun:'#e3bc90',
    ambient:'#8fb9cc',ground:'#29384a',deep:'#101a27',beam:'#5fb8c9',secondary:'#cf9a5e',
    density:.00155,exposure:1.01,direct:2.45,fill:1.16,rays:1.07,windows:2.95,neon:2.28,env:.84,
    stars:.35,aurora:0,cloudSea:0,sunX:-.04,sunY:.19,rain:0
  },
  abyss:{
    zenith:'#112c3b',sky:'#23525c',horizon:'#66bcb3',fog:'#328382',sun:'#abdcd6',
    ambient:'#7fbcb8',ground:'#143440',deep:'#0a1d28',beam:'#66c8c2',secondary:'#8fb4cf',
    density:.00195,exposure:.95,direct:1.85,fill:1.3,rays:.89,windows:1.15,neon:1.72,env:.78,
    stars:.1,aurora:0,cloudSea:0,sunX:.02,sunY:.33,rain:0
  },
  solaris:{
    zenith:'#354e66',sky:'#7794a7',horizon:'#deb78c',fog:'#bd905f',sun:'#efd6ac',
    ambient:'#dfcbb0',ground:'#a57d59',deep:'#524336',beam:'#c58a4a',secondary:'#e3d2b2',
    density:.00115,exposure:.84,direct:3.45,fill:1.38,rays:.55,windows:.3,neon:1.12,env:.86,
    stars:0,aurora:0,cloudSea:0,sunX:-.113,sunY:.395,rain:0
  },
  orbital:{
    zenith:'#101c2a',sky:'#344d66',horizon:'#bfd5e6',fog:'#849eb3',sun:'#dde8ef',
    ambient:'#b5c9d9',ground:'#445565',deep:'#1a2b3d',beam:'#a5ccda',secondary:'#afc8e0',
    density:.00091,exposure:.98,direct:2.15,fill:1.31,rays:.73,windows:1.2,neon:1.45,env:.88,
    stars:1,aurora:1,cloudSea:1,sunX:.07,sunY:.3,rain:0
  }
}
const decode=p=>Object.fromEntries(Object.entries(p).filter(([k])=>k!=='name')
  .map(([k,v])=>[k,typeof v==='string'?hexToRgb(v):+v]))
const base=biomes.map(b=>decode(palettes[b.id]))
const layers={rain:decode(weather.rain),dusk:decode(weather.dusk)}
export function blendPalette({from,to,mix},weatherId='morning'){
  const a=base[from],b=base[to],colorMix=ease(mix),p={}
  const rain=weatherId==='rain',layer=layers[weatherId],weight=rain?.54:.44
  const orbital=lerp(+(from===3),+(to===3),colorMix)
  const tint=weight*(weatherId==='dusk'?1-.72*orbital:1)
  for(const k in a){
    const color=Array.isArray(a[k])
    let v=color?mixRgb(a[k],b[k],colorMix):lerp(a[k],b[k],mix)
    if(layer){
      // Preserve the identifying hue on the horizon and in the distance.
      if(color)v=mixRgb(v,layer[k],tint*(k==='fog'?.58:k==='horizon'?.52:1))
      else if(k==='density')v*=rain?1.15:1.1
      else if(k==='rain')v=+rain
      else if(k==='windows'||k==='neon')v+=layer[k]*weight
      else if(k==='direct'&&rain)v*=.55
      else if(k in layer)v=lerp(v,layer[k],weight)
      else if(rain)v*=.55
    }
    p[k]=v
  }
  return p
}
export function resolvePalette(biomeId,weatherId){
  const i=biomes.findIndex(b=>b.id===biomeId)
  return blendPalette({from:i,to:i,mix:0},weatherId)
}
