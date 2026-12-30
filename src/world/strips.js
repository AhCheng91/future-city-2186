import * as T from 'three'
import {L,point} from '../pure/circuit.js'
import {sectionWidth} from '../pure/biomes.js'

// Bank profiles share vertices at each boundary, including the lap seam.
export function strip(section,start=0,end=L,steps=Math.ceil((end-start)/5)){
  const pos=[],uv=[],indices=[],p={}
  for(let i=0;i<=steps;i++){
    const s=start+(end-start)*i/steps
    for(let j=0;j<2;j++){
      const [l,y]=section(sectionWidth(s),j,s)
      point(s,l,y,p)
      pos.push(p.x,p.y,p.z);uv.push(s*204/L,j)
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
