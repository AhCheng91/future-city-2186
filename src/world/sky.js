import * as T from 'three'
import {defaultWeather} from '../pure/weather.js'
import {biomes,sampleBiome,blendPalette,resolvePalette,ease} from '../pure/biomes.js'

export function createSky(scene,renderer){
  let climate=defaultWeather,progress=1
  const state={},base={},rgb=new T.Color()
  for(const [k,v] of Object.entries(resolvePalette('neon'))){
    state[k]=Array.isArray(v)?new T.Color():v
    base[k]=Array.isArray(v)?new T.Color():v
  }
  const u = {
    time:{value:0},stars:{value:0},aurora:{value:0},cloudSea:{value:0},
    topColor:{value:state.zenith}, air:{value:state.sky}, horizon:{value:state.horizon},
    sun:{value:state.sun}, dir:{value:new T.Vector3()}, rain:{value:0}, haze:{value:1}, bake:{value:0},
  }
  const dome = new T.Mesh(new T.SphereGeometry(10, 40, 24), new T.ShaderMaterial({
    uniforms:u, side:T.BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 v;
      void main(){
        v = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*v,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 v;
      uniform vec3 topColor,air,horizon,sun,dir;
      uniform float rain,haze,bake,stars,aurora,cloudSea,time;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.11369,.13787));
        p3+=dot(p3,p3.yzx+19.19);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float fbm(vec2 p){
        return .5*noise(p)+.27*noise(p*2.13)+.15*noise(p*4.36)+.08*noise(p*9.41);
      }
      void main(){
        vec3 d=normalize(v);
        float h=max(0.,d.y), dist=length(d-dir);
        vec3 col=mix(horizon,air,smoothstep(.015,.265-.086*cloudSea,h));
        col=mix(col,topColor,smoothstep(.16,.65-.23*cloudSea,h));
        vec2 c=d.xz/(h+.065)*vec2(3.,6.)+time*.008;
        float cloud=fbm(c);
        col=mix(col,horizon*1.15,smoothstep(.49,.79,cloud)*(.24-.21*cloudSea)*smoothstep(.05,.24,h)*(1.-smoothstep(.24,.55,h)));
        col+=haze*horizon*.24*exp(-h*12.);
        col+=sun*(1.-rain*.92)*(1.-cloudSea*.81)*(.012/(.018+dist)+.84*exp(-dist*17.)+12.*(1.-smoothstep(.027-.019*cloudSea,.029-.019*cloudSea,dist)));
        if(stars>0.){
          vec2 cell=d.xz/(1.+d.y*.6)*635.;
          float seed=hash(floor(cell));
          float spark=1.-smoothstep(.015,.29,length(fract(cell)-.5));
          col+=stars*step(.932,seed)*spark*vec3(.76,.88,1.)*(1.6+.43*sin(time*1.3+seed*251.))*smoothstep(.09,.29,h);
        }
        if(aurora>0.){
          float x=atan(d.x,d.z);
          vec2 p=d.xz*3.+vec2(time*.026,h*.8+time*.036);
          float q=fbm(p),k=fbm(p*2.3+2.);
          float y=h-.255-.14*q-.056*sin(7.*x+q*4.+time*.21);
          float upper=h-.40-.085*q-.043*sin(9.*x+3.*q+time*.16);
          float streaks=.28+.72*noise(d.xz/max(.01,length(d.xz))*225.+vec2(q*4.-h*14.,time*.15));
          float curtain=smoothstep(-.012,.017,y)*exp(-max(0.,y)*(22.+8.*k));
          float veil=smoothstep(-.014,.012,upper)*exp(-max(0.,upper)*(27.+9.*k));
          col+=aurora*.42*mix(vec3(.35,.78,.92),vec3(.55,.85,1.),smoothstep(.28,.75,k+y*2.))*
            ((curtain+.56*veil)*streaks+.29*exp(-abs(y+.04*k)*79.)+.08*exp(-abs(y-.1)*30.)*streaks);
        }
        if(cloudSea>0.){
          vec3 pole=normalize(vec3(-1.,.562,.31));
          float rad=length(d-pole)/.089;
          if(rad<1.42){
            vec3 axis=normalize(cross(pole,vec3(0.,1.,0.)));
            vec2 uv=vec2(dot(d,axis),dot(d,cross(axis,pole)))/.089;
            float z=sqrt(max(0.,1.-rad*rad));
            float lit=max(0.,dot(vec3(uv,z),normalize(vec3(1.,.53,-.48))));
            float bands=fbm(vec2(uv.x*.73,uv.y*19.+uv.x*4.));
            vec3 moon=vec3(.021,.037,.06)+lit*vec3(1.05,1.28,1.44)*(.48+bands*.68);
            col=mix(col,moon,(1.-smoothstep(.97,1.,rad))*.91*cloudSea);
            col+=cloudSea*vec3(.29,.42,.52)*exp(-abs(rad-.99)*19.);
          }
          float bank=fbm(vec2(d.x*11.+time*.015,d.z*12.+h*21.));
          float rim=1.-smoothstep(.013,.115,h+.095-bank*.21);
          vec3 silver=mix(vec3(.39,.51,.63),horizon*1.24,.32+.67*bank);
          col=mix(col,silver*1.09,cloudSea*rim);
        }
        if(bake>.5){
          // Angular skyline cards for contrast in polished vehicle panels.
          float a=atan(d.x,d.z)*8.;
          float height=hash(vec2(floor(a),8.))*.48+.08;
          vec3 neon=mix(vec3(.26,.76,1.),vec3(.6,.77,.97),step(.5,fract(a*.31)));
          if(d.y<height && abs(d.x)>.24){
            col=mix(air*.12,air*.55,fract(a));
            col+=step(.945,fract(a))*mix(horizon*2.,neon*3.,rain);
            col+=step(.9,fract(h*42.))*mix(air*.25,neon,rain);
          }
          if(d.y<0.)col=air*.12;
          col+=vec3(1.8,2.7,3.6)*smoothstep(.51,.84,d.y);
          col+=vec3(3.1,4.3,5.)*exp(-abs(d.y-.42)*53.);
          col+=vec3(.4,.76,1.08)*exp(-abs(abs(d.x)-.62)*26.);
          // Softbox-like gaps between the towers, also seen across the curved glass.
          float slit=abs(d.x+.21+d.y*.19);
          col+=mix(vec3(2.6,3.8,5.2),vec3(.18,1.5,3.8),rain)*exp(-slit*28.)*smoothstep(.12,.4,d.y);
          col+=mix(sun*3.,neon*1.6,rain)*smoothstep(.985,.999,d.z)*smoothstep(.2,.6,d.y);
          col+=smoothstep(.935,.98,d.y)*mix(air*2.,vec3(.12,.48,1.),rain);
          col+=smoothstep(.986,.993,abs(dot(d,normalize(vec3(.6,.45,.4)))))*vec3(4.,4.4,5.);
        }
        gl_FragColor=vec4(col,1.);
      }`,
  }))
  dome.frustumCulled = false
  dome.renderOrder = 5
  const keys=Object.keys(state)
  function apply(p,t=1,frame={tx:0,tz:-1,nx:1,nz:0}){
    for(const k of keys){
      if(Array.isArray(p[k])){
        rgb.setRGB(...p[k],T.SRGBColorSpace)
        state[k].lerpColors(base[k],rgb,t)
      }else state[k]=T.MathUtils.lerp(base[k],p[k],t)
    }
    u.dir.value.set(frame.tx+state.sunX*frame.nx,state.sunY,frame.tz+state.sunX*frame.nz).normalize()
    for(const k of ['rain','stars','aurora','cloudSea'])u[k].value=state[k]
  }
  const studio=new T.Scene()
  studio.add(dome)
  u.bake.value=1
  const generator=new T.PMREMGenerator(renderer)
  const maps=biomes.map(b=>{
    apply(resolvePalette(b.id))
    return generator.fromScene(studio,0,1,100,{size:128}).texture
  })
  generator.dispose()
  u.bake.value=0
  scene.add(dome)
  const light=new T.DirectionalLight(),hemi=new T.HemisphereLight(),rim=new T.PointLight(0x92bfcd,30,14)
  scene.add(light,hemi,rim)
  const nextMap={value:maps[0]},fade={value:0}
  function change(id,instant){
    if(id===climate)return
    for(const k of keys){
      if(typeof state[k]==='number')base[k]=state[k]
      else base[k].copy(state[k])
    }
    climate=id;progress=instant?1:0
  }
  function update(dt,flags,car,time,exposurePulse=0){
    progress=Math.min(1,progress+dt/1.12)
    const sample=sampleBiome(car.s)
    apply(blendPalette(sample,climate),ease(progress),car)
    u.time.value=time
    scene.environment=flags.pbr?maps[sample.from]:null
    scene.environmentIntensity=state.env
    nextMap.value=maps[sample.to]
    fade.value=ease(sample.mix)
    renderer.toneMappingExposure=state.exposure*(1+exposurePulse)
    u.haze.value=+flags.atmosphere
    light.color.copy(state.sun)
    light.intensity=state.direct
    light.position.copy(u.dir.value)
    light.position.x-=.54*car.nx;light.position.z-=.54*car.nz;light.position.y+=.48
    hemi.color.copy(state.ambient)
    hemi.groundColor.copy(state.ground)
    hemi.intensity=state.fill
    rim.position.set(car.x+3*car.nx-2*car.tx,car.y+3,car.z+3*car.nz-2*car.tz)
    rim.color.copy(state.beam)
    rim.intensity=22+state.rain*48
    return state
  }
  return {update,change,nextMap,fade}
}

// Three r188 stores PMREM in a filtered cube with roughness along its mip levels.
export function blendPMREM(shader, sky) {
  shader.uniforms.nextMap=sky.nextMap
  shader.uniforms.skyFade=sky.fade
  const chunk=T.ShaderChunk.envmap_physical_pars_fragment.replaceAll('textureLod( envMap,', 'readSky(')
  shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `
    #ifdef ENVMAP_TYPE_PMREM
      uniform samplerCube nextMap;
      uniform float skyFade;
      vec4 readSky(vec3 d, float lod){
        vec4 color=textureLod(envMap,d,lod);
        if(skyFade>0.) color=mix(color,textureLod(nextMap,d,lod),skyFade);
        return color;
      }
    #endif
    ${chunk}`)
}
