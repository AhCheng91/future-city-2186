import * as T from 'three'
import {rings} from '../pure/rings.js'
import {point} from '../pure/circuit.js'
import {ringEffects} from './ringFx.js'
export function gates(scene){
  const geo=new T.PlaneGeometry(2,2),n=rings.length
  const status=new T.InstancedBufferAttribute(new Float32Array(n*2),2)
  geo.setAttribute('state',status)
  const time={value:0},fog={value:0},wave={value:0}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{time,fog,wave,uMirror:{value:1}},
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
      uniform float time,uMirror;
      void main(){
        if(level<0.)discard;
        float r=length(v),d=abs(r-1.),a=atan(v.y,v.x);
        float live=mode.x,flash=mode.y;
        float sector=.5+.5*cos(a*4.-time*3.);
        float flow=pow(sector,5.);
        float cut=smoothstep(.1,.2,fract(a*1.91+time*.17));
        // Keep distant rings legible as their cores become subpixel.
        float footprint=min(.085,fwidth(r));
        float core=1.-smoothstep(.006,.026+.52*footprint,d);
        float corona=exp(-d*18.)+.19*exp(-d*6.);
        float rail=1.-smoothstep(.004,.012,abs(d-.076));
        float tick=step(.81,fract(a*15.28-time*.7))*(1.-smoothstep(.006,.024,abs(r-.874)));
        float arc=rail*cut*(.24+flow*2.)+tick*.67;
        float pulse=.95+.13*sin(time*5.);
        vec3 col=tint*((3.+flow*3.)*core+corona*1.22+arc*2.);
        col+=vec3(1.06)*core*(.55+flow*2.);
        // Preserve the dominant channel through the HDR shoulder up close.
        float closeUp=1.-smoothstep(.011,.023,footprint);
        vec3 hue=tint/max(tint.r,max(tint.g,tint.b));
        col*=mix(vec3(1.),hue*mix(vec3(1.),hue,.62*core),.97*closeUp);
        col*=live>1.?pulse*1.22:live>.5?.63:.055;
        col+=flash*(core*vec3(6.)+tint*corona*2.);
        gl_FragColor=vec4(col*uMirror,visibility*(1.-smoothstep(.34,.46,d)));
      }`
  })
  mat.forceSinglePass=true
  const mesh=new T.InstancedMesh(geo,mat,n)
  // Both views share one instance batch. Set the gain anew for each camera.
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    mat.uniforms.uMirror.value=camera.userData.planarMirror ? .34 : 1
  }
  const colors={water:0x58d6d3,bridge:0xe2ad67,mid:0xdd835b,high:0x71a8e3}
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
      p.xy+=position.xy*mix(.36,.62,smoothstep(16.,58.,-p.z))*max(1.,-p.z/96.);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying vec2 v;uniform float time;void main(){
      float y=v.y-abs(v.x)*.65+.4;
      float d=min(abs(y),abs(y-.42));
      float k=(1.-smoothstep(.07,.16,d))*(1.-smoothstep(.56,.73,abs(v.x)));
      gl_FragColor=vec4(vec3(.73,2.,2.5)*(k+exp(-d*7.)*.46),.86+.14*sin(time*6.));
    }`
  }))
  scene.add(mesh,marker)
  const effects=ringEffects(scene)
  function fire(r,car,combo){
    effects.fire(r,centers[r.id],car.speed,combo,colors[r.tier])
  }
  // The main and mirrored cameras share these scene objects.
  function setVisible(visible){
    mesh.visible=marker.visible=visible
  }
  function draw(g,t,density,visible=true){
    setVisible(visible)
    if(!visible)return
    time.value=t;fog.value=density;wave.value=g.wave
    for(let i=0;i<n;i++)status.setXY(i,g.ringIndex===i?2:+g.armed[i],effects.last===i?effects.flash:0)
    status.needsUpdate=true
    const p=centers[g.ringIndex]
    marker.position.set(p.x,p.y+11.8+.31*Math.sin(t*4),p.z)
    effects.draw()
  }
  return {fire,draw,setVisible,get visible(){return mesh.visible&&marker.visible},
    step:effects.step,reset:effects.reset,state:effects.state,
    get count(){return effects.count},get color(){return effects.color}}
}
