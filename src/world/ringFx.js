import * as T from 'three'
import {mulberry32} from '../pure/prng.js'
import {SHOCK_LIFE,SHOCK_WAVES,createShockPool,spawnShock,stepShock,activeShocks,
  shockProgress,shockOpacity,flashEnvelope} from '../pure/ringFx.js'
import {comboPing} from '../pure/hudModel.js'

const CAPACITY=6,SPARKS=72
const additive={transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false}
export function ringEffects(scene){
  const pool=createShockPool(CAPACITY)
  const o=new T.Object3D(),tint=new T.Color()
  function mount(mesh){
    mesh.material.forceSinglePass=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.layers.set(1) // Main camera only. No duplicate flash in the planar pass.
    mesh.visible=mesh.frustumCulled=false
    scene.add(mesh)
  }
  const shock=new T.InstancedMesh(new T.RingGeometry(.78,1.22,144),new T.ShaderMaterial({
    ...additive,
    vertexShader:`
      varying vec2 coord;
      varying vec3 light;
      flat varying int role;
      void main(){
        coord=position.xy;
        role=gl_InstanceID%${SHOCK_WAVES};
        light=instanceColor;
        if(role==1){
          float peak=max(light.r,max(light.g,light.b));
          light*=mix(vec3(1.),light/max(.001,peak),.55);
        }
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying vec3 light;
      flat varying int role;
      void main(){
        float d=abs(length(coord)-1.);
        float aa=min(.01,fwidth(d));
        float edge=1.-smoothstep(.002,.006+aa,d);
        float halo=exp(-d*40.)*(1.-smoothstep(.16,.21,d));
        // Soften the white crest at close range while keeping both halos.
        float crestFade=smoothstep(6.5,14.,1./gl_FragCoord.w);
        float pulse=role==0 ? edge*4.8*crestFade*crestFade+halo*.32 : edge*1.45+halo*1.3;
        gl_FragColor=vec4(light*pulse,1.);
      }`
  }),CAPACITY*SHOCK_WAVES)
  mount(shock)
  // One oriented quad per spark. The head is nearest the viewer, the tail
  // points back along the projected motion, even on curves or at high pitch.
  const count=2*SPARKS,particles=Array.from({length:count},()=>({life:0}))
  const ribbon=new T.PlaneGeometry(2,1).translate(0,.5,0)
  const sweep=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  ribbon.setAttribute('sweep',sweep)
  const streaks=new T.InstancedMesh(ribbon,new T.ShaderMaterial({
    ...additive,
    vertexShader:`
      attribute vec4 sweep;
      varying vec2 v;
      varying vec3 light;
      varying float depth;
      varying float nearFade;
      void main(){
        mat4 mv=viewMatrix*instanceMatrix;
        vec3 p=mv[3].xyz;
        float headDepth=-p.z;
        nearFade=smoothstep(6.5,14.0,headDepth);
        vec3 tail=mat3(mv)*sweep.xyz;
        vec3 side=normalize(cross(p,tail));
        v=vec2(position.x,position.y);
        light=instanceColor;
        p+=tail*v.y+side*sweep.w*v.x*(1.-.78*v.y);
        depth=-p.z;
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      varying vec3 light;
      varying float depth;
      varying float nearFade;
      void main(){
        float core=exp(-v.x*v.x*16.);
        float glow=1.-smoothstep(.0,1.,abs(v.x));
        float range=smoothstep(2.5,6.,depth)*(1.-smoothstep(40.,52.,depth));
        float fade=smoothstep(0.,.10,v.y)*pow(1.-v.y,1.35)*range;
        gl_FragColor=vec4(light*(glow+core*3.5)*nearFade,fade*nearFade);
      }`
  }),count)
  mount(streaks)
  let cursor=0,live=0,age=-1,combo=0,color=0,last=-1
  function fire(r,p,speed,n,hex){
    color=hex;age=0;last=r.id;combo=n
    spawnShock(pool,{...r,x:p.x,z:p.z,yaw:p.yaw,speed,color})
    const rand=mulberry32(612+r.id)
    for(let i=0;i<SPARKS;i++){
      const a=(i+rand())*Math.PI*2/SPARKS,life=.35+.24*rand()
      const v=particles[cursor]
      if(!v.life)live++
      Object.assign(v,{p,speed,x:Math.cos(a),y:Math.sin(a),r:4.6+rand()*2.8,
        spread:8+rand()*32,extra:21+rand()*53,length:1.0+rand()*2.0,
        width:.05+rand()**2*.075,life,max:life,color:i%3?hex:0xa4eeff})
      cursor=(cursor+1)%count
    }
  }
  function step(dt){
    if(age>=0)age+=dt
    stepShock(pool,dt)
    if(live)for(const v of particles)if(v.life){
      v.life=Math.max(0,v.life-dt)
      if(!v.life)live--
    }
  }
  function draw(){
    let i=0
    for(const s of pool.slots)if(s.age>=0){
      const k=shockProgress(s.age),fade=shockOpacity(s.age)
      o.rotation.y=s.yaw
      o.position.set(s.x,s.alt,s.z)
      function front(radius,hex,gain){
        o.scale.setScalar(radius);o.updateMatrix()
        shock.setMatrixAt(i,o.matrix)
        shock.setColorAt(i++,tint.set(hex).multiplyScalar(gain*fade))
      }
      front(6.88+13*k,0xe5fbff,1)
      front(7.23+16.5*k,s.color,1.3)
    }
    upload(shock,i)
    i=0
    if(live)for(const v of particles)if(v.life){
      const {p,x,y,speed,extra,spread}=v,t=v.max-v.life
      const radius=v.r+t*spread
      // Forward impulse, then drag sweeps each ribbon back past the chase camera.
      const d=t*(speed+extra*(1-t/.14))
      o.position.set(p.x+p.nx*x*radius+p.tx*d,p.y+y*radius,p.z+p.nz*x*radius+p.tz*d)
      o.rotation.y=p.yaw;o.scale.setScalar(1);o.updateMatrix()
      streaks.setMatrixAt(i,o.matrix)
      const trail=spread*v.length/(speed+extra+100)
      sweep.setXYZW(i,-x*trail,-y*trail,-v.length,v.width)
      streaks.setColorAt(i++,tint.set(v.color).lerp(white,.18).multiplyScalar((v.life/v.max)**1.5))
    }
    if(i)sweep.needsUpdate=true
    upload(streaks,i)
  }
  const white=new T.Color(0xffffff)
  function upload(mesh,n){
    mesh.visible=n>0;mesh.count=n
    if(n)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  function reset(){
    combo=live=cursor=color=0;last=age=-1
    upload(shock,0);upload(streaks,0)
    stepShock(pool,SHOCK_LIFE);pool.next=0
    for(const v of particles)v.life=0
  }
  function state(){
    const shockCount=activeShocks(pool).length
    return {shockActive:shockCount>0,shockAge:shockCount?age:-1,shockWaves:SHOCK_WAVES,
      shockCount,streaks:live,...flashEnvelope(age),ping:comboPing(combo,age)}
  }
  return {fire,step,draw,reset,state,get color(){return color},get last(){return last},
    get flash(){return age>=0?Math.max(0,1-age/.075):0},get count(){return live}}
}
