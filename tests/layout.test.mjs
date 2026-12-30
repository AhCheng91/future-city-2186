import test from 'node:test'
import assert from 'node:assert/strict'
import { cityLayout, canalHalfWidth, embankmentWidth, prototypes } from '../src/pure/cityLayout.js'
import { mulberry32 } from '../src/pure/prng.js'
import { closedSpline, catmull, wrap } from '../src/pure/spline.js'
import { traffic, minGap, speedLimit } from '../src/pure/traffic.js'

const layout=cityLayout()
const {buildings,bridges,spire,platforms,track,lanes}=layout
const rail=closedSpline(track)
function near(a,b,epsilon=1e-6){
  assert.ok(Math.abs(a-b)<epsilon,a+' ≈ '+b)
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
test('伪随机数范围与回放',()=>{
  const a=mulberry32(23),b=mulberry32(23)
  for(let i=0;i<500;i++){const n=a();assert.ok(n>=0&&n<1);assert.equal(n,b())}
})
test('同一城市种子可回放',()=>assert.deepEqual(cityLayout(2186),layout))
test('种子影响街区',()=>assert.notDeepEqual(cityLayout(7).buildings,buildings))
test('建筑数量符合预算',()=>assert.ok(buildings.length>=380&&buildings.length<=520))
test('建筑轮廓与水岸至少间隔两米',()=>{
  for(const seed of [2186,1,17,925]){
    for(const v of cityLayout(seed).buildings)assert.ok(Math.abs(v.lateral)-v.w/2>=canalHalfWidth+embankmentWidth+4)
  }
})
test('三种建筑原型齐备',()=>assert.deepEqual(new Set(buildings.map(v=>v.type)),new Set(prototypes)))
test('楼高均在合法区间',()=>assert.ok(buildings.every(v=>v.h>=25&&v.h<=235)))
test('核心区平均更高',()=>{
  const mean=a=>a.reduce((n,v)=>n+v.h,0)/a.length
  assert.ok(mean(buildings.filter(v=>v.district==='canyon'))>mean(buildings.filter(v=>v.district==='plaza'))+30)
})
test('两岸建筑数量均衡',()=>assert.ok(Math.abs(buildings.filter(v=>v.side<0).length-buildings.length/2)<4))
test('三座廊桥净空、跨度和桥面层',()=>{
  assert.equal(bridges.length,3)
  for(const b of bridges)assert.ok(b.s>680&&b.s<1360&&b.base>=14&&b.base<=26&&b.h>=3&&b.h<=5)
  assert.equal(new Set(bridges.map(b=>b.base)).size,3)
})
test('天桥地块未被普通建筑侵占',()=>{
  for(const b of bridges)for(const v of buildings.filter(v=>!v.row))assert.ok(Math.abs(v.s-b.s)>=24)
})
test('巨塔高于双塔',()=>{
  assert.ok(spire.height>=280&&spire.height<=320&&spire.height>bridges[0].towerHeight)
  assert.ok(Math.abs(spire.lateral)>canalHalfWidth)
})
test('主景覆盖且合法',()=>{
  assert.ok(platforms.length+bridges.length>=7)
  assert.ok(platforms.every(p=>p.y>25&&p.radius>5&&p.s>=0&&p.s<rail.length+200))
  assert.equal(new Set(platforms.map(p=>p.y)).size,platforms.length)
})
test('单轨控制点高度与盘升',()=>{
  assert.ok(track.length>=100&&track.every(p=>p.y>12&&p.y<22))
  assert.ok(Math.max(...track.map(p=>p.y))>21)
})
test('飞行车道高度唯一',()=>{
  assert.ok(lanes.length>=4&&lanes.length<=6)
  assert.equal(new Set(lanes.map(l=>l.y)).size,lanes.length)
})
test('Catmull-Rom 整数节点插值',()=>{
  for(let i=0;i<=track.length;i++) assert.deepEqual(catmull(track,i),track[i%track.length])
})
test('负节点按周期回绕',()=>assert.deepEqual(catmull(track,-1),track.at(-1)))
test('弧长表从零开始严格递增',()=>{
  assert.equal(rail.lengths[0],0)
  for(let i=1;i<rail.lengths.length;i++)assert.ok(rail.lengths[i]>rail.lengths[i-1])
})
test('弧长总长合理',()=>assert.ok(rail.length>2500&&rail.length<2750))
test('环线首尾精确闭合',()=>assert.deepEqual(rail.sampleAt(0),rail.sampleAt(1)))
test('单轨平滑穿越接缝',()=>assert.ok(dist(rail.tangent(.99999),rail.tangent(.00001))<.01))
test('任意弧长的切线长度为一',()=>{
  for(let i=0;i<100;i++){const v=rail.tangent(i/100);near(Math.hypot(v.x,v.y,v.z),1)}
})
test('切线方向与前进方向一致',()=>{
  for(let i=0;i<30;i++){
    const u=i/30,v=rail.tangent(u),a=rail.sampleAt(u),b=rail.sampleAt(u+.0001)
    assert.ok(v.x*(b.x-a.x)+v.y*(b.y-a.y)+v.z*(b.z-a.z)>0)
  }
})
test('直线段等弧长等速',()=>{
  for(let i=30;i<110;i++)near(dist(rail.sampleAt(i/500),rail.sampleAt((i+1)/500)),rail.length/500,.02)
})
test('正负越界采样回绕',()=>{
  for(const v of [-3.25,-.25,2.75,100.75]) near(dist(rail.sampleAt(v),rail.sampleAt(.75)),0)
  near(wrap(-.12),.88)
})
test('仿真可复现且不同种子有变化',()=>{
  const a=traffic(lanes,2),b=traffic(lanes,2)
  a.step(12);b.step(12)
  assert.deepEqual(a.cars,b.cars)
  assert.notDeepEqual(traffic(lanes,2).cars,traffic(lanes,3).cars)
})
test('飞车数量与车道覆盖',()=>{
  const {cars}=traffic(lanes)
  assert.ok(cars.length>=30&&cars.length<=45)
  assert.deepEqual(new Set(cars.map(c=>c.lane)),new Set(lanes))
})
test('双向按车道速度移动',()=>{
  const {cars,step}=traffic(lanes)
  const prev=cars.map(v=>v.u)
  assert.deepEqual(new Set(lanes.map(l=>l.direction)),new Set([-1,1]))
  step(.125)
  cars.forEach(({u,lane:l},i)=>near(u,wrap(prev[i]+.125*l.speed*l.direction/l.length)))
})
test('车速满足限速',()=>assert.ok(traffic(lanes).cars.every(c=>c.speed>=speedLimit[0]&&c.speed<=speedLimit[1])))
test('大步进仍在场景边界内',()=>{
  const {cars,step}=traffic(lanes)
  step(1e9)
  assert.ok(cars.every(c=>c.u>=0&&c.u<1&&c.s>=0&&c.s<c.lane.length))
})
test('每条车道首尾与相邻车辆保持安全距离',()=>{
  const {cars,step}=traffic(lanes)
  for(const dt of [0,.1,72,1540,1e6]){
    step(dt)
    for(const l of lanes){
      const group=cars.filter(c=>c.lane===l).map(c=>c.u).sort((a,b)=>a-b)
      group.forEach((x,i)=>assert.ok(wrap(group[(i+1)%group.length]-x)*l.length>=minGap))
    }
  }
})
test('两岸三排建筑均贴合赛道局部坐标系',async()=>{
  const {point}=await import('../src/pure/circuit.js')
  assert.equal(new Set(buildings.map(v=>v.row)).size,3)
  for(const b of buildings){
    const p=point(b.s,b.lateral)
    near(p.x,b.x);near(p.z,b.z);near(b.yaw,p.yaw)
  }
})
test('正反向飞车穿越零点时位置和朝向连续',()=>{
  for(const l of lanes){
    const sim=traffic([l]),c=sim.cars[0]
    const seam=(l.direction>0?1-c.u:c.u)*l.length/l.speed
    sim.at(seam-.0001)
    const a={...c}
    sim.at(seam+.0001)
    assert.ok(dist(a,c)<.02)
    assert.ok(a.tx*c.tx+a.tz*c.tz>.99999)
  }
})
test('车流按绝对时钟复现，连续渲染不积累相位偏移',()=>{
  const sim=traffic(lanes)
  sim.at(31.45)
  const saved=structuredClone(sim.cars)
  sim.at(1.1);sim.at(31.45)
  assert.deepEqual(sim.cars,saved)
})
