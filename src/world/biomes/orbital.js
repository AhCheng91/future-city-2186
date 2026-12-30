import * as T from 'three'
import {point,L,radius} from '../../pure/circuit.js'
import {biomes,sectionWidth} from '../../pure/biomes.js'
import {mulberry32} from '../../pure/prng.js'
import {strip} from '../strips.js'
import {canvas,texture} from '../textures.js'
import {model} from '../geometry.js'
import {skyline} from './common.js'

// Bake a small fractal density and lighting atlas once. Every cloud uses one texture read.
function cumulus(){
  const ctx=canvas(512,256),image=ctx.createImageData(512,256),rand=mulberry32(886)
  const field=Float32Array.from({length:256*256},rand)
  const lookup=(x,y)=>field[(x&255)+(y&255)*256]
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y)
    const u=T.MathUtils.smoothstep(x-i,0,1),v=T.MathUtils.smoothstep(y-j,0,1)
    return (1-v)*((1-u)*lookup(i,j)+u*lookup(i+1,j))+v*((1-u)*lookup(i,j+1)+u*lookup(i+1,j+1))
  }
  for(let index=0;index<2;index++){
    const lobes=Array.from({length:11},(_,i)=>[(i-5)*.13,rand()*.37-.12,rand()*.23+.29])
    const data=new Float32Array(256*256)
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const a=x/128-1,b=y/128-1
      let mass=0
      for(const [u,v,r] of lobes)mass=Math.max(mass,r*r-2.8*(a-u)**2-(b-v)**2)
      let cloud=Math.sqrt(mass)
      for(let k=1;k<64;k*=2)cloud+=(noise(a*6*k+index*12,b*3*k)-.5)*.24/k**.69
      data[x+256*y]=cloud
    }
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=x+256*y,q=(y*512+x+index*256)*4
      const d=data[i],light=(d-(data[i-1284]||0))*4+(d-(data[i-4615]||0))*1.4
      const edge=T.MathUtils.smoothstep(Math.min(x,y,255-x,255-y),0,35)
      image.data[q]=255*(.59+light*.6-y/560)
      image.data[q+1]=255*(1-y/256)
      image.data[q+2]=255*T.MathUtils.smoothstep(d,.08,.34)*edge
      image.data[q+3]=255
    }
  }
  ctx.putImageData(image,0,0)
  return texture(ctx,false)
}

