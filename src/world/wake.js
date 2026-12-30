import {biomeAt,sectionWidth} from '../pure/biomes.js'
import * as T from 'three'
import {mulberry32} from '../pure/prng.js'

// Dynamic pool shared by the two emitters. Store velocity and age on the CPU so
// a fixed-step replay can advance without updating any GPU buffers until draw.
export function pool(scene,size,spray){
  const data=new Float32Array(size*3),energy=new Float32Array(size)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('energy',new T.BufferAttribute(energy,1).setUsage(T.DynamicDrawUsage))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{spray:{value:spray},pixels:{value:850}},
    vertexShader:`
      uniform bool spray;uniform float pixels;
      attribute float energy;
      varying float e;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        e=energy;gl_PointSize=clamp(pixels*(spray?.34:.18)/max(1.,-mv.z),1.,58.);
      }`,
    fragmentShader:`
      varying float e;uniform bool spray;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float r=length(d*vec2(spray?1.:1.45,spray?1.8:1.));
        float f=1.-smoothstep(.01,.49,r);
        gl_FragColor=vec4(mix(vec3(.04,1.9,3.8),vec3(3.,3.2,2.),f*f),e*f*f);
      }`
  })
  const mesh=new T.Points(geo,mat)
  mesh.frustumCulled=false;mesh.renderOrder=9;scene.add(mesh)
  const particles=Array.from({length:size},()=>({life:0}))
  let index=0,count=0
  function emit(x,y,z,dx,dy,dz,life,power){
    const p=particles[index]
    if(!p.life)count++
    Object.assign(p,{x,y,z,dx,dy,dz,life,max:life,power})
    index=(index+1)%size
  }
  function step(dt){
    if(!count)return
    for(const p of particles)if(p.life){
      p.x+=dt*p.dx;p.z+=dt*p.dz;p.y+=dt*p.dy
      if(spray){p.dy-=dt*4;p.y=Math.max(.04,p.y)}
      p.life=Math.max(0,p.life-dt)
      if(!p.life)count--
    }
  }
  function draw(h){
    mesh.visible=count>0
    if(!count)return
    let i=0
    for(const p of particles)if(p.life){
      data[i*3]=p.x;data[i*3+1]=p.y;data[i*3+2]=p.z
      energy[i++]=p.power*(p.life/p.max)**1.4
    }
    geo.setDrawRange(0,i)
    geo.attributes.position.needsUpdate=geo.attributes.energy.needsUpdate=true
    mat.uniforms.pixels.value=h
  }
  return {emit,step,draw,get count(){return count},reset(){count=index=0;for(const p of particles)p.life=0}}
}
export function wake(scene){
  const spray=pool(scene,168,true)
  let rand=mulberry32(729),amount=0
  function step(dt,c){
    if(!biomeAt(c.s).surface.water){spray.reset();amount=0;return}
    spray.step(dt)
    if(c.alt>=4.5||c.speed<=6||Math.abs(c.lateral)>sectionWidth(c.s))return
    const power=Math.min(c.speed/42,1)*(4.5-c.alt)/2.7
    amount+=dt*(116+power*120)
    while(amount>=1){
      amount--
      const k=rand()<.5?-1:1,spread=k*(1.7+rand()*5),back=2+rand()*4
      const l=k*(.7+rand()*.62),d=1.7+rand()*2
      spray.emit(c.x+c.nx*l-c.tx*d,.055,c.z+c.nz*l-c.tz*d,
        c.nx*spread-c.tx*back,rand()*1.95,c.nz*spread-c.tz*back,.5+.4*rand(),power*1.55)
    }
  }
  return {step,draw:spray.draw,get count(){return spray.count},reset(){amount=0;rand=mulberry32(729);spray.reset()}}
}
