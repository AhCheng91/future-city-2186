import * as T from 'three'
import {model} from '../geometry.js'
import {mulberry32} from '../../pure/prng.js'
import {point} from '../../pure/circuit.js'

export function grid(nx,ny,vertex){
  const g=new T.BufferGeometry(),pos=[],uv=[],index=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,p=vertex(u,v)
    pos.push(p.x,p.y,p.z);uv.push(u,v)
    if(i&&j){
      const d=j*(nx+1)+i,b=d-nx-1
      index.push(b-1,b,d-1,d-1,b,d)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

// One batch of opaque shells and one batch of luminous inlays per skyline.
export function skyline(root,m,tint){
  const batch=model(root)
  const body=m.surface('steel',tint,0,{roughness:.9,metalness:.55,side:T.DoubleSide})
  const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  function add(geo,color,intensity=1){
    if(color==null){batch.add(body,geo);return}
    const c=new T.Color(color).multiplyScalar(intensity),rgb=[]
    for(let i=0;i<geo.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    batch.add(lit,geo)
  }
  function pillar(p,y,h,base,top,color,power,n=12){
    add(new T.CylinderGeometry(top,base,h,n).translate(p.x,y+h/2,p.z),color,power)
  }
  function hoop(p,y,r,w,color,power){
    add(new T.TorusGeometry(r,w,4,24).rotateX(Math.PI/2).translate(p.x,y,p.z),color,power)
  }
  function tube(points,r,color,power,sides=5){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p.x,p.y,p.z)))
    add(new T.TubeGeometry(curve,points.length-1,r,sides),color,power)
  }
  function beam(a,b,r,color,power){
    const axis=new T.Vector3().subVectors(b,a)
    const geo=new T.CylinderGeometry(r,r,axis.length(),4)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
    add(geo.translate((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5),color,power)
  }
  return {add,pillar,hoop,tube,beam,finish:batch.finish,lit,body}
}

export function particles(root,b,color,n,seed){
  const rand=mulberry32(seed),g=new T.BufferGeometry(),pos=[]
  for(let i=0;i<n;i++){
    const p=point(b.start+rand()*(b.end-b.start),rand()*94-47,1+rand()*65)
    pos.push(p.x,p.y,p.z)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const time={value:0}
  root.add(new T.Points(g,new T.ShaderMaterial({
    uniforms:{time,tint:{value:new T.Color(color)}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;varying float a;
      void main(){
        float f=position.x+time*.7;
        vec3 p=position+vec3(2.*sin(f),cos(f*.7)*1.8,4.*sin(f*.4));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        a=(.72+.28*sin(f*2.))*(1.-smoothstep(90.,260.,-mv.z));
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(315./max(1.,-mv.z),1.,10.);
      }`,
    fragmentShader:`uniform vec3 tint;varying float a;
      void main(){gl_FragColor=vec4(tint*2.4,a*(1.-smoothstep(.03,.5,length(gl_PointCoord-.5))));}`
  })))
  return t=>{time.value=t}
}
