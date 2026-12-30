import {biomes,palettes} from '../pure/biomes.js'
import {point} from '../pure/circuit.js'
import * as T from 'three'
import { mulberry32 } from '../pure/prng.js'

export function volumetric(scene){
  const rand=mulberry32(217)
  const beams=Array.from({length:48},(_,i)=>{
    const b=biomes[Math.floor(i/12)]
    const p=point(b.start+(i%12+.22)*(b.end-b.start)/12,(i%2?1:-1)*(6+rand()*11))
    const span=64+rand()*64,width=5+rand()*10,intensity=.64+rand()*.44
    const desert=b.id==='solaris'
    return [p.x,p.z,span,desert?width*1.6:width,desert?.42:i%4===1?-.58:.64,desert?intensity*.7:intensity]
  })
  const u={
    time:{value:0},rain:{value:0},color1:{value:null},color2:{value:null},gain:{value:1},slope:{value:0},
  }
  const geo=new T.PlaneGeometry(1,1,1,12)
  const params=[], more=[]
  beams.forEach(([x,z,h,r,s,k],i)=>{
    params.push(x,z,h,r)
    more.push(s,k,i)
  })
  geo.setAttribute('shaft',new T.InstancedBufferAttribute(new Float32Array(params),4))
  geo.setAttribute('info',new T.InstancedBufferAttribute(new Float32Array(more),3))
  const mesh=new T.InstancedMesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,uniforms:u,
    vertexShader:`
      uniform float time,slope;
      attribute vec4 shaft;attribute vec3 info;
      varying vec2 v;varying float strength,seed;varying vec3 hue;
      void main(){
        hue=instanceColor;v=uv;seed=info.z;
        float h=v.y*shaft.z;
        float s=info.x+slope;
        vec3 center=vec3(shaft.x-h*s,h,shaft.y-h*.23);
        vec3 view=normalize(cameraPosition-center);
        vec3 axis=normalize(vec3(-s,1.,-.23));
        vec3 side=normalize(cross(axis,view));
        float radius=shaft.w*mix(1.,.28,uv.y);
        vec3 p=center+side*(position.x*2.)*radius;
        strength=info.y*(.65+.35*abs(dot(view,axis)))*(1.+.05*sin(time*.42+seed));
        float dist=length(cameraPosition-center);
        strength*=smoothstep(9.,42.+max(0.,cameraPosition.y-12.)*1.75,dist)*(1.-smoothstep(285.,540.,dist));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float time,rain,gain;
      uniform vec3 color1,color2;
      varying vec2 v; varying float strength,seed;varying vec3 hue;
      float hash(float k){return fract(sin(k)*4375.545);}
      float noise(float k){
        return mix(hash(floor(k)),hash(floor(k)+1.),smoothstep(0.,1.,fract(k)));
      }
      void main(){
        float q=v.x+seed+time*.006;
        float threads=.32+noise(q*13.)*.58+noise(q*58.)*.25;
        float a=(1.-smoothstep(.03,.5,abs(v.x-.5)))*smoothstep(.0,.26,v.y)*(1.-smoothstep(.63,1.,v.y));
        float grain=fract(dot(gl_FragCoord.xy,vec2(.7548,.5698)))-.5;
        vec3 c=mix(color1,color2,mod(floor(seed+.5),2.));
        gl_FragColor=vec4(mix(c,hue,.31)*gain,max(0.,a*strength*threads*(.47+v.y)+grain*.006));
      }`
  }),beams.length)
  for(let i=0;i<beams.length;i++){
    const palette=palettes[biomes[Math.floor(i/12)].id]
    mesh.setColorAt(i,new T.Color(i%2?palette.secondary:palette.beam))
  }
  mesh.instanceColor.needsUpdate=true
  mesh.material.forceSinglePass=true
  mesh.frustumCulled=false
  const points=[]
  for(let i=0;i<1100;i++) {
    const [x,z,h,r,s]=beams[i%beams.length]
    const y=rand()*h*.81
    points.push(x-s*y+(rand()-.5)*r,y,z-y*.23+rand()*17)
  }
  const dustGeo=new T.BufferGeometry()
  dustGeo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const dust=new T.Points(dustGeo,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      void main(){
        vec3 p=position+vec3(sin(time*.64+position.y),sin(time*.29+position.x),0.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(167./max(1.,-mv.z),1.,4.);
      }`,
    fragmentShader:`uniform vec3 color1;
      void main(){gl_FragColor=vec4(color1*2.,1.-smoothstep(0.,.5,length(gl_PointCoord-.5)));}`,
  }))
  scene.add(mesh,dust)
  return (w,t,enabled)=>{
    u.color1.value=w.beam;u.color2.value=w.secondary
    u.gain.value=w.rays;u.rain.value=w.rain;u.time.value=t
    u.slope.value=.45*(w.sunX+.056)-.24*w.rain
    mesh.visible=enabled;dust.visible=enabled&&w.rain<.6
  }
}
