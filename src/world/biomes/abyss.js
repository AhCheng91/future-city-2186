import * as T from 'three'
import {mulberry32} from '../../pure/prng.js'
import {point} from '../../pure/circuit.js'
import {biomes} from '../../pure/biomes.js'
import {strip} from '../strips.js'
import {model} from '../geometry.js'
import {grid,skyline,particles} from './common.js'

export function abyss(root,far,layout,m){
  const b=biomes[1],rand=mulberry32(372),cyan=0x34ffec,violet=0x966bff
  const main=skyline(far,m,0x338a99),reef=skyline(root,m,0x89eee9)
  const dust=particles(root,b,0x70faed,480,208)
  const arch=(s,width,height)=>Array.from({length:33},(_,j)=>{
    const a=Math.PI*j/32
    return point(s,width*Math.cos(a),height*Math.sin(a)**.7)
  })
  const gate=layout.landmarks.find(p=>p.id==='domeGate')
  for(const offset of [-6,6]){
    main.tube(arch(gate.s+offset,81,132),3.3)
    main.tube(arch(gate.s+offset-3,81,132),1.5,cyan,4.5)
  }
  for(const s of layout.ribs){
    reef.tube(arch(s,64,87),1.28)
    reef.tube(arch(s-1.25,64,87),.52,cyan,3.1)
    reef.tube(arch(s,61,84),.26,violet,2.1)
  }
  const shell=grid(144,32,(u,v)=>point(1200+u*945,64*Math.cos(v*Math.PI),87*Math.sin(v*Math.PI)**.7))
  const time={value:0}
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time},
    vertexShader:`varying vec2 v;varying float fresnel,dist;
      void main(){
        v=uv;
        vec3 eye=cameraPosition-position;
        dist=length(eye);
        fresnel=pow(1.-abs(dot(normalize(eye),normal)),3.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform float time;varying vec2 v;varying float fresnel,dist;
      void main(){
        vec2 grid=abs(fract(v*vec2(36.,16.)+.5)-.5);
        float seam=1.-smoothstep(.001,.014,min(grid.x,grid.y));
        float pulse=pow(.5+.5*sin(97.*v.x+sin(13.*v.y+time*.32)*1.9+time*.4),5.);
        vec3 c=mix(vec3(.017,.19,.26),vec3(.18,.86,.96),.27*pulse+fresnel*.55+.38*seam);
        gl_FragColor=vec4(c,(.115+.26*fresnel+.35*seam+.12*pulse)*(1.-smoothstep(220.,550.,dist)));
      }`
  })
  glass.forceSinglePass=true
  root.add(new T.Mesh(shell,glass))
  const floor=model(root)
  for(const side of [-1,1]){
    floor.add(m.dark,strip((w,j)=>[side*((side>0?j:1-j)?156:w),.19],b.start,b.end))
    for(let j=0;j<6;j++){
      const points=Array.from({length:126},(_,i)=>point(b.start+(b.end-b.start)*i/125,
        side*(24+j*5.5+(j?Math.sin(i*.76+j*3)*3.1:0)),.42))
      reef.tube(points,j?.18:.48,j%3?0x21cbd3:cyan,2)
    }
  }
  floor.finish()
  function jelly(batch,s,lat,h,i){
    const p=point(s,lat),r=Math.min(44,h*.226),y=h-r*.68
    const tint=i%2?violet:cyan
    batch.pillar(p,0,y*.81,r*.36,r*.12)
    batch.pillar(p,y*.42,y*.54,r*.17,r*.42,tint,1.4)
    const cap=new T.SphereGeometry(r,18,7,0,Math.PI*2,0,Math.PI*.53).scale(1,.68,1).translate(p.x,y,p.z)
    batch.add(cap,tint,.74)
    batch.hoop(p,y,r,.045*r,tint,3.5)
    batch.hoop(p,y+.21*r,r*.955,r*.018,cyan,2.4)
    for(let k=0;k<9;k++){
      const a=k*Math.PI*2/9
      const len=.32+rand()*.41
      const path=Array.from({length:14},(_,j)=>{
        const v=j/13,angle=a+v*.62
        const radius=r*(.88-.48*v+Math.sin(v*10+a)*.095)
        return {x:p.x+Math.cos(angle)*radius,y:y*(1-v*len),z:p.z+Math.sin(angle)*radius}
      })
      batch.tube(path,r*(.016+rand()*.017),k%3?tint:cyan,2.8,3)
      const meridian=Array.from({length:6},(_,j)=>{
        const f=j*Math.PI/10
        return {x:p.x+r*Math.cos(a)*Math.cos(f),y:y+r*.68*Math.sin(f),z:p.z+r*Math.sin(a)*Math.cos(f)}
      })
      batch.tube(meridian,.014*r,tint,2.3,3)
    }
  }
  layout.landmarks.filter(l=>l.kind==='jelly').forEach((l,i)=>jelly(main,l.s,l.lateral,l.height,i))
  for(let i=0;i<9;i++)jelly(reef,1440+i*84,(i%3?1:-1)*(74+rand()*35),61+rand()*92,i)
  jelly(reef,1788,-69,72,1)
  jelly(reef,2058,-83,89,3)
  for(let i=0;i<76;i++){
    const s=1190+rand()*969,l=(i%2?1:-1)*(48+rand()*29),h=rand()*44+5
    const p=point(s,l),tip=point(s+6,l,h)
    reef.beam(p,tip,.51,i%3?cyan:violet,1.45)
    for(let j=0;j<4;j++){
      const a=point(s+j,l,h*(.3+j*.115)),end=point(s+rand()*14-4,l+rand()*12-6,h*(.62+j*.1))
      reef.beam(a,end,.32,i%2?violet:cyan,2.6)
    }
  }
  main.finish();reef.finish()
  const orbs=new T.InstancedMesh(new T.SphereGeometry(1,7,5),m.light(0x62fff3,4),86)
  const halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;
      void main(){
        v=uv-.5;
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*length(instanceMatrix[0].xyz)*14.;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.05,1.,.78,exp(-length(v)*8.));}`
  }),orbs.count)
  orbs.frustumCulled=halos.frustumCulled=false;root.add(orbs,halos)
  const o=new T.Object3D(),seeds=Array.from({length:orbs.count},(_,i)=>({
    p:point(1160+rand()*1000,(i%2?1:-1)*(11+rand()*42),5+rand()*49),radius:.36+rand()*1.24
  }))
  return (w,t)=>{
    dust(t);time.value=t
    main.lit.color.setScalar(.91+.16*Math.sin(t*1.42))
    reef.lit.color.setScalar(.92+.17*Math.sin(t*1.2))
    if(!root.visible)return
    seeds.forEach(({p,radius},i)=>{
      o.position.set(p.x+Math.cos(t*.43+i)*1.6,p.y+Math.sin(t*.72+i)*2.3,p.z)
      o.scale.setScalar(radius);o.updateMatrix()
      orbs.setMatrixAt(i,o.matrix);halos.setMatrixAt(i,o.matrix)
    })
    orbs.instanceMatrix.needsUpdate=halos.instanceMatrix.needsUpdate=true
  }
}
