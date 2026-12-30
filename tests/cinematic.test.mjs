import test from 'node:test'
import assert from 'node:assert/strict'
import {PRESETS,BLEND_TIME,createDirector,stepDirector,holdDirector,nextShot,setShot,
  flightPath,cruiseSpeed,stepCruise,createRig,stepCamera,shotPose,desiredCamera,resolveCamera,
  cameraClearance,trackCoordinates} from '../src/pure/cinematic.js'
import {cityLayout} from '../src/pure/cityLayout.js'
import {point,L,deltaS} from '../src/pure/circuit.js'
import {colliders,clearance,collision,contact,surfaceFloor,obb} from '../src/pure/collision.js'
import {rings,race,tickRace,checkRings} from '../src/pure/rings.js'

const boxes=colliders(cityLayout()),dt=1/60
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≈ '+b)
const flight=s=>{
  const {lateral,alt}=flightPath(s)
  return {s,lateral,alt,...point(s,lateral,alt)}
}
test('导演的五个机位按固定顺序轮换，时长与视角在各自范围内',()=>{
  assert.deepEqual(PRESETS.map(p=>p.id),['skim','side','hero','aerial','orbit'])
  const ranges=[[60,64],[50,58],[50,58],[55,64],[54,60]]
  for(const [i,p] of PRESETS.entries()){
    assert.ok(p.duration>=10&&p.duration<=14)
    assert.ok(p.fov>=ranges[i][0]&&p.fov<=ranges[i][1])
  }
  assert.ok(BLEND_TIME>=1.2&&BLEND_TIME<=2)
})
test('导演到时切换，过渡有中间态，五次轮换后回到贴水镜头',()=>{
  const d=createDirector()
  assert.equal(d.index,0)
  for(const [i,shot] of PRESETS.entries()){
    stepDirector(d,shot.duration-d.elapsed-dt)
    assert.equal(d.index,i)
    stepDirector(d,dt)
    assert.equal(d.index,(i+1)%5)
    assert.equal(d.cycles,i+1)
    near(d.blend,0)
    stepDirector(d,BLEND_TIME/2)
    near(d.blend,.5)
    stepDirector(d,BLEND_TIME/2)
    assert.equal(d.blend,1)
  }
})
test('手动接管冻结时长和过渡，七秒后从剩余时间恢复',()=>{
  const d=createDirector()
  nextShot(d);stepDirector(d,.45)
  const before={...d}
  holdDirector(d,7)
  for(let i=1;i<=420;i++){
    stepDirector(d,dt)
    near(d.hold,7-i*dt)
    assert.equal(d.elapsed,before.elapsed)
    assert.equal(d.index,before.index)
    assert.equal(d.blend,before.blend)
  }
  assert.equal(d.hold,0)
  stepDirector(d,1)
  near(d.elapsed,1.45)
  holdDirector(d)
  stepDirector(d,8)
  near(d.elapsed,2.45)
})
test('轻点立即切机位、清除接管且不增加自动切换次数',()=>{
  const d=createDirector()
  holdDirector(d);nextShot(d)
  assert.deepEqual(d,{index:1,elapsed:0,hold:0,blend:0,cycles:0})
  stepDirector(d,2)
  assert.equal(d.blend,1)
})
test('定位机位可用名称或序号，非法机位保持原状态',()=>{
  const d=createDirector()
  stepDirector(d,17);holdDirector(d)
  assert.ok(setShot(d,'aerial'))
  assert.deepEqual(d,{index:3,elapsed:0,blend:1,hold:0,cycles:1})
  assert.ok(setShot(d,4))
  const prev={...d}
  for(const id of [-1,5,1.5,NaN,null,'0','unknown',undefined]){
    assert.equal(setShot(d,id),false)
    assert.deepEqual(d,prev)
  }
})
test('相同步序复现导演状态，长步跨多个机位不丢时间',()=>{
  function replay(){
    const d=createDirector()
    for(const t of [dt,.02,.33,19,dt,44.125])stepDirector(d,t)
    return d
  }
  assert.deepEqual(replay(),replay())
  const d=createDirector()
  stepDirector(d,58*2+.5)
  assert.equal(d.cycles,10);assert.equal(d.index,0);near(d.elapsed,.5)
})
test('闭合航迹逐环精确插值，接缝两侧一阶连续',()=>{
  for(const r of rings)assert.deepEqual(flightPath(r.s),{lateral:r.lateral,alt:r.alt})
  assert.deepEqual(flightPath(0),flightPath(L))
  for(const key of ['alt','lateral']){
    const e=.001
    near(flightPath(-e)[key]+flightPath(e)[key],2*flightPath(0)[key])
  }
})
test('巡航速度有界，十三秒周期内冲刺平滑升降',()=>{
  let prev=cruiseSpeed(0),peak=0
  for(let i=0;i<=60*26;i++){
    const t=i*dt,v=cruiseSpeed(t),u=t%13
    assert.ok(v>=28&&v<=46&&Math.abs(v-prev)<.25)
    if(u<=9||u>=11.6)assert.ok(v>=30.6&&v<=36.1)
    peak=Math.max(peak,v);prev=v
  }
  assert.ok(peak>=40&&peak<=45)
  for(const t of [9,11.6,22,24.6]){
    const e=1e-6
    const before=(cruiseSpeed(t)-cruiseSpeed(t-e))/e
    const after=(cruiseSpeed(t+e)-cruiseSpeed(t))/e
    assert.ok(Math.abs(before-after)<.00002)
  }
})
test('从手动驾驶平滑接入，单步横移与爬降受限',()=>{
  const car={...flight(0),travel:0,lateral:16,alt:45,roll:0,pitch:0,power:0,heading:0}
  stepCruise(car,collision(boxes),dt,dt,0)
  assert.ok(Math.abs(car.lateral-16)<=24*dt+1e-8)
  assert.ok(Math.abs(car.alt-45)<=26*dt+1e-8)
})
test('高空驾驶在廊桥前交接，来不及下潜时先过桥再汇入航迹',()=>{
  const physics=collision(boxes)
  for(const b of cityLayout().bridges){
    for(const [distance,alt] of [[57,58],[25,36],[14,b.base+2],[5,b.base+b.h+2]]){
      const s=b.s-distance
      const car={s,travel:s,alt,lateral:0,heading:0,pitch:0,roll:0,power:0}
      physics.reset()
      for(let i=1;i<=300;i++){
        const y=car.alt
        stepCruise(car,physics,i*dt,dt,0)
        assert.ok(Math.abs(car.alt-y)<=26*dt+1e-8)
        assert.ok(boxes.every(o=>contact(car,o)===null))
      }
      assert.equal(physics.stats.count,0)
      assert.ok(car.s>b.s+95)
      assert.ok(Math.abs(car.alt-flightPath(car.s).alt)<.1)
    }
  }
})
test('60 Hz 实际物理跑完全圈，40/40 环、82,000 分、零碰撞，镜头逐帧安全',()=>{
  const car={...flight(0),travel:0,lateral:0,alt:6.5,roll:0,pitch:0,power:0,heading:0}
  const g=race(),physics=collision(boxes),hits=[],d=createDirector(),rig=createRig()
  let time=0
  while(car.travel<L){
    const prev={...car},last=rig.position
    time+=dt
    assert.ok(time<160)
    tickRace(g,dt)
    assert.equal(stepCruise(car,physics,time,dt,g.boost),0)
    checkRings(g,prev,car,event=>{
      assert.ok(event.hit)
      hits.push(event.ring.id)
      car.speed=cruiseSpeed(time,g.boost)
      assert.equal(g.boost,2)
    })
    assert.ok(Object.values(car).every(Number.isFinite))
    assert.ok(car.speed>=28&&car.speed<=46)
    if(prev.speed)assert.ok(Math.abs(prev.speed-car.speed)<.25)
    assert.ok(car.alt>=surfaceFloor(car.s,car.lateral))
    assert.ok(boxes.every(b=>contact(car,b)===null))
    stepDirector(d,dt)
    stepCamera(rig,d,car,boxes,{},dt)
    assert.ok(rig.clearance>=2&&Number.isFinite(rig.fov))
    const p=rig.position,q=trackCoordinates(p)
    assert.ok(p.y>=surfaceFloor(q.s,q.lateral)+.8)
    if(last)assert.ok(Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z)<1.2)
  }
  assert.deepEqual(hits,rings.map(r=>r.id))
  assert.equal(g.lapCount,2);assert.equal(g.score,82000)
  assert.equal(physics.stats.count,0)
  assert.ok(rig.minClearance>=2&&d.cycles>=10)
})
test('从世界坐标还原相机的弧长与横偏，包括两个半圆和接缝',()=>{
  for(let s=-20;s<L+20;s+=7)for(const lat of [-41,0,36]){
    const p=trackCoordinates(point(s,lat))
    near(deltaS(p.s,s),0);near(p.lateral,lat)
  }
})
for(const [i,shot] of PRESETS.entries())test(shot.id+' 全圈每 15 米三时刻，镜头净距和沙坡离地高度',()=>{
  for(let s=0;s<L;s+=15){
    const car=flight(s),anchor=point(s,car.lateral,car.alt+1.5)
    for(const t of [0,shot.duration/2,shot.duration-.01]){
      const goal=desiredCamera(car,shotPose(i,t)),loc=trackCoordinates(goal)
      const corrected=resolveCamera(goal,anchor,boxes)
      if(goal.y>=surfaceFloor(loc.s,loc.lateral)+.8&&boxes.every(b=>clearance(goal,b)>=2))
        assert.deepEqual(corrected,goal)
      const p=trackCoordinates(corrected)
      assert.ok(boxes.every(b=>clearance(corrected,b)>=2))
      assert.ok(corrected.y>=surfaceFloor(p.s,p.lateral)+.8)
    }
  }
})
test('受阻镜头回缩到盒外最近的安全位置，地面高度也约束手动偏置',()=>{
  const wall=obb('wall',400,15,10,5,0,30)
  const anchor=point(400,0,9)
  const result=resolveCamera(point(400,13,9),anchor,[wall])
  assert.ok(result.x<=8&&result.x>7.9999)
  assert.ok(clearance(result,wall)>=2)
  const ground=resolveCamera(point(2580,44,0),point(2580,0,10),boxes)
  const loc=trackCoordinates(ground)
  assert.ok(ground.y>=surfaceFloor(loc.s,loc.lateral)+.8)
})
test('超大手动缩放、急转和阻尼中间帧仍保持实际镜头净距',()=>{
  const d=createDirector(),rig=createRig()
  for(const start of [360,734,2280,2960]){
    for(let i=0;i<240;i++){
      const car=flight(start+i*.6)
      const offset={theta:i*.04,phi:Math.cos(i*.03),scale:5}
      stepCamera(rig,d,car,boxes,offset,dt)
      const p=rig.position,loc=trackCoordinates(p)
      assert.ok(p.y>=surfaceFloor(loc.s,loc.lateral)+.8)
      const distance=Math.min(...boxes.map(b=>clearance(p,b)))
      assert.equal(cameraClearance(p,boxes),distance)
      assert.ok(distance>=2)
    }
  }
  assert.ok(rig.minClearance>=2)
})
