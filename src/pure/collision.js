import { L,point,deltaS,wrapS,radius,straight } from './circuit.js'
import {waterWidth,duneHeight,biomes,sectionWidth,ease} from './biomes.js'
import {collectorSpires,gantries} from './solarisLayout.js'
import {railHeight} from './cityLayout.js'
import {closedSpline} from './spline.js'
import { clamp } from './camera.js'
import { climb,MAX_VY } from './altitude.js'

export const bodyRadius=2.6
export function obb(kind,s,lateral,w,d,bottom,top){
  return {kind,s,lateral,...point(s,lateral),hw:w/2,hd:d/2,bottom,top}
}
export function colliders(layout){
  const items=[]
  for(const v of layout.buildings){
    if(v.row===0||v.row===1&&Math.abs(v.lateral)<84)
      items.push(obb('building',v.s,v.lateral,v.w+2.8,v.d+1.6,0,v.h+2))
  }
  for(const b of layout.bridges){
    items.push(obb('deck',b.s,0,76,b.d+1.8,b.base,b.base+b.h))
    for(const k of [-1,1]){
      items.push(obb('pier',b.s,30*k,4,b.d+1.2,0,b.base))
      items.push(obb('tower',b.s,47*k,28,b.d+21.5,0,b.towerHeight))
    }
  }
  const rail=closedSpline(layout.track)
  for(let d=0;d<rail.length;d+=5){
    const p=rail.sampleAt(d/rail.length),v=rail.tangent(d/rail.length)
    const s=straight/2-p.z,flat=Math.hypot(v.x,v.z)
    const box=obb('rail',s,p.x,2.8,5.2,p.y-1.12-Math.abs(v.y)*2.6,p.y+.1+Math.abs(v.y)*2.6)
    items.push({...box,nx:-v.z/flat,nz:v.x/flat,tx:v.x/flat,tz:v.z/flat})
  }
  for(const sign of [-1,1]){
    items.push(obb('tower',122,56*sign,23,28,0,242))
    items.push(obb('arch',1180,81*sign,6,6,0,88))
    for(const s of layout.ribs)items.push(obb('arch',s,64*sign,3,3,0,62))
  }
  for(const s of layout.supports)items.push(obb('support',s,-78,9,11,0,158))
  for(const p of layout.landmarks){
    if(p.clearance)continue
    const w={tower:38,jelly:19,obelisk:68,focus:22,tether:28}[p.kind]
    items.push(obb(p.kind,p.s,p.lateral,w,w,0,p.height))
  }
  // The cruise camera can rise above the vehicle's altitude limit.
  for(const g of gantries)items.push(obb('gantry',g.s,0,g.span,14,g.bottom,95))
  for(const t of collectorSpires)items.push(obb('collector',t.s,t.lateral,2*t.halfWidth,2*t.halfDepth,0,t.height))
  return items
}
function local(p,b){
  const dx=p.x-b.x,dz=p.z-b.z
  return [dx*b.nx+dz*b.nz,dx*b.tx+dz*b.tz]
}
export function clearance(p,b){
  const [x,z]=local(p,b)
  return Math.hypot(Math.max(0,Math.abs(x)-b.hw),Math.max(0,Math.abs(z)-b.hd),
    Math.max(0,b.bottom-p.y,p.y-b.top))
}
// Contact normal points out of the nearest face, including for starts inside.
export function contact(p,b,r=bodyRadius){
  if(p.y+1.6<=b.bottom||p.y-1.2>=b.top)return null
  const [x,z]=local(p,b)
  if(Math.abs(x)>=b.hw+r||Math.abs(z)>=b.hd+r)return null
  let dx=x-clamp(x,-b.hw,b.hw),dz=z-clamp(z,-b.hd,b.hd)
  const m=Math.hypot(dx,dz)
  if(m>=r)return null
  let depth=r-m
  if(m>0){dx/=m;dz/=m}
  else if(b.hw-Math.abs(x)<b.hd-Math.abs(z)){
    dx=Math.sign(x)||1;depth+=b.hw-Math.abs(x)
  }else{dz=Math.sign(z)||1;depth+=b.hd-Math.abs(z)}
  return {depth,nx:dx*b.nx+dz*b.tx,nz:dx*b.nz+dz*b.tz}
}
export function slide(vx,vz,nx,nz){
  const vn=Math.min(0,vx*nx+vz*nz)
  return {vx:vx-vn*nx,vz:vz-vn*nz,impact:clamp(-vn/28,0,1)}
}
export const bankLimit=(s,alt)=>alt<2.6?waterWidth(s)-1.5:46
export function surfaceFloor(s,lateral){
  const x=Math.abs(lateral),desert=biomes[2]
  if(x<=desert.surface.halfWidth-1.5)return 1.8
  if(s>=desert.start-48&&s<desert.start)return 1.8+.8*ease((s-desert.start+48)/48)
  if(s>=desert.start&&s<desert.end){
    const d=x-sectionWidth(s)
    return d>0?Math.max(2.6,duneHeight(s,d)+1.32):2.6
  }
  return 1.8
}
export function collision(items){
  const count=136, step=L/count
  const bins=Array.from({length:count},(_,i)=>items.filter(b=>Math.abs(deltaS(b.s,(i+.5)*step))<77))
  const nearby=s=>bins[Math.floor(wrapS(s)/step)%count]
  const stats={count:0,impact:0,shake:0}
  const p={}
  let assist=0,escape=0,resume=0
  function reset(){assist=escape=resume=0;stats.count=stats.impact=stats.shake=0}
  function move(c,dt,input=0){
    const n=Math.max(1,Math.ceil((c.speed+Math.abs(c.vl)+MAX_VY)*dt/1.15))
    const t=dt/n
    let impact=0
    for(let i=0;i<n;i++){
      const old=c.alt
      if(assist>0){
        // Redirect head-on momentum along a free edge, then resume forward motion.
        assist-=t
        if(escape){
          c.vl=escape
          const gap=c.alt-railHeight(c.s)
          if(c.s<straight&&Math.abs(c.lateral)>32&&gap>-3&&gap<1.4)c.vy=-MAX_VY
        }else c.vy=resume>0?MAX_VY:-MAX_VY
      }
      c.travel+=c.speed*t;c.s=wrapS(c.travel)
      c.lateral+=c.vl*t
      climb(c,assist>0&&!escape?Math.sign(resume):input,t)
      if(old>=2.6&&c.alt<2.6&&Math.abs(c.lateral)>bankLimit(c.s,2)){
        c.alt=2.6;impact=Math.max(impact,-c.vy/20);c.vy=0
      }
      const ground=surfaceFloor(c.s,c.lateral)
      if(c.alt<ground&&(old>=2.6||c.s-c.speed*t<biomes[2].start)){
        c.alt=ground;c.vy=Math.max(c.vy,0)
      }
      const limit=bankLimit(c.s,c.alt)
      if(Math.abs(c.lateral)>limit){
        const sign=Math.sign(c.lateral)
        c.lateral=sign*limit
        if(c.vl*sign>0){impact=Math.max(impact,Math.abs(c.vl)/26);c.vl=0}
      }
      const group=nearby(c.s)
      for(let iter=0;iter<6;iter++){
        let active=false
        for(const b of group){
          if(Math.abs(b.lateral-c.lateral)>b.hw+7||Math.abs(deltaS(c.s,b.s))>b.hd*1.42+6)continue
          point(c.s,c.lateral,c.alt,p)
          const hit=contact(p,b)
          if(!hit)continue
          active=true
          const down=c.alt+1.6-b.bottom,up=b.top+1.2-c.alt
          const y=down<up?b.bottom-1.601:b.top+1.201
          if(y>=1.8&&y<=58&&(old+1.6<=b.bottom+.0001||old-1.2>=b.top-.0001||
            Math.min(up,down)<hit.depth)){
            c.alt=y
            impact=Math.max(impact,Math.abs(c.vy)/16)
            c.vy=0;continue
          }
          const side=p.nx*hit.nx+p.nz*hit.nz,long=p.tx*hit.nx+p.tz*hit.nz
          const scale=c.s%(L/2)>straight?1-c.lateral/radius:1
          c.lateral=clamp(c.lateral+side*(hit.depth+.002),-limit,limit)
          c.travel+=long*(hit.depth+.002)/scale
          c.s=wrapS(c.travel)
          const v=slide(c.vl,c.speed*scale,side,long)
          impact=Math.max(impact,v.impact)
          if(long<-.58&&assist<=0&&c.speed>.01){
            const vertical=b.kind==='deck'||b.kind==='rail'||b.kind==='arch'
            escape=vertical?0:-Math.sign(c.lateral||1)*20
            resume=Math.max(10,c.speed*.8)*(down<up?-1:1)
            assist=vertical?Math.min(.65,(Math.min(up,down)+.9)/MAX_VY):.56
          }
          c.vl=v.vx;c.speed=Math.max(0,v.vz/scale)
        }
        if(!active)break
      }
      if(resume&&assist<=0){
        c.speed=Math.max(c.speed,Math.abs(resume));resume=0
      }
    }
    stats.shake=Math.max(0,stats.shake-dt)
    if(impact>.045&&!stats.shake){
      stats.count++;stats.impact=Math.min(1,impact);stats.shake=.22;c.speed*=.87
      return stats.impact
    }
    return 0
  }
  return {move,reset,stats,nearby}
}
