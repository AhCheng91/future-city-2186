import * as T from 'three'
import {point,L,radius} from '../../pure/circuit.js'
import {biomes,sectionWidth} from '../../pure/biomes.js'
import {mulberry32} from '../../pure/prng.js'
import {strip} from '../strips.js'
import {canvas,texture} from '../textures.js'
import {skyline} from './common.js'

// Periodic value noise. Bake the broad lobes and their smaller folds once,
// and sample the same continuous field on the sheets and the cloud banks.
function cloudField(){
  const size=256,ctx=canvas(size,size),image=ctx.createImageData(size,size)
  const rand=mulberry32(886),samples=Float32Array.from({length:64*64},rand)
  function noise(x,y,n){
    const i=Math.floor(x),j=Math.floor(y)
    const u=T.MathUtils.smoothstep(x-i,0,1),v=T.MathUtils.smoothstep(y-j,0,1)
    const get=(a,b)=>samples[(a%n)+(b%n)*64]
    return (1-v)*((1-u)*get(i,j)+u*get(i+1,j))+v*((1-u)*get(i,j+1)+u*get(i+1,j+1))
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let f=0,weight=.61
    for(let n=4;n<=64;n*=2){
      f+=weight*noise(x*n/size,y*n/size,n)
      weight*=.4
    }
    const i=4*(x+y*size)
    image.data[i]=Math.round(f*255)
    image.data[i+3]=255
  }
  ctx.putImageData(image,0,0)
  const map=texture(ctx,false)
  map.anisotropy=1
  return map
}
const cloudLight=`
  uniform sampler2D field;
  uniform vec3 horizon;
  uniform float time,cloudSea;
  float fbm(vec2 q){return texture2D(field,q).r;}
  float radialFade(vec2 v){return 1.-smoothstep(.42,1.,length(v*2.-1.));}
  vec3 silver(float light){
    vec3 slate=vec3(.15,.235,.33);
    vec3 ice=mix(vec3(.98,1.09,1.2),horizon*1.32,.26);
    return mix(slate,ice,smoothstep(.04,.96,light));
  }`
