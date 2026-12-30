import {approachPoint,approaches} from '../../pure/landmarks.js'
import * as T from 'three'
import {point} from '../../pure/circuit.js'
import {biomes,sectionWidth,duneHeight} from '../../pure/biomes.js'
import {mulberry32} from '../../pure/prng.js'
import {model,boxes} from '../geometry.js'
import {grid,skyline,particles} from './common.js'

export function solaris(root,far,layout,m){
  const b=biomes[2],rand=mulberry32(744)
  const gold=0xff9318,ivory=0xffe2a3
  const main=skyline(far,m,0xe09a51)
  for(const l of layout.landmarks.filter(l=>l.biome===b.id)){
    const {s,lateral,height:h}=l,p=point(s,lateral)
    if(l.kind==='obelisk'){
      const r=34
      main.pillar(p,0,h,r,.6,null,1,4)
      main.pillar(p,0,42,r,24,null,1,8)
      for(let i=0;i<4;i++){
        const a=Math.PI*i/2
        main.beam({x:p.x+Math.cos(a)*r,y:1,z:p.z+Math.sin(a)*r},point(s,lateral,h),1.24,gold,4.3)
      }
      for(let i=0;i<9;i++){
        const y=h*(.04+i*.086)
        main.pillar(p,y,1.8,r*(1-y/h)+1,r*(1-y/h)+1,ivory,2.9,4)
      }
    }else{
      main.pillar(p,0,h*.84,11,4.5)
      main.pillar(p,h*.84,h*.16,7,20)
      main.hoop(p,h,20,2.8,ivory,4)
      for(let y=12;y<h*.85;y+=17)main.hoop(p,y,11-y*.037,.86,gold,5)
    }
    main.pillar(p,h,138,1.2,.1,gold,8)
    main.add(new T.SphereGeometry(6,10,6).translate(p.x,h,p.z),ivory,12)
  }
  for(const [lat,h] of approaches.solaris){
    const p=approachPoint(b.start,lat)
    main.pillar(p,0,h,34,.7,null,1,4)
    main.pillar(p,h,108,1.2,.2,gold,7)
    for(const k of [-1,1])main.beam(approachPoint(b.start,lat+k*26),approachPoint(b.start,lat,h),1.4,gold,5)
  }
  main.finish()
  const dunes=model(root),bank=skyline(root,m,0xd9ad78)
  const sand=m.surface('sand',0xffb85e,0,{emissive:0xff8933,emissiveIntensity:.22,roughness:.96,metalness:.07,normalScale:new T.Vector2(.46,.46)})
  const shade=m.surface('sand',0xfc9d40,0,{emissive:0xff7b12,emissiveIntensity:.23,roughness:.94,metalness:.1})
  const original=sand.onBeforeCompile
  sand.customProgramCacheKey=()=>'ripples'
  sand.onBeforeCompile=shader=>{
    original(shader)
    shader.vertexShader='varying vec3 dune;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      dune=position;`)
    shader.fragmentShader='varying vec3 dune;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float dist=length(cameraPosition-dune);
      float grain=sin(9.*dune.x+3.*dune.z+3.*sin(dune.z*.76+dune.x*.36));
      float shade=.5+.5*sin(dune.z*.12+dune.x*.28+sin(dune.x*.31));
      outgoingLight*=.78+.29*shade+.11*grain*(1.-smoothstep(16.,108.,dist));
      outgoingLight+=vec3(.23,.099,.023)*smoothstep(1.,12.,dune.y);
      #include <opaque_fragment>`)
  }
  for(const side of [-1,1]){
    const geo=grid(148,14,(u,v)=>{
      const s=b.start+(b.end-b.start)*u,d=(side>0?1-v:v)**1.42*138
      return point(s,side*(sectionWidth(s)+d),duneHeight(s,d)+rand()*.44*Math.min(1,d/52))
    })
    const uv=geo.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*62,uv.getY(i)*8)
    dunes.add(sand,geo)
    dunes.add(shade,grid(88,6,(u,v)=>{
      const s=b.start+(b.end-b.start)*u,d=(side>0?1-v:v)*186
      return point(s,side*(133+d),-9+Math.min(1,d/82)*(48+21*Math.sin(s*.034+d*.04)+rand()*18))
    }))
    const path=Array.from({length:96},(_,i)=>{
      const s=b.start+i*(b.end-b.start)/95
      return point(s,side*sectionWidth(s),1)
    })
    bank.tube(path,.42,gold,3.8)
    for(let i=0;i<28;i++){
      const s=b.start+rand()*1130,h=32+rand()**2*96,p=point(s,side*(84+rand()*72))
      bank.pillar(p,0,h,6+rand()*8,2,null,1,5)
      bank.pillar(p,h-4,3,3,3,gold,3,5)
    }
  }
  dunes.finish();bank.finish()
  const props=boxes(root),anchors=[]
  for(const side of [-1,1])for(let row=0;row<3;row++)for(let i=0;i<14;i++){
    const s=b.start+32+i*81+row*17+side*12,d=17+row*17
    const p=point(s,side*(sectionWidth(s)+d)),y=duneHeight(s,d)+8.5
    props.box(m.champagne,p.x,y*.5,p.z,.87,y,.87)
    props.box(m.alloy,p.x,y,p.z,12,.62,.8,0,side*.27)
    anchors.push({p,y,side})
  }
  props.build()
  const mirror=m.surface('steel',0xdffaff,0,{metalness:.95,roughness:.18,emissive:0x27718b,emissiveIntensity:.75,normalScale:new T.Vector2(.08,.08),side:T.DoubleSide})
  const panel=new T.InstancedMesh(new T.BoxGeometry(12,7,.38),mirror,anchors.length)
  const rim=new T.InstancedMesh(new T.BoxGeometry(12.5,7.5,.19),m.light(0xffecbb,2.4),anchors.length)
  root.add(panel,rim)
  const o=new T.Object3D(),dust=particles(root,b,0xffac49,458,82)
  return (w,t)=>{
    if(!root.visible)return
    dust(t)
    anchors.forEach(({p,y,side},i)=>{
      o.position.set(p.x,y,p.z)
      o.rotation.set(.54+.18*Math.sin(i*.79+t*.1),side*.31+Math.PI+.19*Math.sin(i*13.2),0,'YXZ')
      o.updateMatrix();panel.setMatrixAt(i,o.matrix);rim.setMatrixAt(i,o.matrix)
    })
    panel.instanceMatrix.needsUpdate=rim.instanceMatrix.needsUpdate=true
  }
}
