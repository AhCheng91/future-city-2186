import * as T from 'three'
import { mulberry32 } from '../pure/prng.js'
import { boxes, model } from './geometry.js'
import { canvas, texture } from './textures.js'

function sign(scene,label, color,x,y,z,w,h,rotation,vertical=true) {
  const ctx=canvas(vertical?180:660,vertical?768:172), W=ctx.canvas.width,H=ctx.canvas.height
  ctx.fillStyle='#031226dc'
  ctx.fillRect(0,0,W,H)
  ctx.textAlign='center'; ctx.textBaseline='middle'
  ctx.shadowColor=color; ctx.shadowBlur=18; ctx.fillStyle=color
  ctx.strokeStyle=color; ctx.lineWidth=4
  ctx.strokeRect(7,7,W-14,H-14)
  if(vertical){
    ctx.font='900 125px sans-serif'
    Array.from(label).forEach((letter,i)=>ctx.fillText(letter,W/2,90+570*(i+.5)/label.length))
    ctx.font='bold 44px sans-serif'
    ctx.fillText('2186',W/2,710)
    for(let i=0;i<7;i++) ctx.fillRect(28+i*19,48,10,24)
  }else{
    ctx.font='italic 900 144px sans-serif'
    ctx.fillText(label,W/2,H*.53)
    for(const side of [-1,1]) for(let i=0;i<3;i++) ctx.fillRect(W/2+side*(215+i*28),42,15,84)
  }
  ctx.shadowBlur=0; ctx.fillStyle='#070d292f'
  for(let i=0;i<H;i+=4) ctx.fillRect(0,i,W,1)
  const mat=new T.MeshBasicMaterial({map:texture(ctx),transparent:true,depthWrite:false,side:T.DoubleSide})
  mat.forceSinglePass=true
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  panel.rotation.y=rotation; panel.position.set(x,y,z)
  scene.add(panel)
  return mat
}

