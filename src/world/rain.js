import * as T from 'three'
import { mulberry32 } from '../pure/prng.js'

export function rain(scene) {
  const rand=mulberry32(934)
  const drops=new Float32Array(2400*6)
  for(let i=0;i<drops.length;i+=6) {
    const x=(rand()-.5)*44, y=rand()*36, z=-rand()*44
    drops.set([x,y,z,x+.14,y-1,z+.02],i)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(drops,3))
  const u={ time:{value:0}, strength:{value:1} }
  const lines=new T.LineSegments(geo,new T.ShaderMaterial({
    uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float time;
      varying float a;
      void main(){
        vec3 p=position;
        // Wrap the head only so tail vertices never draw across the cell.
        float seed=fract(float(gl_VertexID/2)*.618);
        float y=p.y+(gl_VertexID%2==0?0.:1.);
        float shift=time*(20.+seed*7.);
        p.y+=mod(y-shift,36.)-y-18.;
        p.x+=sin(time*.71+seed*6.28)*2.;
        a=(gl_VertexID%2==0?.1:.74)*(.24+seed*.76)*smoothstep(0.,5.,-p.z);
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float strength;varying float a;void main(){
      gl_FragColor=vec4(.38,.65,1.,strength*a);
    }`,
  }))
  lines.frustumCulled=false; lines.renderOrder=12;scene.add(lines)
  return { lines, update(w,t,count) {
    u.time.value=t;u.strength.value=w.rain*.66
    geo.setDrawRange(0,2*count)
    lines.visible=w.rain>0
  }}
}
