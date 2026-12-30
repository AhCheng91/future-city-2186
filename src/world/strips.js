import * as T from 'three'
import {L,point,waterWidth} from '../pure/circuit.js'

// Two vertices per cross section. Duplicate the first pair at an integral UV period.
export function strip(section){
  const pos=[],uv=[],indices=[],p={},steps=680
  for(let i=0;i<=steps;i++){
    const s=L*i/steps
    for(let j=0;j<2;j++){
      const [l,y]=section(waterWidth(s),j)
      point(s,l,y,p)
      pos.push(p.x,p.y,p.z);uv.push(i*128/steps,j)
    }
    const k=i*2
    if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
