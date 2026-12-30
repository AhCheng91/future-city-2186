import {strip} from './strips.js'
import {biomes,sampleBiome,ease} from '../pure/biomes.js'
import * as T from 'three'
import { canvas, texture } from './textures.js'
import { mulberry32 } from '../pure/prng.js'

export function canal(scene) {
  const ctx=canvas(256,256), data=ctx.createImageData(256,256), r=mulberry32(2186)
  for(let i=0;i<data.data.length;i+=4) {
    data.data[i]=r()*255; data.data[i+1]=r()*255
    data.data[i+2]=r()*255; data.data[i+3]=255
  }
  ctx.putImageData(data,0,0)
  const noise=texture(ctx,false)
  noise.anisotropy=1
  const u={
    edge:{value:null},heat:{value:0},bio:{value:0},reflection:{value:null},matrix:{value:new T.Matrix4()},useMirror:{value:false},waves:{value:noise},
    deep:{value:null},sky:{value:null},sun:{value:null},lightDir:{value:new T.Vector3()},
    rain:{value:0},time:{value:0},power:{value:0},craft:{value:new T.Vector2()},
  }
  const surface=new T.Mesh(strip((w,j)=>[j?w:-w,0],0,biomes[3].start),new T.ShaderMaterial({
    uniforms:u,
    vertexShader:`
      varying vec2 ribbon; varying vec3 world; varying vec4 proj;
      uniform mat4 matrix;
      void main(){
        ribbon=uv;world=position;
        proj=matrix*vec4(world,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 ribbon; varying vec3 world; varying vec4 proj;
      uniform sampler2D reflection,waves;
      uniform float rain,time,power;uniform vec2 craft;
      uniform vec3 sun,sky,deep,lightDir,edge;uniform float heat,bio;
      uniform bool useMirror;
      vec2 field(vec2 p){
        return texture2D(waves,p/256.).xy-.5;
      }
      vec2 ripples(vec2 p){
        vec2 id=floor(p);
        vec2 offset=fract(p)-.5;
        float phase=fract(time*1.72+fract(dot(id,vec2(7.473,3.167))));
        float d=length(offset);
        return offset/(d+.01)*sin((d-.48*phase)*71.)*exp(-abs(d-.46*phase)*22.)*(1.-phase);
      }
      void main(){
        vec3 view=normalize(cameraPosition-world);
        vec2 p=world.xz, drift=vec2(time*.33,time*.73);
        vec2 wave=field(vec2(ribbon.y*36.,ribbon.x*2.)-drift)+field(p*vec2(2.,9.)+drift*2.)*.57;
        wave+=field(p*vec2(5.,22.)-drift*3.)*.29;
        wave.x+=heat*.43*sin(p.y*.81+time*1.3+sin(p.x*1.4-time));
        if(rain>.01) wave+=rain*(ripples(p*1.5)+ripples(p*.97+.3))*.86;
        vec3 normal=normalize(vec3(wave.x*.135,1.,wave.y*.22));
        float f=pow(1.-max(0.,dot(view,normal)),3.);
        vec3 ray=reflect(-view,normal);
        vec3 color=mix(deep,sky*.42,.19+f*.46+wave.y*.13);
        if(useMirror) {
          float camDist=length(cameraPosition-world);
          float farFade=smoothstep(60.,240.,camDist);
          vec2 perturb=wave*vec2(.023,.046)*(.2+min(1.,view.y*5.));
          vec2 uv=proj.xy/proj.w*.5+.5+perturb*(1.+.24*farFade);
          vec3 mirror=texture2D(reflection,uv).rgb;
          if(farFade>.001){
            // A narrow vertical lobe stretches distant glints along the water.
            vec2 spread=vec2(.0015,.009)*farFade;
            vec3 sides=texture2D(reflection,uv-spread).rgb+texture2D(reflection,uv+spread).rgb;
            mirror=mix(mirror,.5*sides,.62*farFade);
            // Scale all channels together to keep the reflected light's hue.
            float peak=max(mirror.r,max(mirror.g,mirror.b));
            mirror/=1.+1.5*farFade*max(0.,peak-.32);
          }
          float weight=(.56+.39*f)*mix(1.,.75,farFade);
          color=mix(deep*.72,mirror*mix(vec3(.54,.67,.79),vec3(.82,.73,.62),heat),weight);
          float glitter=pow(max(0.,dot(ray,lightDir)),780.);
          color+=glitter*sun*1.55*(1.-rain);
        }
        float crestHeat=smoothstep(-.26,.36,wave.y+.2*wave.x);
        color+=bio*vec3(.05,.21,.19)*(.54+wave.y*.6)+heat*(vec3(.046,.127,.16)+vec3(.11,.07,.03)*crestHeat);
        // Fine capillary crests become visible towards the bottom of the frame.
        float nearWater=smoothstep(.12,.62,view.y);
        float crest=smoothstep(.13,.51,wave.y+.23*wave.x);
        color*=1.+nearWater*(wave.y*.54+wave.x*.16);
        color+=nearWater*crest*mix(sky,sun,.25)*(.13+rain*.36);
        float foam=smoothstep(18.43,19.,abs(ribbon.y-.5)*38.+wave.x*.39);
        color+=edge*foam*2.2*(.7+wave.y)*(.82-rain*.52);
        // Project fine longitudinal energy lines onto the water during a sprint.
        if(power>.001){
          float range=length(craft-world.xz);
          vec2 grid=vec2(ribbon.x*5.-time*8.,ribbon.y*16.);
          vec2 lines=1.-smoothstep(vec2(.01),vec2(.06),abs(fract(grid)-.5));
          color+=vec3(.16,.47,.72)*power*(.07*lines.x+.19*lines.y)*exp(-range*.053);
        }
        gl_FragColor=vec4(color,1.);
      }`,
  }))
  scene.add(surface)
  return {surface, update(w,t,car,g){
    const sample=sampleBiome(car.s),k=ease(sample.mix)
    const weight=i=>+(sample.from===i)*(1-k)+ +(sample.to===i)*k
    surface.visible=sample.from!==3||sample.to!==3
    u.edge.value=w.beam;u.heat.value=weight(2);u.bio.value=weight(1)
    u.power.value=Math.min(1,Math.max(g.boost,g.turbo)*2)
    u.craft.value.set(car.x,car.z)
    u.time.value=t
    u.rain.value=w.rain
    u.lightDir.value.set(car.tx+w.sunX*car.nx,w.sunY,car.tz+w.sunX*car.nz).normalize()
    u.deep.value=w.deep;u.sky.value=w.sky;u.sun.value=w.sun
  }}
}
