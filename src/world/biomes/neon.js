import {approachPoint,approaches} from '../../pure/landmarks.js'
import {skyline} from './common.js'
import * as T from 'three'
import { mulberry32 } from '../../pure/prng.js'
import {point,straight} from '../../pure/circuit.js'
import { boxes, model } from '../geometry.js'
import { canvas, texture } from '../textures.js'
import {strip} from '../strips.js'
import {sectionWidth} from '../../pure/biomes.js'

function marquees(scene){
  const words=['新港','霓虹湾','星际','云端','星航','光速','长风','不夜城']
  const colors=['#5fb8c9','#8a9fb0','#cf9a5e','#83bdb6']
  const ctx=canvas(1024,512),geo=new T.PlaneGeometry(1,1)
  ctx.textAlign='center';ctx.textBaseline='middle'
  words.forEach((word,i)=>{
    ctx.save();ctx.translate(i*128,0)
    ctx.fillStyle='#061126';ctx.fillRect(0,0,128,512)
    ctx.lineWidth=4;ctx.shadowBlur=11
    ctx.fillStyle=ctx.strokeStyle=ctx.shadowColor=colors[i%4]
    ctx.strokeRect(7,7,114,498)
    for(let j=0;j<6;j++)ctx.fillRect(24+j*14,35,9,21)
    ctx.font='900 88px sans-serif'
    Array.from(word).forEach((ch,j)=>ctx.fillText(ch,64,68+350*(j+.5)/word.length))
    ctx.font='italic 900 34px sans-serif';ctx.fillText('2186',64,458)
    ctx.restore()
  })
  ctx.fillStyle='#07123630'
  for(let y=0;y<512;y+=4)ctx.fillRect(0,y,1024,1)
  const mat=new T.MeshBasicMaterial({map:texture(ctx),side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv.x=(.008+.984*uv.x+mod(float(gl_InstanceID),8.))/8.;`)
  }
  const panels=new T.InstancedMesh(geo,mat,58),o=new T.Object3D()
  for(let i=0;i<panels.count;i++){
    const s=i<54?52+i*20.2:1215+Math.floor((i-54)/2)*34
    const side=i%2?1:-1,p=point(s,side*(sectionWidth(s)+8))
    o.position.set(p.x,i<54?17+i%5*4:22+i%2*6,p.z)
    o.rotation.y=p.yaw-side*.76
    o.scale.set(5.6+i%4*.74,22+i%4*3,1);o.updateMatrix()
    panels.setMatrixAt(i,o.matrix)
  }
  scene.add(panels)
  return mat
}

export function neon(scene,far,layout,m){
  const {box,build}=boxes(scene),round=model(scene),rand=mulberry32(342)
  const aqua=m.light(0x5fb8c9),gold=m.light(0xcf9a5e),red=m.light(0xb5543f),slate=m.light(0x8a9fb0)
  const signs=marquees(scene)
  // Local X to the right, local Z back along the circuit.
  function local(p){
    return (mat,x,y,z,w,h,d,rz=0,tint=0xffffff,ry=0)=>
      box(mat,p.x+p.nx*x-p.tx*z,y,p.z+p.nz*x-p.tz*z,w,h,d,rz,p.yaw+ry,0,tint)
  }
  for(const p of layout.buildings){
    const {w,d,h,type,side:s,row}=p,b=local(p)
    const accent=rand()<.48?aqua:rand()<.27?gold:slate
    const edge=-s*w/2, offset=(rand()-.5)*w*.5
    const tint=new T.Color().setHSL(.54+rand()*.07,.05+rand()*.11,.58+rand()*.39)
    b(m[type],0,h/2,0,w,h,d,0,tint)
    if(type!=='glass'){
      b(m.glass,0,h*.53,0,w*(.38+rand()*.42),h*.9,d+.28)
      b(m.glass,edge,h*.52,0,.35,h*.87,d*.65)
    }
    b(rand()<.5?m.steel:m.alloy,offset,h*.51,0,w*.11,h*1.02,d+1.35)
    b(m.dark,0,h-.35,0,w+.8,1.3,d+.8)
    b(m.steel,0,h+1,0,w*.74,2,d*.68)
    const gap=row?56:rand()<.5?14:23
    for(let y=6;y<h-3;y+=gap){
      b(m.steel,0,y,0,w+.62,1,d+.62)
      if(rand()<.48)b(accent,0,y+.57,0,w+.43,.17,d+.43)
    }
    if(rand()<.52){
      const ht=rand()*14+3
      b(m.steel,offset,h+ht*.5,0,1.4,ht,1.4)
      b(red,offset,h+ht,0,.74,.68,.74)
    }
    if(!row){
      for(const k of [-1,1]){
        b(m.steel,edge,h*.51,k*(d/2-1),1.2,h*1.02,1.6)
        b(accent,edge-s*.67,h*.63,k*(d/2-1),.21,h*.54,.32)
      }
      b(accent,offset,h*.56,d/2+.71,.34,h*.8,.22)
      b(m.stone,edge,4,0,2,8,d*.93)
      b(m.glass,edge-s,4,0,.34,6,d*.87)
      b(m.dark,edge,8,0,3,1,d)
      b(accent,edge-s*1.5,7.85,0,.2,.33,d*.94)
    }
  }
  // The last canal lights continue into the first glass bay.
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const s=1138+i*16,b=local(point(s,side*(sectionWidth(s)+.5)))
      const h=10+Math.sin(i*.46)*7
      b(m.dark,0,h/2,0,1.15,h,1.45)
      b(side>0?slate:aqua,0,h/2,.83,.46,h,.32)
      b(side>0?aqua:slate,0,h,0,1.26,.45,2.03)
      if(i<7)b(side>0?slate:aqua,0,1,-8,.42,.5,16.3)
    }
  }
  const disc=(mat,p,y,a,b,h)=>round.add(mat,new T.CylinderGeometry(a,b,h,36).translate(p.x,y,p.z))
  const hoop=(mat,p,y,r,w)=>round.add(mat,new T.TorusGeometry(r,w,5,48).rotateX(Math.PI/2).translate(p.x,y,p.z))
  for(const side of [-1,1]){
    round.add(m.bank,strip((w,j)=>[side*(j===(side>0?1:0)?164:w),1.1],0,straight))
    round.add(m.steel,strip((w,j)=>[side*w,(side>0?j:1-j)*1.34-.2],0,straight))
    round.add(aqua,strip((w,j)=>[side*(w-.04),(side>0?j:1-j)*.17+.92],0,straight))
    for(let i=0;i<64;i++){
      const s=i*straight/64,w=sectionWidth(s),a=point(s,side*(w+.45)),b=local(a)
      const q=point(s+straight/64,side*(sectionWidth(s+straight/64)+.45))
      const len=Math.hypot(a.x-q.x,a.z-q.z)
      const line=(mat,y,width,h)=>box(mat,(a.x+q.x)*.5,y,(a.z+q.z)*.5,width,h,len+.04,0,Math.atan2(a.x-q.x,a.z-q.z))
      line(m.dark,1.35,1,.58);line(m.alloy,2.4,.13,.17)
      for(let j=0;j<4;j++)box(m.steel,a.x+(q.x-a.x)*j/4,2,a.z+(q.z-a.z)*j/4,.17,.94,.21)
      b(m.steel,side*1.7,4,0,.23,6,.25)
      b(m.alloy,side*1.05,6.9,0,1.65,.35,.34,.18*side)
      b(gold,side*1.05,6.66,0,1.6,.16,.37,.18*side)
      b(gold,0,1.73,0,.75,.19,.55)
    }
  }
  for(const [i,bridge] of layout.bridges.entries()){
    const {s,base,h,d,towerHeight:H}=bridge,b=local(point(s))
    const neon=[gold,slate,aqua][i]
    for(const side of [-1,1]){
      const x=side*47
      b(m.glass,x,H/2,0,27,H,d+17)
      b(m.dark,x+side*4,H*.51,0,11,H*1.02,d+20)
      for(let j=0;j<4;j++){
        const X=x+side*(j*7-10),height=H+6-j*3
        b(m.alloy,X,height/2,0,1.9,height,d+21)
        b(j%2?aqua:neon,X,height/2,(d+21.4)*.5,.51,height,.37)
      }
      for(let y=8;y<H;y+=16){
        b(m.dark,x,y,0,28,1.6,d+21)
        b(neon,x,y-.93,0,28,.32,d+21)
      }
      b(m.alloy,x,H+8,0,1.8,28,1.8);b(red,x,H+22,0,1.1,1.1,1.1)
      b(m.steel,side*30,base/2,0,4,base,d+.8)
      b(neon,side*30,base/2,d/2+.55,.46,base,.33)
    }
    function deck(y,thickness){
      b(m.glass,0,y,0,76,thickness,d)
      for(const k of [-1,1]){
        b(m.steel,0,y+k*(thickness/2-.35),0,76,.7,d+1.5)
        b(neon,0,y+k*(thickness/2-.25),0,76,.33,d+1.8)
      }
      for(let j=-8;j<=8;j++)b(m.champagne,j*4,y,0,.48,thickness,d+.15,(j%2?1:-1)*.48)
    }
    deck(base+h/2,h)
  }
  const farBox=boxes(far),twins=point(122)
  for(const k of [-1,1]){
    const x=56*k
    farBox.box(m.glass,x,117,twins.z,23,234,28)
    for(const dx of [-11,11]){
      farBox.box(m.alloy,x+dx,121,twins.z,2,242,30)
      farBox.box(k>0?slate:aqua,x+dx,119,twins.z+15.2,.85,238,.5)
    }
    for(let y=20;y<230;y+=20)farBox.box(aqua,x,y,twins.z,24,1,29)
  }
  farBox.box(m.dark,0,78,twins.z,96,18,15)
  for(const y of [69,87])farBox.box(gold,0,y,twins.z,96,.65,16)
  const ctx=canvas(768,192)
  ctx.fillStyle='#051934';ctx.fillRect(0,0,768,192)
  ctx.font='italic 900 176px sans-serif';ctx.textAlign='center';ctx.fillStyle='#8ac7cc';ctx.fillText('2 1 8 6',384,160)
  const panel=new T.Mesh(new T.PlaneGeometry(68,17),new T.MeshBasicMaterial({map:texture(ctx),color:new T.Color(3,3,3)}))
  panel.position.set(0,78,twins.z+8.1);far.add(panel)
  for(const [lat,h] of approaches.neon){
    const p=approachPoint(0,lat)
    farBox.box(m.glass,p.x,h/2,p.z,32,h,34,0,p.yaw)
    for(const k of [-1,1]){
      const q=approachPoint(0,lat+k*15.7)
      farBox.box(k<0?slate:aqua,q.x,h*.5,q.z,1.7,h,36,0,q.yaw)
    }
    farBox.box(aqua,p.x,h,p.z,33,2,35,0,p.yaw)
  }
  const west=approachPoint(0)
  farBox.box(m.dark,west.x,131,west.z,105,17,18,0,west.yaw)
  farBox.box(slate,west.x,123,west.z,105,2,20,0,west.yaw)
  farBox.build()
  for(const p of layout.platforms){
    const {y,radius:r}=p
    disc(m.dark,p,y,r,r*.62,3);disc(m.alloy,p,y+1.5,r,r,.6)
    hoop(aqua,p,y+1.1,r,.28);hoop(gold,p,y-1.55,r*.62,.26)
    for(let i=0;i<12;i++)box(gold,p.x+Math.cos(i*.524)*r,y+2,p.z+Math.sin(i*.524)*r,.48,1,.48)
  }
  build();round.finish()
  const tower=skyline(far,m,0x7297bc)
  const p=layout.spire,h=p.height
  tower.pillar(p,0,h*.84,19,6)
  tower.pillar(p,h*.84,h*.16,7,1)
  tower.pillar(p,h*.7,15,14,24,0x619aaf,1.6)
  for(let i=0;i<7;i++)tower.hoop(p,22+i*26,19-i*.79,.73,i%2?0xcf9a5e:0x5fb8c9,2.5)
  tower.hoop(p,h*.7+15,24,.95,0xc08361,2.7)
  tower.finish()
  return (w,t)=>{
    aqua.color.set(0x5fb8c9).lerp(w.beam,.47).multiplyScalar(w.neon*1.13)
    slate.color.set(0x8a9fb0).multiplyScalar(w.neon*.95)
    gold.color.set(0xcf9a5e).multiplyScalar(w.neon*1.28)
    red.color.set(0xb5543f).multiplyScalar(1.8+Math.sin(4*t)*.85)
    signs.color.setScalar((.82+w.neon)*(.95+.05*Math.sin(t*2)))
  }
}
