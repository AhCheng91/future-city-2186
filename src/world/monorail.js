import {consist} from '../pure/cityLayout.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { closedSpline } from '../pure/spline.js'
import { boxes, model } from './geometry.js'

export function monorail(scene, path, m) {
  const rail=closedSpline(path)
  const {box,build}=boxes(scene), track=model(scene)
  const stripe=m.light(0x79bfc8,2), lamp=m.light(0xc0563a,3)
  const frame=m.surface('steel',0xcbdde6)
  const pane=m.surface('steel',0x284358,0,{roughness:.37,emissive:0x40758a,emissiveIntensity:1})
  const n=400
  const profile=[[-1.35,0],[1.35,0],[1.35,-.34],[.76,-.56],[.63,-1.12],[-.63,-1.12],[-.76,-.56],[-1.35,-.34],[-1.35,0]]
  const sections=Array.from({length:n+1},(_,i)=>{
    const p=rail.sampleAt(i/n), v=rail.tangent(i/n)
    if(i%8===0&&Math.abs(p.x)>29) {
      box(m.stone,p.x,p.y/2,p.z,.87,p.y,.94)
      box(m.steel,p.x,p.y-1.7,p.z,1.68,1.85,1.9)
    }
    return profile.map(([x,y])=>[p.x+x*v.z,p.y+y,p.z-x*v.x])
  })
  for(let k=1;k<profile.length;k++) {
    track.band(k===2||k===8 ? stripe : frame,sections.map(row=>[row[k-1],row[k]]))
  }
  track.finish(); build()
  const proto=new T.Group(), car=model(proto)
  car.add(frame,new RoundedBoxGeometry(3.35,3.15,10.6,1,.74))
  car.add(pane,new RoundedBoxGeometry(3.49,1.64,10.7,1,.44).translate(0,.28,0))
  for(const s of [-1,1]){
    car.bar(stripe,s*1.715,-.71,0,.12,.16,9.85)
    for(let i=-4;i<=4;i+=2){
      car.bar(frame,s*1.75,.3,i,.05,1.68,.21)
      car.bar(stripe,s*1.75,.91,i+.79,.04,.1,1.23)
    }
    car.bar(lamp,s*.92,-.55,-5.28,.48,.34,.28)
  }
  car.finish()
  const train=proto.children.map(p=>{
    const mesh=new T.InstancedMesh(p.geometry,p.material,consist)
    mesh.frustumCulled=false;scene.add(mesh)
    return mesh
  })
  let distance=0, nearest=Infinity
  for(let i=0;i<rail.length;i++){
    const p=rail.sampleAt(i/rail.length), d=Math.hypot(p.x-24,p.z-15)
    if(d<nearest){nearest=d;distance=i}
  }
  const helper=new T.Object3D(), dir={}
  return (w,t)=>{
    stripe.color.set(0x7dbeca).multiplyScalar(w.neon*1.15)
    pane.emissiveIntensity=w.neon*.8
    for(let i=0;i<consist;i++){
      const u=(distance+24*t-i*11.05)/rail.length
      rail.sampleAt(u,helper.position)
      rail.tangent(u,dir)
      helper.position.y+=1.83
      helper.rotation.set(Math.asin(dir.y),Math.atan2(-dir.x,-dir.z),0,'YXZ')
      helper.updateMatrix()
      for(let k=0;k<train.length;k++) train[k].setMatrixAt(i,helper.matrix)
    }
    for(let i=0;i<train.length;i++) train[i].instanceMatrix.needsUpdate=true
  }
}
