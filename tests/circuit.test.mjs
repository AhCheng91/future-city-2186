import test from 'node:test'
import assert from 'node:assert/strict'
import {sample,point,L,lengths,wrapS} from '../src/pure/circuit.js'
import {biomeAt,biomes,waterWidth} from '../src/pure/biomes.js'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e)
test('全长与解析分段表',()=>{
  assert.ok(L>=4000&&L<=4800)
  assert.equal(lengths.at(-1),L)
  lengths.slice(1).forEach((s,i)=>assert.ok(s>lengths[i]))
})
test('首尾位置切线严格相等',()=>assert.deepEqual(sample(L),sample(0)))
test('负弧长、整圈及大数回绕',()=>{
  for(const s of [-1,-L,2*L,1e11])near(dist(sample(s),sample(wrapS(s))),0)
  near(dist(sample(-1),sample(L-1)),0)
})
test('接缝前后连续',()=>{
  const a=sample(L-.5),b=sample(.5)
  near(dist(a,b),1,.001);assert.ok(a.tx*b.tx+a.tz*b.tz>.9999)
})
test('法线切线正交且为单位向量',()=>{
  for(let i=0;i<L;i+=3){
    const {nx,nz,tx,tz}=sample(i)
    near(nx*tx+nz*tz,0);near(Math.hypot(nx,nz),1);near(Math.hypot(tx,tz),1)
  }
})
test('每米进度对应实际弧长',()=>{
  for(let i=0;i<L;i++)near(dist(sample(i),sample(i+1)),1,.00001)
})
test('最小曲率半径至少四十米',()=>{
  for(let i=0;i<L;i++){
    const a=sample(i),b=sample(i+1)
    assert.ok(Math.hypot(a.tx-b.tx,a.tz-b.tz)<=1/40)
  }
})
test('线段采样无非相邻自交',()=>{
  const pts=Array.from({length:272},(_,i)=>sample(i*L/272))
  const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
  for(let i=0;i<272;i++)for(let j=i+2;j<272;j++){
    const a=pts[i],b=pts[i+1],c=pts[j],d=pts[(j+1)%272]
    assert.ok(cross(a,b,c)*cross(a,b,d)>=0||cross(c,d,a)*cross(c,d,b)>=0)
  }
})
test('四区连续无空隙，含中文名',()=>{
  assert.deepEqual(biomes.map(d=>d.id),['neon','abyss','solaris','orbital'])
  biomes.forEach(({id,name,start,end},i)=>{
    assert.equal(start,i?biomes[i-1].end:0);assert.match(name,/\p{Script=Han}/u)
    assert.ok(end-start>=400);assert.equal(biomeAt(start+.001).id,id)
  })
  assert.equal(biomes.at(-1).end,L)
})
test('右侧偏移在弯道始终向内',()=>{
  for(let i=0;i<L;i+=17){
    const a=sample(i),b=point(i,14,55)
    near(dist(a,b),14);near((b.x-a.x)*a.nx+(b.z-a.z)*a.nz,14);assert.equal(b.y,55)
  }
})
test('水面首尾闭合且深海放宽',()=>{
  near(waterWidth(0),waterWidth(L));near(waterWidth(1),19);near(waterWidth(1680),24)
})