function clouds(root,u,start){
  u.field={value:cloudField()}
  const plane=new T.PlaneGeometry(2020,1650).rotateX(-Math.PI/2)
  for(const [layer,y] of [-68,-34,-10].entries()){
    const sheet=new T.Mesh(plane,new T.ShaderMaterial({
      uniforms:{...u,layer:{value:layer}},transparent:true,depthWrite:false,
      vertexShader:`varying vec3 p;varying vec2 v;
        void main(){
          v=uv;p=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:cloudLight+`
        uniform float layer;varying vec3 p;varying vec2 v;
        void main(){
          vec2 flow=vec2(.0019+.0012*layer,.0007)*time;
          vec2 q=p.xz*vec2(.0023,.0034)*(1.+layer*.26)+flow+layer*.29;
          float fold=fbm(q.yx*.63+.13);
          q+=vec2(fold*.16,fold*.09);
          float f=fbm(q);
          float edge=fbm(q+vec2(.027,-.045))-f;
          float swell=fbm(q*1.4+vec2(.18,-.04));
          float light=.48+.82*(f-.5)+.31*(fold-.5)+.41*(swell-.5)+.72*edge;
          float ridge=fbm(q*2.38+vec2(swell*.22,fold*.35));
          float shine=light+.56*(ridge-.5)+.14*smoothstep(.42,.72,ridge+.22*(f-.5));
          float density=mix(.98,.29+.53*smoothstep(.19,.78,f),step(.5,layer));
          float haze=smoothstep(180.,680.,length(cameraPosition-p));
          vec3 c=mix(silver(shine+.028*layer),silver(.61),haze);
          gl_FragColor=vec4(c,radialFade(v)*density*cloudSea);
        }`
    }))
    sheet.position.set(radius,y,760)
    sheet.renderOrder=-4+layer
    root.add(sheet)
  }
  const rand=mulberry32(104)
  const banks=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;varying float opacity,seed;uniform float time;
      void main(){
        v=uv;seed=float(gl_InstanceID);
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.x+=sin(time*.046+seed)*9.;
        opacity=smoothstep(32.,110.,-p.z)*(1.-smoothstep(380.,750.,-p.z));
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:cloudLight+`
      varying vec2 v;varying float opacity,seed;
      void main(){
        vec2 q=v*vec2(.83,.38)+vec2(seed*.37+time*.002,seed*.19);
        float f=fbm(q+fbm(q*.76)*.15);
        float top=v.y+.4*(.5-f)+.13*(fbm(q*2.3)-.5);
        float veil=smoothstep(.02,.36,v.y)*(1.-smoothstep(.49,.89,top));
        vec3 c=silver(.045+.78*v.y+.55*(f-.38));
        gl_FragColor=vec4(c,.85*veil*radialFade(v)*opacity*cloudSea);
      }`
  }),42)
  const o=new T.Object3D()
  for(let i=0;i<banks.count;i++){
    const s=start+(i+rand()*.35)/banks.count*(L-start)
    o.position.copy(point(s,(i%2?1:-1)*(80+rand()*103),rand()*36-18))
    o.scale.set(185+rand()*176,67+rand()*80,1)
    o.updateMatrix();banks.setMatrixAt(i,o.matrix)
  }
  banks.renderOrder=-1;root.add(banks)
}
export function orbital(root,far,layout,m){
  const start=biomes[3].start,steel=skyline(far,m,0xd4e0e6),track=skyline(root,m,0xb1c2ce)
  const blue=0x6f9cc8,ice=0xbfe6f2
  const path=(lat,y,n=112)=>Array.from({length:n+1},(_,i)=>point(start+(L-start)*i/n,lat,y))
  const ring=layout.landmarks.find(l=>l.kind==='ring')
  for(const [i,r] of [ring.radius,ring.radius+22,ring.radius+44].entries()){
    const l=radius-r,y=[114,146,202][i]
    steel.tube(path(l,y),i===0?8:5.6,null,1,10)
    steel.tube(path(l+5,y-4.5),1.44,i===1?ice:blue,2.1)
    steel.tube(path(l-4,y+5.4),1.1,ice,1.58)
    for(let k=0;k<38;k++){
      const s=start+(L-start)*(k+.35)/38,p=point(s,l,y)
      const band=new T.CylinderGeometry(i?6.8:9,i?6.8:9,4.8,10).rotateX(Math.PI/2).rotateY(p.yaw).translate(p.x,p.y,p.z)
      steel.add(band,k%4?0x8daabe:ice,k%4?.76:1.6)
    }
  }
  for(const s of layout.supports){
    const p=point(s,-78)
    steel.pillar(p,-58,172,6.7,3.2)
    steel.beam(point(s,-78,74),point(s,-122,202),3.1)
    steel.beam(point(s,-73,0),point(s,-73,106),.81,blue,2.3)
    for(let y=12;y<=100;y+=26)steel.hoop(p,y,7,.86,ice,1.6)
  }
  for(const l of layout.landmarks.filter(l=>l.kind==='tether')){
    const p=point(l.s,l.lateral),h=l.height
    steel.pillar(p,-62,h+62,16,2)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      const loc=(r,y)=>({x:p.x+r*Math.cos(a),y,z:p.z+r*Math.sin(a)})
      steel.beam(loc(18,-5),loc(3,h),2.6)
      steel.beam(loc(21,-5),loc(5,h),.86,ice,1.8)
    }
    for(let j=1;j<10;j++){
      const y=h*j/10,r=18-j*.9
      steel.pillar(p,y-7,8,r+3,r)
      steel.hoop(p,y,r+1,1.55,blue,2.2)
    }
    steel.pillar(p,h,395,2.8,.31,ice,2.4)
  }
  steel.finish()
  for(const side of [-1,1]){
    for(const y of [.45,2.1]){
      const edge=path(0,y,150).map((p,i)=>{
        const s=start+(L-start)*i/150
        return point(s,side*sectionWidth(s),y)
      })
      track.tube(edge,y<1?.71:.21,ice,1.55)
    }
    for(let i=0;i<52;i++){
      const s=start+i*(L-start)/52,p=point(s,side*sectionWidth(s))
      track.pillar(p,-2.5,5.6,.59,.29)
      track.pillar(p,3.1,2,.23,.23,blue,2.15)
    }
    for(const y of [23,44]){
      const l=side*(28+y*.36)
      track.tube(path(l,y),.21,y<30?blue:ice,1.48)
    }
  }
  track.finish()
  const u={air:{value:null},horizon:{value:null},edge:{value:null},time:{value:0},power:{value:0},cloudSea:{value:0}}
  const sea=new T.Group()
  root.add(sea);clouds(sea,u,start)
  const deck=new T.ShaderMaterial({
    uniforms:u,
    vertexShader:`varying vec2 v;varying float dist;
      void main(){
        v=uv;dist=length(cameraPosition-position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 v;varying float dist;uniform float time,power;uniform vec3 air,edge,horizon;
      void main(){
        float d=abs(v.y-.5)*2.,t=v.x;
        float seam=1.-smoothstep(.002,.012,abs(fract(t*2.)-.5));
        float stripe=1.-smoothstep(.016,.024,abs(d-.83));
        float run=fract(t*.42-time*.6);
        float flow=exp(-abs(run-.5)*12.);
        float lane=1.-smoothstep(.006,.013,abs(d-.38));
        float tile=step(.5,fract(d*12.))*.027;
        float shoulder=abs(d-.63);
        float dash=step(.54,fract(t*4.-d*3.));
        float panel=(1.-smoothstep(.001,.006,abs(d-.69)))+step(.96,d);
        float rib=1.-smoothstep(.005,.019,abs(fract(t*4.)-.5));
        vec3 alloy=mix(vec3(.093,.129,.17),horizon,.12)+tile;
        alloy+=vec3(.08,.12,.15)*(1.-smoothstep(.55,.58,d))+.19*panel;
        alloy+=vec3(.042,.072,.093)*sin(d*3.14159)+vec3(.28,.37,.42)*dash*(1.-smoothstep(.023,.032,shoulder));
        alloy-=.1*rib*step(.74,d);
        alloy+=vec3(.12,.22,.29)*smoothstep(.91,.94,d);
        alloy*=1.-seam*.46-.25*step(.74,d);
        vec3 c=alloy+edge*(stripe*(.7+flow*power)+lane*(.45+power*flow))*(1.+power);
        c+=vec3(.14,.24,.31)*exp(-abs(d-.83)*22.)*flow;
        c+=vec3(.18,.3,.39)*exp(-shoulder*18.)*flow;
        gl_FragColor=vec4(mix(c,air,.62*smoothstep(90.,500.,dist)),1.);
      }`
  })
  root.add(new T.Mesh(strip((w,j)=>[j?w:-w,0],start,L),deck))
  const dots=new T.InstancedMesh(new T.SphereGeometry(1,6,4),m.light(ice,2.25),80),o=new T.Object3D()
  dots.frustumCulled=false;root.add(dots)
  return (w,t,car,game)=>{
    if(!root.visible)return
    sea.visible=w.cloudSea>0
    u.horizon.value=w.horizon;u.air.value=w.sky;u.edge.value=w.beam;u.cloudSea.value=w.cloudSea
    u.time.value=t;u.power.value=car.speed/75+(game.boost||game.turbo?1:0)
    for(let i=0;i<dots.count;i++){
      const y=i%4<2?23:44,k=i%2?1:-1
      const s=start+((i/80+t*.045)%1)*(L-start),p=point(s,k*(28+y*.36),y)
      o.position.copy(p);o.scale.set(.39,.39,3.2);o.rotation.y=p.yaw;o.updateMatrix()
      dots.setMatrixAt(i,o.matrix)
    }
    dots.instanceMatrix.needsUpdate=true
  }
}
