import * as T from 'three'
import {rings} from '../pure/rings.js'
import {point} from '../pure/circuit.js'
import {mulberry32} from '../pure/prng.js'
import {pool} from './wake.js'
export function gates(scene){
  const geo=new T.PlaneGeometry(2,2),n=rings.length
  const status=new T.InstancedBufferAttribute(new Float32Array(n*2),2)
  geo.setAttribute('state',status)
  const time={value:0},fog={value:0},wave={value:0}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{time,fog,wave},
    vertexShader:`
      attribute vec2 state;
      varying vec2 v,mode;
      varying vec3 tint;
      varying float visibility,level;
      uniform float time,fog,wave;
      void main(){
        mode=state;v=position.xy*1.47;
        float pulse=.012*sin(4.*time+float(gl_InstanceID));
        vec4 world=instanceMatrix*vec4(vec3(v*(1.+pulse),0.),1.);
        level=world.y;
        vec4 mv=viewMatrix*world;
        visibility=exp(-pow(abs(mv.z)*fog,2.))*(1.-smoothstep(320.,650.,-mv.z));
        float ripple=abs(float(gl_InstanceID)/${n.toFixed(1)}-(1.-wave/.6));
        tint=instanceColor*(1.+step(.001,wave)*2.*exp(-ripple*9.));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 v,mode; varying vec3 tint; varying float visibility,level;
      uniform float time;
      void main(){
        if(level<0.)discard;
        float r=length(v),d=abs(r-1.),a=atan(v.y,v.x);
        float live=mode.x,flash=mode.y;
        float sector=.5+.5*cos(a*4.-time*3.);
        float flow=pow(sector,5.);
        float cut=smoothstep(.1,.2,fract(a*1.91+time*.17));
        float core=1.-smoothstep(.008,.027,d);
        float corona=exp(-d*15.)+.24*exp(-d*6.);
        float rail=1.-smoothstep(.004,.012,abs(d-.076));
        float tick=step(.81,fract(a*15.28-time*.7))*(1.-smoothstep(.006,.024,abs(r-.874)));
        float arc=rail*cut*(.24+flow*2.)+tick*.67;
        float pulse=.95+.13*sin(time*5.);
        vec3 col=tint*((3.+flow*3.)*core+corona*1.45+arc*2.);
        col+=vec3(1.3)*core*(.55+flow*2.);
        col*=live>1.?pulse*1.45:live>.5?.63:.055;
        col+=flash*(core*vec3(6.)+tint*corona*2.);
        gl_FragColor=vec4(col,visibility*(1.-smoothstep(.34,.46,d)));
      }`
  })
  mat.forceSinglePass=true
  const mesh=new T.InstancedMesh(geo,mat,n)
  const colors={water:0x13efff,bridge:0xffad24,mid:0xff3293,high:0x9d6bff}
  const o=new T.Object3D()
  const centers=rings.map((r,i)=>{
    const p=point(r.s,r.lateral,r.alt)
    o.position.set(p.x,p.y,p.z);o.rotation.y=p.yaw;o.scale.setScalar(r.radius);o.updateMatrix()
    mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(colors[r.tier]))
    return p
  })
  const marker=new T.Mesh(new T.PlaneGeometry(6,8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time},
    vertexShader:`varying vec2 v;void main(){
      v=uv*2.-1.;
      vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      p.xy+=position.xy*max(1.,-p.z/96.);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying vec2 v;uniform float time;void main(){
      float y=v.y-abs(v.x)*.65+.4;
      float d=min(abs(y),abs(y-.42));
      float k=(1.-smoothstep(.07,.16,d))*(1.-smoothstep(.56,.73,abs(v.x)));
      gl_FragColor=vec4(vec3(.48,2.8,3.6)*(k+exp(-d*7.)*.46),.86+.14*sin(time*6.));
    }`
  }))
  // A short-lived expanding front travels with the burst, ahead of the chase camera.
  const ripple=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{life:{value:0}},
    vertexShader:`varying vec2 v;void main(){
      v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;uniform float life;void main(){
      float d=abs(length(v)-.84);
      float ray=pow(.5+.5*sin(atan(v.y,v.x)*61.),12.);
      float light=exp(-d*88.)+exp(-d*15.)*(.22+ray*.6);
      gl_FragColor=vec4(.07,1.75,3.4,light*life*life);
    }`
  }))
  scene.add(mesh,marker,ripple)
  const burst=pool(scene,180,false)
  let last=-1,age=1,drift=0
  function fire(r,car){
    last=r.id;age=0;drift=car.speed+18
    const p=centers[last],rand=mulberry32(612+r.id)
    for(let i=0;i<180;i++){
      const a=rand()*Math.PI*2,x=Math.cos(a),y=Math.sin(a)
      const radius=3.9+rand()*3.1,d=rand()*13+2,t=car.speed*(.65+rand()*.72)+rand()*20
      burst.emit(p.x+x*radius*p.nx,p.y+y*radius,p.z+x*radius*p.nz,
        x*d*p.nx+t*p.tx,y*d,x*d*p.nz+t*p.tz,.52+rand()*.39,2.4)
    }
  }
  function draw(g,t,h,density){
    time.value=t;fog.value=density;wave.value=g.wave
    for(let i=0;i<n;i++)status.setXY(i,g.ringIndex===i?2:+g.armed[i],last===i?Math.max(0,1-age*3):0)
    status.needsUpdate=true
    const p=centers[g.ringIndex]
    marker.position.set(p.x,p.y+10.7+.31*Math.sin(t*4),p.z)
    ripple.visible=last>=0&&age<.57
    if(ripple.visible){
      const q=centers[last]
      ripple.position.set(q.x+q.tx*age*drift,q.y,q.z+q.tz*age*drift)
      ripple.rotation.y=q.yaw
      ripple.scale.setScalar(7.6+age*13)
      ripple.material.uniforms.life.value=1-age/.57
    }
    burst.draw(h)
  }
  return {fire,draw,step(dt){age+=dt;burst.step(dt)},reset(){last=-1;burst.reset()},get count(){return burst.count}}
}