function clouds(root,u,start){
  const fog=new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 p;varying vec2 v;
      void main(){v=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;varying vec2 v;
      uniform vec3 air,horizon;
      uniform float time,cloudSea;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.129,.103,.097));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      float fbm(vec2 p){
        return .5*noise(p)+.27*noise(p*2.3)+.15*noise(p*5.1)+.08*noise(p*11.);
      }
      void main(){
        vec2 st=p.xz*.013+vec2(time*.012,p.y*.51);
        float f=fbm(st);
        float l=fbm(st+vec2(.08,-.1))-f;
        float edge=1.-smoothstep(.38,.5,abs(v.y-.5));
        vec3 c=mix(air*.84,horizon*1.44,smoothstep(.22,.76,f+3.1*l));
        c+=vec3(.52,.68,1.36)*f*f;
        gl_FragColor=vec4(c,edge*(.56+.44*cloudSea)*smoothstep(.14,.67,f-p.y*.006));
      }`
  })
  const layers=model(root)
  for(const y of [-58,-32,-14])layers.add(fog,strip((w,j)=>[j?265:-265,y],start,L,100))
  layers.finish()
  const rand=mulberry32(104)
  u.puffs={value:cumulus()}
  const billboards=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;varying float opacity;uniform float time;
      void main(){
        v=vec2((uv.x+mod(float(gl_InstanceID),2.))*.5,uv.y);
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.x+=sin(time*.09+float(gl_InstanceID))*7.;
        opacity=smoothstep(28.,84.,-p.z)*(1.-smoothstep(460.,830.,-p.z));
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 v;uniform vec3 horizon,air;uniform sampler2D puffs;
      varying float opacity;
      void main(){
        vec3 f=texture2D(puffs,v).rgb;
        vec3 light=mix(vec3(.38,.51,1.1),horizon*1.22,f.g);
        vec3 c=mix(air*.31,light*1.32,smoothstep(.08,.93,f.r))+vec3(.06,.036,.14)*f.g;
        gl_FragColor=vec4(c,f.b*opacity);
      }`
  }),38)
  const o=new T.Object3D()
  for(let i=0;i<billboards.count;i++){
    const p=point(start+(i+rand()*.35)/38*(L-start),(i%2?1:-1)*(64+rand()*66),rand()*29-4)
    o.position.copy(p);o.scale.set(135+rand()*131,120+rand()*72,1)
    o.updateMatrix();billboards.setMatrixAt(i,o.matrix)
  }
  billboards.renderOrder=1;root.add(billboards)
}
export function orbital(root,far,layout,m){
  const start=biomes[3].start,steel=skyline(far,m,0xe0edff),track=skyline(root,m,0xb3cbe8)
  const blue=0x569dff,ice=0x87fbff
  const path=(lat,y,n=112)=>Array.from({length:n+1},(_,i)=>point(start+(L-start)*i/n,lat,y))
  const ring=layout.landmarks.find(l=>l.kind==='ring')
  for(const [i,r] of [ring.radius,ring.radius+22,ring.radius+44].entries()){
    const l=radius-r,y=[114,146,202][i]
    steel.tube(path(l,y),i===0?8:5.6,null,1,10)
    steel.tube(path(l+5,y-4.5),1.44,i===1?ice:blue,5)
    steel.tube(path(l-4,y+5.4),1.1,ice,3)
    for(let k=0;k<38;k++){
      const s=start+(L-start)*(k+.35)/38,p=point(s,l,y)
      const band=new T.CylinderGeometry(i?6.8:9,i?6.8:9,4.8,10).rotateX(Math.PI/2).rotateY(p.yaw).translate(p.x,p.y,p.z)
      steel.add(band,k%4?0xa5c5fe:ice,k%4?.8:3)
    }
  }
  for(const s of layout.supports){
    const p=point(s,-78)
    steel.pillar(p,-58,172,6.7,3.2)
    steel.beam(point(s,-78,74),point(s,-122,202),3.1)
    steel.beam(point(s,-73,0),point(s,-73,106),.81,blue,5)
    for(let y=12;y<=100;y+=26)steel.hoop(p,y,7,.86,ice,2.9)
  }
  for(const l of layout.landmarks.filter(l=>l.kind==='tether')){
    const p=point(l.s,l.lateral),h=l.height
    steel.pillar(p,-62,h+62,16,2)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      const loc=(r,y)=>({x:p.x+r*Math.cos(a),y,z:p.z+r*Math.sin(a)})
      steel.beam(loc(18,-5),loc(3,h),2.6)
      steel.beam(loc(21,-5),loc(5,h),.86,ice,3.5)
    }
    for(let j=1;j<10;j++){
      const y=h*j/10,r=18-j*.9
      steel.pillar(p,y-7,8,r+3,r)
      steel.hoop(p,y,r+1,1.55,blue,4)
    }
    steel.pillar(p,h,395,2.8,.31,ice,6)
  }
  steel.finish()
  for(const side of [-1,1]){
    for(const y of [.45,2.1]){
      const edge=path(0,y,150).map((p,i)=>{
        const s=start+(L-start)*i/150
        return point(s,side*sectionWidth(s),y)
      })
      track.tube(edge,y<1?.71:.21,ice,2.6)
    }
    for(let i=0;i<52;i++){
      const s=start+i*(L-start)/52,p=point(s,side*sectionWidth(s))
      track.pillar(p,-2.5,5.6,.59,.29)
      track.pillar(p,3.1,2,.23,.23,blue,4.5)
    }
    for(const y of [23,44]){
      const l=side*(28+y*.36)
      track.tube(path(l,y),.21,y<30?blue:ice,3.7)
    }
  }
  track.finish()
  const u={air:{value:null},horizon:{value:null},edge:{value:null},time:{value:0},power:{value:0},cloudSea:{value:0}}
  clouds(root,u,start)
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
        vec3 alloy=mix(vec3(.13,.19,.32),horizon,.12)+tile;
        alloy+=vec3(.16,.22,.36)*(1.-smoothstep(.55,.58,d))+.19*panel;
        alloy+=vec3(.04,.12,.24)*sin(d*3.14159)+vec3(.28,.37,.42)*dash*(1.-smoothstep(.023,.032,shoulder));
        alloy-=.1*rib*step(.74,d);
        alloy+=vec3(.06,.37,.63)*smoothstep(.91,.94,d);
        alloy*=1.-seam*.46-.25*step(.74,d);
        vec3 c=alloy+edge*(stripe*(.7+flow*power)+lane*(.45+power*flow))*(1.+power);
        c+=vec3(.063,.22,.58)*exp(-abs(d-.83)*22.)*flow;
        c+=vec3(.22,.36,.93)*exp(-shoulder*18.)*flow;
        gl_FragColor=vec4(mix(c,air,.62*smoothstep(90.,500.,dist)),1.);
      }`
  })
  root.add(new T.Mesh(strip((w,j)=>[j?w:-w,0],start,L),deck))
  const dots=new T.InstancedMesh(new T.SphereGeometry(1,6,4),m.light(ice,5),80),o=new T.Object3D()
  dots.frustumCulled=false;root.add(dots)
  return (w,t,car,game)=>{
    if(!root.visible)return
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
