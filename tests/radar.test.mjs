import test from 'node:test'
import assert from 'node:assert/strict'
import {radarProject,radarRingAngle,radarPoint,bounds} from '../src/pure/radar.js'
import {point,L} from '../src/pure/circuit.js'
import {rings} from '../src/pure/rings.js'
const project=(x,z)=>radarProject(x,z,bounds,96)
test('投影中心',()=>assert.deepEqual(project(210,0),{x:48,y:48}))
test('整条赛道留在圆内',()=>{
  for(let i=0;i<L;i++){
    const p=radarPoint(i,0,96)
    assert.ok(Math.hypot(p.x-48,p.y-48)<43)
  }
})
test('等比例映射',()=>{
  const p=project(220,10);assert.equal(p.x,p.y)
})
test('玩家偏移方向',()=>assert.ok(radarPoint(30,6,96).x>radarPoint(30,0,96).x))
test('环坐标一致',()=>{
  for(const r of rings){
    const p=point(r.s,r.lateral)
    assert.deepEqual(radarPoint(r.s,r.lateral,96),project(p.x,p.z))
  }
})
test('雷达箭头顺时针转向',()=>{
  assert.ok(Math.abs(radarRingAngle(point(L/2))-Math.PI)<1e-6)
})
