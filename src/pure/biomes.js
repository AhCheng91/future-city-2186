import {lengths,wrapS,L} from './circuit.js'
import {weather} from './weather.js'

export const biomes=[
  ['neon','霓虹运河城','Neon Canal Core','#67faff',19],
  ['abyss','深海穹顶','Abyssal Glass Dome','#3ff0d8',24],
  ['solaris','沙海巨塔','Solaris Dune Spire','#ffb24d',12],
  ['orbital','云端轨道','Orbital Sky Ring','#c2a6ff',16],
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
    zenith:'#120a3a',sky:'#3a1a6e',horizon:'#ff3790',fog:'#391563',sun:'#ffb46a',
    ambient:'#7de6ff',ground:'#2a1b52',deep:'#070a24',beam:'#38efff',secondary:'#ffb04d',
    density:.00155,exposure:1.02,direct:2.6,fill:1.15,rays:1.45,windows:4.6,neon:3.6,env:.85,
    stars:.35,aurora:0,cloudSea:0,sunX:-.04,sunY:.19,rain:0
  },
  abyss:{
    zenith:'#03202e',sky:'#0b5566',horizon:'#34d9c8',fog:'#06635f',sun:'#7ff5e0',
    ambient:'#5fe8d8',ground:'#062c3a',deep:'#02141d',beam:'#2ff0d8',secondary:'#8f7bff',
    density:.00195,exposure:.98,direct:1.9,fill:1.35,rays:1.15,windows:1.4,neon:2.4,env:.8,
    stars:.1,aurora:0,cloudSea:0,sunX:.02,sunY:.33,rain:0
  },
  solaris:{
    zenith:'#235ba6',sky:'#4e95d4',horizon:'#ffb543',fog:'#cb9052',sun:'#ffd27a',
    ambient:'#ffe6c2',ground:'#b98748',deep:'#6b4a22',beam:'#ffb347',secondary:'#ffe2a6',
    density:.00115,exposure:.89,direct:4.2,fill:1.55,rays:1.55,windows:.3,neon:1.3,env:1.05,
    stars:0,aurora:0,cloudSea:0,sunX:.13,sunY:.22,rain:0
  },
  orbital:{
    zenith:'#070b2e',sky:'#232a80',horizon:'#ef9bfe',fog:'#6665bb',sun:'#dfe7ff',
    ambient:'#a8b4ff',ground:'#2c2f6e',deep:'#0b0f33',beam:'#a6dcff',secondary:'#d9c2ff',
    density:.00085,exposure:1.04,direct:2.2,fill:1.25,rays:1.15,windows:1.6,neon:2.8,env:.95,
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
  for(const k in a){
    const color=Array.isArray(a[k])
    let v=color?mixRgb(a[k],b[k],colorMix):lerp(a[k],b[k],mix)
    if(layer){
      // Preserve the identifying hue on the horizon and in the distance.
      if(color)v=mixRgb(v,layer[k],weight*(k==='fog'?.58:k==='horizon'?.8:1))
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
