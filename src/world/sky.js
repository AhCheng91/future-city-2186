import * as T from 'three'
import { weather, defaultWeather } from '../pure/weather.js'

function palette(id) {
  const result = {}
  for (const [key, v] of Object.entries(weather[id])) {
    if (key === 'name') continue
    result[key] = typeof v === 'string' ? new T.Color(v) : +v
  }
  return result
}
const skies = Object.keys(weather)
export function createSky(scene, renderer) {
  let from = defaultWeather, to = from, progress = 1
  const palettes = skies.map(palette)
  const state = palette(to), base = palette(from), keys = Object.keys(state)
  const u = {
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
      uniform float rain,haze,bake;
      float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(v);
        float h=max(0.,d.y), dist=length(d-dir);
        vec3 col=mix(horizon*1.06,air,smoothstep(.06,.31,h));
        col=mix(col,topColor,smoothstep(.24,.86,h));
        vec2 c=d.xz/(h+.065)*vec2(3.,6.);
        float cloud=noise(c)*.55+noise(c*2.35)*.28+noise(c*6.)*.17;
        col=mix(col, horizon*1.3, smoothstep(.46,.77,cloud)*.54*smoothstep(.06,.45,h));
        col+=haze*horizon*.24*exp(-h*12.);
        col+=sun*(1.-rain*.92)*(.017/(.018+dist)+.95*exp(-dist*21.)+15.*(1.-smoothstep(.024,.025,dist)));
        col+=rain*step(.997,hash(floor(d.xy*960.)))*smoothstep(.15,.6,h)*1.4;
        if(bake>.5){
          // Angular skyline cards for contrast in polished vehicle panels.
          float a=atan(d.x,d.z)*8.;
          float height=hash(vec2(floor(a),8.))*.48+.08;
          vec3 neon=mix(vec3(.08,1.2,2.),vec3(2.,.07,.32),step(.5,fract(a*.31)));
          if(d.y<height && abs(d.x)>.24){
            col=mix(air*.12,air*.55,fract(a));
            col+=step(.945,fract(a))*mix(horizon*2.,neon*3.,rain);
            col+=step(.9,fract(h*42.))*mix(air*.25,neon,rain);
          }
          if(d.y<0.) col=air*.12;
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
  const setValues = (dest, a, b, t) => {
    for (let i=0; i<keys.length; ++i) {
      const k = keys[i]
      if (typeof dest[k] === 'number') dest[k] = T.MathUtils.lerp(a[k], b[k], t)
      else dest[k].lerpColors(a[k],b[k],t)
    }
  }
  function apply(a, b, t) {
    setValues(state,a,b,t)
    u.dir.value.set(state.sunX,state.sunY,-1).normalize()
    u.rain.value=state.rain
  }
  const studio = new T.Scene()
  studio.add(dome)
  u.bake.value=1
  const generator = new T.PMREMGenerator(renderer)
  const maps = palettes.map(p => {
    apply(p,p,0)
    return generator.fromScene(studio).texture
  })
  generator.dispose()
  u.bake.value=0
  scene.add(dome)
  const light = new T.DirectionalLight()
  const hemi = new T.HemisphereLight()
  const rim = new T.PointLight(0x7ae5ff,30,14)
  scene.add(light,hemi,rim)
  const nextMap={value:maps[0]}, fade={value:0}
  function change(id, instant) {
    if (!skies.includes(id) || id === to) return
    setValues(base,state,state,0)
    from = progress < .5 ? from : to
    to = id
    progress = instant ? 1 : 0
  }
  function update(dt, flags, car) {
    progress=Math.min(1,progress+dt/1.12)
    const t=progress*progress*(3-2*progress)
    const end=skies.indexOf(to)
    apply(base,palettes[end],t)
    scene.environment=flags.pbr ? maps[t===1 ? end : skies.indexOf(from)] : null
    scene.environmentIntensity=state.env
    nextMap.value=maps[end]
    fade.value=t===1 ? 0 : t
    renderer.toneMappingExposure=state.exposure
    u.haze.value=+flags.atmosphere
    light.color.copy(state.sun)
    light.intensity=state.direct
    light.position.set(-.58+state.sunX, state.sunY+.38, -.74)
    hemi.color.copy(state.ambient)
    hemi.groundColor.copy(state.ground)
    hemi.intensity=state.fill
    rim.position.set(car.x+3,car.y+3,car.z+2)
    rim.intensity=16+state.rain*48
    return state
  }
  return { update, change, nextMap, fade }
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
