import * as T from 'three'
import { mulberry32 } from '../pure/prng.js'
import { L,point,waterWidth } from '../pure/circuit.js'
import { boxes, model } from './geometry.js'
import { canvas, texture } from './textures.js'
import { strip } from './strips.js'

function marquees(scene){
  const words=['新港','霓虹湾','星际','云端','星航','光速','长风','不夜城']
  const colors=['#38efff','#ff3598','#ffba56','#46ffcf']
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
  const panels=new T.InstancedMesh(geo,mat,76),o=new T.Object3D()
  for(let i=0;i<panels.count;i++){
    const s=i<36?36+i*18.2:716+(i-36)*50
    const side=i%2?1:-1,p=point(s,side*(waterWidth(s)+8))
    o.position.set(p.x,17+i%5*4,p.z)
    o.rotation.y=p.yaw-side*.76
    o.scale.set(4.6+i%4*.74,19+i%4*3,1);o.updateMatrix()
    panels.setMatrixAt(i,o.matrix)
  }
  scene.add(panels)
  return mat
}

export function buildCity(scene,layout,m){
  const {box,build}=boxes(scene),round=model(scene),rand=mulberry32(342)
  const aqua=m.light(0x26ebff),gold=m.light(0xffaf54),red=m.light(0xff2043),pink=m.light(0xff2495)
  const signs=marquees(scene)
  // Local X to the right, local Z back along the circuit.
  function local(p){
    return (mat,x,y,z,w,h,d,rz=0,tint=0xffffff,ry=0)=>
      box(mat,p.x+p.nx*x-p.tx*z,y,p.z+p.nz*x-p.tz*z,w,h,d,rz,p.yaw+ry,0,tint)
  }
  for(const p of layout.buildings){
    const {w,d,h,type,side:s,row}=p,b=local(p)
    const accent=rand()<.5?aqua:rand()<.65?gold:pink
    const edge=-s*w/2, offset=(rand()-.5)*w*.5
    const tint=new T.Color().setHSL(.54+rand()*.07,.11+rand()*.2,.58+rand()*.39)
    b(m[type],0,h/2,0,w,h,d,0,tint)
    if(type!=='glass'){
      b(m.glass,0,h*.53,0,w*(.38+rand()*.42),h*.9,d+.28)
      b(m.glass,edge,h*.52,0,.35,h*.87,d*.65)
    }
    b(rand()<.5?m.steel:m.alloy,offset,h*.51,0,w*.11,h*1.02,d+1.35)
    b(m.dark,0,h-.35,0,w+.8,1.3,d+.8)
    b(m.steel,0,h+1,0,w*.74,2,d*.68)
    const gap=row?42:rand()<.5?14:23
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
  const disc=(mat,p,y,a,b,h)=>round.add(mat,new T.CylinderGeometry(a,b,h,36).translate(p.x,y,p.z))
  const hoop=(mat,p,y,r,w)=>round.add(mat,new T.TorusGeometry(r,w,5,48).rotateX(Math.PI/2).translate(p.x,y,p.z))
  // Fill the island between the inner banks for the aerial camera.
  box(m.bank,210,-.1,0,94,2.4,704)
  for(const z of [-350,350])disc(m.bank,{x:210,z},-.1,47,47,2.4)
  for(const side of [-1,1]){
    round.add(m.bank,strip((w,j)=>[side*(j===(side>0?1:0)?164:w),1.1]))
    round.add(m.steel,strip((w,j)=>[side*w,(side>0?j:1-j)*1.34-.2]))
    round.add(aqua,strip((w,j)=>[side*(w-.04),(side>0?j:1-j)*.17+.92]))
    for(let i=0;i<136;i++){
      const s=i*L/136,w=waterWidth(s),a=point(s,side*(w+.45)),b=local(a)
      const q=point(s+L/136,side*(waterWidth(s+L/136)+.45))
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
    const neon=[gold,pink,aqua][i]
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
    if(!i){
      deck(92,11)
      for(const k of [-1,1])b(m.champagne,k*27,78,0,3,34,12,k*.67)
      const ctx=canvas(512,128)
      ctx.fillStyle='#092540';ctx.fillRect(0,0,512,128)
      ctx.font='italic 900 122px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffca63';ctx.fillText('2186',256,110)
      const panel=new T.Mesh(new T.PlaneGeometry(28,8),new T.MeshBasicMaterial({map:texture(ctx),color:new T.Color(3,3,3)}))
      const p=point(s-9.5)
      panel.position.set(p.x,92,p.z);panel.rotation.y=p.yaw;scene.add(panel)
    }
  }
  for(const p of layout.platforms){
    const {y,radius:r}=p
    disc(m.dark,p,y,r,r*.62,3);disc(m.alloy,p,y+1.5,r,r,.6)
    hoop(aqua,p,y+1.1,r,.28);hoop(gold,p,y-1.55,r*.62,.26)
    for(let i=0;i<12;i++)box(gold,p.x+Math.cos(i*.524)*r,y+2,p.z+Math.sin(i*.524)*r,.48,1,.48)
  }
  const p=layout.spire,h=p.height
  disc(m.steel,p,h*.42,6,19,h*.84);disc(m.alloy,p,h*.85,1,7,h*.3)
  disc(m.glass,p,h*.73,24,14,14)
  hoop(aqua,p,h*.73+7,24,.95);hoop(gold,p,h*.73-7,15,.72);hoop(red,p,h,2,1)
  for(let i=0;i<6;i++)hoop(i%2?gold:aqua,p,28+i*27,19-i*1.4,.58)
  for(let j=0;j<9;j++){
    const a=j*Math.PI*2/9
    const x=p.x+Math.cos(a)*17,z=p.z+Math.sin(a)*17
    box(m.champagne,x,65,z,2.5,128,2.5,0,-a)
    box(aqua,x+Math.cos(a)*1.35,65,z+Math.sin(a)*1.35,.56,125,.56,0,-a)
  }
  disc(m.dark,p,69,29,19,9);disc(m.glass,p,76,29,29,6)
  hoop(gold,p,72,29,.73);hoop(aqua,p,79,29,.9)
  for(const s of [1555,1665,1775]){
    const q=point(s)
    for(const [mat,r,w] of [[m.alloy,33,1.85],[pink,31,.46],[gold,35,.54]]){
      round.add(mat,new T.TorusGeometry(r,w,6,56,Math.PI).rotateY(q.yaw).translate(q.x,1.1,q.z))
    }
    for(const side of [-1,1]){
      const lamp=point(s+24,side*31)
      disc(m.steel,lamp,16,1,3.5,32);disc(m.glass,lamp,33,3,2,4)
      hoop(gold,lamp,35,3,.48);hoop(aqua,lamp,31,2.8,.4)
      for(let j=0;j<6;j++){
        const jet=point(s+j*5,side*25),ht=4+7*Math.sin(j*.56)
        disc(aqua,jet,ht/2,.08,.31,ht)
      }
    }
  }
  for(const s of [2130,2310,2490,2630]){
    const b=local(point(s))
    b(m.steel,28,31,0,1.75,62,3);b(gold,27,33,0,.36,59,2)
    b(m.alloy,27,17,0,6,1.4,62)
    for(const k of [-1,1])for(let i=0;i<4;i++){
      const dz=k*(12+i*6),dy=26+i*4,o=point(s,27)
      box(aqua,o.x-o.tx*dz/2,18+dy/2,o.z-o.tz*dz/2,.18,Math.hypot(dz,dy),.2,0,o.yaw,-Math.atan2(dz,dy))
    }
  }
  build();round.finish()
  return (w,t)=>{
    aqua.color.set(0x31dfff).multiplyScalar(w.neon*1.18)
    pink.color.set(0xff1784).multiplyScalar(w.neon*1.4)
    gold.color.set(0xffac47).multiplyScalar(w.neon*1.65)
    red.color.set(0xff2030).multiplyScalar(2+Math.sin(4*t)*1.4)
    signs.color.setScalar((2+w.neon)*(.95+.05*Math.sin(t*2)))
  }
}
