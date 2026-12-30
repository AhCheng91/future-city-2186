import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const boxGeo = new T.BoxGeometry()
export function boxes(parent) {
  const batches=new Map(), helper=new T.Object3D()
  function box(m,x,y,z,w,h,d,rz=0,ry=0,rx=0,tint=0xffffff) {
    if(!batches.has(m)) batches.set(m,[])
    helper.position.set(x,y,z)
    helper.scale.set(w,h,d)
    helper.rotation.set(rx,ry,rz,'YXZ')
    helper.updateMatrix()
    batches.get(m).push({matrix:helper.matrix.clone(), tint})
  }
  function build(){
    for(const [mat, items] of batches) {
      const mesh=new T.InstancedMesh(boxGeo,mat,items.length)
      items.forEach(({matrix,tint},i)=>{
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,new T.Color(tint))
      })
      parent.add(mesh)
    }
    batches.clear()
  }
  return {box,build}
}

// Assemble custom bodywork with creased edges, smooth along each strip.
export function geometry(vertices, uv) {
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  return geo
}

export function model(parent) {
  const groups=new Map()
  function add(m,geo) {
    if(!groups.has(m)) groups.set(m,[])
    groups.get(m).push(geo.index ? geo.toNonIndexed() : geo)
  }
  function bar(m,x,y,z,w,h,d,rz=0,ry=0,rx=0) {
    add(m,new T.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z))
  }
  function band(m, rows) {
    const v=[], uv=[]
    for(let i=1;i<rows.length;i++){
      for(const [a,b] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]) {
        v.push(...rows[i-1+b][a])
        uv.push(a,(i-1+b)/(rows.length-1))
      }
    }
    add(m,geometry(v,uv))
  }
  function finish() {
    for(const [m,geos] of groups) parent.add(new T.Mesh(mergeGeometries(geos),m))
    groups.clear()
  }
  return {add,bar,band,finish}
}
