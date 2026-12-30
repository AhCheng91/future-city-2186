import * as T from 'three'
import { traffic } from '../pure/traffic.js'
import { model } from './geometry.js'

export function airTraffic(scene, lanes, m) {
  const sim=traffic(lanes)
  const proto=new T.Group(), vehicle=model(proto)
  const lit=new T.MeshBasicMaterial({vertexColors:true})
  const hull=m.surface('steel',0x75899a)
  vehicle.bar(hull,0,0,0,2.6,.73,5.9)
  vehicle.bar(hull,0,.5,-.25,1.8,.55,2.9)
  for(const s of [-1,1]){
    vehicle.bar(hull,s*1.37,.1,-.54,.58,.84,4.65,0,-s*.09)
    vehicle.bar(lit,s*.83,0,3,.84,.33,.21)
    vehicle.bar(lit,s*.94,0,-3,.85,.33,.21)
    vehicle.bar(lit,s*1.42,.45,-.96,.23,.16,3.1)
  }
  vehicle.finish()
  const helper=new T.Object3D()
  const meshes=proto.children.map(({geometry, material})=>{
    if(material===lit) {
      const pos=geometry.attributes.position, rgb=[]
      for(let i=0;i<pos.count;i++){
        rgb.push(...(pos.getZ(i)>2 ? [3.8,4.1,4.4] : [1.8,.37,.14]))
      }
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    }
    const mesh=new T.InstancedMesh(geometry,material,sim.cars.length)
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  })
  const trails=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    uniforms:{gain:{value:1}},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v; uniform float gain; void main(){
      float d=abs(abs(v.x-.5)-.22);
      gl_FragColor=vec4(vec3(.74,.18,.064)*gain,exp(-d*25.)*v.y*v.y*.62);
    }`,
  }),sim.cars.length)
  trails.material.forceSinglePass=true
  trails.frustumCulled=false;scene.add(trails)
  return (w,t)=>{
    sim.at(t)
    lit.color.setScalar(w.neon)
    trails.material.uniforms.gain.value=w.neon
    for(let i=0;i<sim.cars.length;i++){
      const c=sim.cars[i], l=c.lane
      helper.position.set(c.x,c.y,c.z)
      helper.rotation.y=c.yaw+(l.direction===1 ? Math.PI : 0)
      helper.scale.setScalar(1)
      helper.updateMatrix()
      meshes[0].setMatrixAt(i,helper.matrix)
      meshes[1].setMatrixAt(i,helper.matrix)
      helper.position.x-=c.tx*l.direction*8.5
      helper.position.z-=c.tz*l.direction*8.5
      helper.scale.set(4,1,11)
      helper.updateMatrix()
      trails.setMatrixAt(i,helper.matrix)
    }
    meshes[0].instanceMatrix.needsUpdate=meshes[1].instanceMatrix.needsUpdate=trails.instanceMatrix.needsUpdate=true
  }
}