export function buildCity(scene, layout, m) {
  const {box,build}=boxes(scene), round=model(scene), rand=mulberry32(342)
  const aqua=m.light(0x26ebff), gold=m.light(0xffaf54), red=m.light(0xff2043), pink=m.light(0xff2495)
  const signs=[]
  function disc(material,x,y,z,top,bottom,height) {
    round.add(material,new T.CylinderGeometry(top,bottom,height,64).translate(x,y,z))
  }
  function ring(material,x,y,z,r,tube) {
    round.add(material,new T.TorusGeometry(r,tube,6,72).rotateX(Math.PI/2).translate(x,y,z))
  }
  for (const {x,z,w,d,h,type,side:s,row} of layout.buildings) {
    const accent = rand()<.55 ? aqua : rand()<.65 ? gold : pink
    const edge=x-s*w/2, front=z+d/2
    const tint=new T.Color().setHSL(.54+rand()*.07,.11+rand()*.2,.58+rand()*.39)
    box(m[type],x,h/2,z,w,h,d,0,0,0,tint)
    if(type!=='glass') {
      const glassWidth=w*(.38+rand()*.42)
      box(m.glass,x,h*.53,z,glassWidth,h*.9,d+.28)
      box(m.glass,edge,h*.52,z,.35,h*.87,d*.65)
    }
    // Staggered elevator cores and wraparound mechanical floors.
    const offset=(rand()-.5)*w*.5
    box(rand()<.5?m.steel:m.alloy,x+offset,h*.51,z,w*.11,h*1.02,d+1.35)
    box(m.dark,x,h-.35,z,w+.8,1.3,d+.8)
    box(m.steel,x,h+1,z,w*.74,2,d*.68)
    const gap=rand()<.5?12:22
    for(let y=5;y<h-3;y+=gap){
      box(m.steel,x,y,z,w+.62,1,d+.62)
      if(rand()<.45) box(accent,x,y+.57,z,w+.43,.14,d+.43)
    }
    if(rand()<.65) {
      const ht=rand()*13+2
      box(m.steel,x+offset,h+ht*.5,z,2,ht,2)
      box(m.alloy,x+offset,h+ht,z,.34,ht,.34)
      box(red,x+offset,h+ht*1.5,z,.66,.68,.66)
    }
    if(row===0){
      for(const sign of [-1,1]){
        box(m.steel,edge,h*.51,z+sign*(d/2-1),1.2,h*1.02,1.6)
        box(accent,edge-s*.67,h*.63,z+sign*(d/2-1),.18,h*.54,.26)
      }
      box(accent,x+offset,h*.56,front+.71,.34,h*.8,.22)
      box(m.stone,edge,4,z,4,8,d*.93)
      box(m.glass,edge-s*2,4,z,.34,6,d*.87)
      box(m.dark,edge-s,8,z,5,1,d)
      box(accent,edge-s*3.5,7.85,z,.2,.33,d*.94)
      for(let i=0;i<5;i++) box(m.alloy,edge-s*2.45,4,z+(i-2)*d*.2,.66,8,.52)
    }
  }
  for(const s of [-1,1]) {
    box(m.bank,s*82,-.4,0,126,3,1060)
    box(m.steel,s*19.1,.56,0,.48,1.12,1060)
    for(let i=-26;i<=26;i++){
      const z=i*20
      box(m.dark,s*20,1.48,z,2,.75,19.7)
      box(aqua,s*18.95,1.35,z,.14,.18,19.2)
      box(m.alloy,s*19.5,2.65,z,.14,.16,20)
      for(let k=-9;k<10;k+=3) box(m.steel,s*19.6,2,z+k,.2,1.45,.22)
      box(m.steel,s*22,4,z,.24,6,.26)
      box(m.alloy,s*21.36,6.9,z,1.65,.35,.34,.18*s)
      box(gold,s*21.4,6.65,z,1.6,.16,.37,.18*s)
      box(gold,s*18.91,1,z+8,.16,.6,.36)
    }
  }

  const b=layout.bridge, H=b.towerHeight, Z=b.z
  for(const s of [-1,1]){
    const X=s*b.x
    box(m.glass,X,H/2,Z,b.width,H,42)
    box(m.dark,X+s*5,H*.51,Z,15,H*1.02,46)
    box(m.glass,X-s*7,H*.51,Z,8,H,46)
    for(let i=0;i<4;i++) {
      const x=X+s*(i*8-14), height=H+6-i*4
      box(m.alloy,x,height/2,Z,2.8,height,48)
      box(i%2?gold:aqua,x,height/2,Z+24.15,.58,height,.25)
    }
    for(let y=8;y<H;y+=16){
      box(m.dark,X,y,Z,35,1.6,47.5)
      box(gold,X,y-.93,Z,35,.32,47.6)
    }
    for(let i=0;i<3;i++){
      const x=X-s*(16.6+i*1.45)
      box(m.steel,x,60,Z,1.3,120-i*8,19)
      box(gold,x,60,Z+9.7,.53,120-i*8,.36)
    }
    box(m.alloy,X,H+8,Z,1.8,28,1.8)
    box(red,X,H+22,Z,1.1,1.1,1.1)
    box(m.champagne,X-s*22,77,Z,3,34,13,s*.68)
    box(m.dark,X-s*22,108,Z,2,39,10,-s*.59)
  }
  box(m.glass,0,b.height,Z,80,8,15)
  for(const s of [-1,1]) {
    box(m.steel,0,b.height+s*4.7,Z,80,2,19)
    box(gold,0,b.height+s*4.76,Z+9.6,80,.63,.46)
    box(aqua,0,b.height+s*5.9,Z,76,.32,16)
  }
  for(let i=-7;i<=7;i++) box(m.champagne,i*4.5,b.height,Z,.6,9,16,(i%2?1:-1)*.5)
  signs.push(sign(scene,'2186','#ffca68',0,b.height,Z+10.2,27,7.1,0,false))
  for(const p of layout.platforms){
    const {x,y,z,radius:r}=p
    disc(m.dark,x,y,z,r,r*.62,3)
    disc(m.alloy,x,y+1.5,z,r,r,.6)
    disc(m.steel,x,y-2,z,r*.54,r*.33,2.5)
    ring(aqua,x,y+1.1,z,r,.28)
    ring(gold,x,y-1.55,z,r*.62,.26)
    ring(aqua,x,y-3.25,z,r*.34,.23)
    for(let i=0;i<12;i++) box(gold,x+Math.cos(i*.524)*r,y+2,z+Math.sin(i*.524)*r,.48,1,.48)
  }
  const {x,z,height:h}=layout.spire
  disc(m.steel,x,h*.42,z,6,19,h*.84)
  disc(m.alloy,x,h*.85,z,1,7,h*.3)
  disc(m.glass,x,h*.73,z,24,14,14)
  ring(aqua,x,h*.73+7,z,24,.95)
  ring(gold,x,h*.73-7,z,15,.72)
  const beacon=new T.Mesh(new T.BoxGeometry(11,1.5,1.5),red)
  beacon.position.set(x,h,z);scene.add(beacon)
  ring(red,x,h,z,2,1)
  signs.push(sign(scene,'新港','#39f2ff',-26,21,260,5.4,23,.47))
  signs.push(sign(scene,'霓虹湾','#ff389d',27,27,219,6.3,27,-.62))
  signs.push(sign(scene,'云港','#ffad50',-27,26,-89,6,26,.51))
  signs.push(sign(scene,'星际','#30fffd',26,20,-224,5,22,-.52))
  build(); round.finish()
  return (w,t)=>{
    aqua.color.set(0x31dfff).multiplyScalar(w.neon*1.18)
    pink.color.set(0xff1784).multiplyScalar(w.neon*1.4)
    gold.color.set(0xffac47).multiplyScalar(w.neon*1.65)
    red.color.set(0xff2030).multiplyScalar(2+Math.sin(4*t)*1.4)
    beacon.rotation.y=2*t
    for(let i=0;i<signs.length;i++) {
      signs[i].color.setScalar((2+w.neon)*(.95+.05*Math.sin(t*2+i)))
      signs[i].opacity=.89+.08*Math.sin(t*1.4+i)
    }
  }
}
