import test from 'node:test'
import assert from 'node:assert/strict'
import {race,rings,RING_HIT_RADIUS,ringMagnet,MAGNET_RANGE,MAGNET_PULL,ringGuide,crossing,tickRace,checkRings,pass,nextIndex} from '../src/pure/rings.js'
import {canTurbo,accelerate,triggerTurbo,reward} from '../src/pure/turbo.js'
import {wrapS,L,point} from '../src/pure/circuit.js'
import {colliders,clearance,contact} from '../src/pure/collision.js'
import {cityLayout} from '../src/pure/cityLayout.js'
import {chaseFov} from '../src/pure/camera.js'
import {biomeAt} from '../src/pure/biomes.js'
const layout=cityLayout(),boxes=colliders(layout),r=rings[0]
const car=(s=0,lateral=0,alt=4)=>({s:wrapS(s),travel:s,lateral,alt,speed:30})
const gaps=rings.map((r,i)=>({a:r,b:rings[(i+1)%rings.length]}))
test('二十八环有序且首尾间距合法',()=>{
  assert.equal(rings.length,28)
  gaps.forEach(({a,b},i)=>{
    assert.equal(a.id,i);assert.ok(i===27||b.s>a.s)
    const gap=wrapS(b.s-a.s);assert.ok(gap>=90&&gap<=230)
  })
})
for(const [tier,count,min,max] of [['water',8,3.5,5.2],['bridge',4,8,9.5],['mid',8,16,32],['high',8,36,54]]){
  test(tier+' 层高度、数量和走廊',()=>{
    const list=rings.filter(r=>r.tier===tier)
    assert.equal(list.length,count)
    assert.ok(list.every(r=>r.alt>=min&&r.alt<=max&&Math.abs(r.lateral)<=(tier==='water'?10:46)))
  })
}
test('光圈与分区、视觉半径对应',()=>{
  for(const r of rings){
    assert.equal(r.biome,biomeAt(r.s).id);assert.equal(r.radius,7);assert.equal(r.hitRadius,10.5)
  }
})
test('每座桥下的光圈净空',()=>{
  for(const b of layout.bridges){
    const r=rings.find(r=>r.s===b.s)
    assert.ok(r&&r.alt+9.5<=b.base)
  }
})
test('光圈与所有碰撞体保留两米余量',()=>{
  for(const r of rings){
    const p=point(r.s,r.lateral,r.alt)
    assert.ok(boxes.every(b=>clearance(p,b)>=r.radius+2))
  }
})
test('巡航爬降与横移留三成时间余量',()=>{
  for(const {a,b} of gaps){
    const t=wrapS(b.s-a.s)/22*.7
    assert.ok(Math.abs(a.alt-b.alt)<=12*t)
    assert.ok(Math.abs(a.lateral-b.lateral)<=17*t)
  }
})
test('正向跨面命中',()=>assert.ok(crossing(car(72),car(77),r).hit))
test('前进但未到达',()=>assert.equal(crossing(car(41),car(58),r),null))
test('擦边包含边界，超出判为错过',()=>{
  assert.ok(crossing(car(73,10.5),car(75,10.5),r).hit)
  assert.ok(!crossing(car(73,10.51),car(75,10.51),r).hit)
})
test('倒车和静止均无效',()=>{
  assert.equal(crossing(car(76),car(72),r),null);assert.equal(crossing(car(74),car(74),r),null)
})
test('跨接缝累计进度',()=>{
  assert.ok(crossing(car(L-1),car(L+75),r).hit)
  assert.equal(nextIndex(L-4),0)
})
test('精确插值过环点',()=>{
  const e=crossing(car(72,-6,2),car(78,12,8),r)
  assert.equal(e.t,1/3);assert.equal(e.error,0)
})
test('同圈重过无奖励',()=>{
  const g=race()
  for(let i=0;i<2;i++)checkRings(g,car(70),car(75))
  assert.equal(g.score,100);assert.equal(g.ringsPassed,1);assert.equal(g.ringIndex,1)
})
test('连续三次的积分和计时',()=>{
  const g=race()
  for(let i=0;i<3;i++){
    tickRace(g,2);pass(g,car(),rings[i],true)
    assert.equal(g.combo,i+1);assert.equal(g.score,[100,300,600][i]);assert.equal(g.comboTimer,12)
  }
})
test('连击过期清零',()=>{
  const g=race();pass(g,car(),r,true)
  tickRace(g,11.9);assert.equal(g.combo,1);tickRace(g,.11);assert.equal(g.combo,0)
})
test('错过不扣分，前进一环并断连',()=>{
  const g=race();pass(g,car(),r,true);pass(g,car(),rings[1],false)
  assert.equal(g.combo,0);assert.equal(g.score,100);assert.equal(g.ringIndex,2)
  assert.equal(g.ringsPassed,1);assert.equal(g.armed[1],false)
})
test('结束计圈、重装、保留积分',()=>{
  const g=race()
  for(const ring of rings){tickRace(g,4);pass(g,car(),ring,true)}
  assert.equal(g.score,40600);assert.equal(g.lapCount,2);assert.equal(g.lastLap,112)
  assert.equal(g.combo+g.ringIndex+g.ringsPassed+g.lapTime,0);assert.ok(g.armed.every(Boolean))
  pass(g,car(),r,true);assert.equal(g.score,40700)
})
test('跨圈方向指示向左上',()=>{
  const v=ringGuide(car(L-12,2,2),r)
  assert.ok(v.ahead);assert.ok(Math.abs(v.distance-86)<1e-6);assert.equal(v.angle,-Math.PI/4)
})
test('右下与后方提示',()=>{
  const v=ringGuide(car(80,-5,9),r)
  assert.ok(!v.ahead&&v.angle>Math.PI/2&&v.dx>0&&v.dy<0)
})
test('穿环充能及上限',()=>{
  const g=race()
  for(let i=1;i<=6;i++){reward(g,car());assert.equal(g.turboCharge,Math.min(100,i*25))}
})
test('涡轮阈值和不足时无副作用',()=>{
  const g=race(),c=car()
  assert.ok(!canTurbo(49)&&canTurbo(50));assert.equal(triggerTurbo(g,c),false);assert.equal(c.speed,30)
})
test('涡轮扣除五十，持续两秒，避免重复消耗',()=>{
  const g=race(),c=car();g.turboCharge=100
  assert.ok(triggerTurbo(g,c));assert.equal(g.turboCharge,50);assert.equal(g.turbo,2);assert.equal(c.speed,52)
  assert.ok(!triggerTurbo(g,c));tickRace(g,2);assert.equal(g.turbo,0)
})
test('穿环瞬时冲量与最高速度',()=>{
  const g=race(),c=car();reward(g,c)
  assert.equal(c.speed,46);assert.equal(g.boost,2)
  c.speed=110;reward(g,c);assert.equal(c.speed,112)
})
test('叠加加速独立计时，推力不相加',()=>{
  const g=race(),c=car();g.turboCharge=50
  reward(g,c);tickRace(g,1);triggerTurbo(g,c)
  assert.equal(accelerate(60,0,g,.5),68)
  assert.equal(accelerate(119,1,g,1),120)
  tickRace(g,1);assert.equal(g.boost,0);assert.equal(g.turbo,1)
})
test('常态巡航上限与平滑回落',()=>{
  assert.equal(accelerate(69,1,race(),1),70)
  const v=accelerate(120,0,race(),.1);assert.ok(v<120&&v>70)
})
test('两种冲击视场叠加夹取',()=>{
  assert.equal(chaseFov(60,1)-chaseFov(60),8)
  assert.equal(chaseFov(60,0,1)-chaseFov(60),12)
  assert.ok(chaseFov(200,2,2)<=100&&chaseFov(-9,-1,-1)>=56)
})
test('沿二十八个环心插值，全圈每米净空可穿行',()=>{
  for(const {a,b} of gaps){
    const length=wrapS(b.s-a.s)
    for(let i=0;i<length;i++){
      const t=i/length
      const p=point(a.s+i,a.lateral*(1-t)+b.lateral*t,a.alt*(1-t)+b.alt*t)
      assert.ok(!boxes.some(box=>contact(p,box)))
    }
  }
})
test('无放置连续跑两圈，仅末环重装并累计八万一千两百分',()=>{
  const g=race()
  // Interpolate between the physical ring centers at 22 m/s.
  const trace=s=>{
    const d=wrapS(s),{a,b}=gaps.find(({a,b})=>wrapS(d-a.s)<wrapS(b.s-a.s))
    const t=wrapS(d-a.s)/wrapS(b.s-a.s)
    return car(s,a.lateral*(1-t)+b.lateral*t,a.alt*(1-t)+b.alt*t)
  }
  let prev=trace(0),laps=[]
  for(let i=1;i<=Math.floor(2*L*60/22);i++){
    tickRace(g,1/60)
    const c=trace(i*22/60),e=checkRings(g,prev,c)
    if(e)assert.ok(e.hit)
    if(e?.lap)laps.push(e.lapTime)
    prev=c
  }
  assert.equal(laps.length,2);assert.ok(Math.abs(laps[1]-L/22)<1/60)
  assert.equal(g.lapCount,3);assert.equal(g.score,81200)
})

for(const [speed,dt] of [[72,.1],[120,.1],[100,.4],[120,.5],[100,.8]]){
  test(speed+' m/s · 每步 '+(speed*dt).toFixed(1)+' 米连续扫掠含接缝，28/28',()=>{
    const g=race(),hits=[]
    function trace(s){
      const {a,b}=gaps.find(({a,b})=>wrapS(s-a.s)<wrapS(b.s-a.s))
      const t=wrapS(s-a.s)/wrapS(b.s-a.s)
      return {...car(s,a.lateral+(b.lateral-a.lateral)*t,a.alt+(b.alt-a.alt)*t),speed}
    }
    let prev=trace(-23)
    while(prev.travel<L-23){
      const c=trace(Math.min(L-23,prev.travel+speed*dt))
      tickRace(g,dt)
      checkRings(g,prev,c,e=>{assert.ok(e.hit);hits.push(e.ring.id)})
      prev=c
    }
    assert.deepEqual(hits,rings.map(r=>r.id))
    assert.equal(g.lapCount,2);assert.equal(g.score,40600)
    assert.ok(g.lastLap>0&&g.armed.every(Boolean))
  })
}
test('一步穿过两个环，事件和奖励均按弧长顺序结算',()=>{
  for(const {a,b} of gaps){
    const g=race(),events=[]
    const c=car(a.s+wrapS(b.s-a.s)+5,b.lateral,b.alt)
    const last=checkRings(g,car(a.s-5,a.lateral,a.alt),c,e=>events.push(e))
    assert.deepEqual(events.map(e=>e.ring.id),[a.id,b.id])
    assert.ok(events.every(e=>e.hit))
    assert.equal(last,events[1]);assert.equal(g.turboCharge,50)
    assert.equal(g.score,b.id===0?200:300)
    if(!b.id)assert.ok(events[0].lap===1&&g.ringsPassed===1)
  }
})
test('弯道世界坐标弦线与环面交点包含向内弓高',()=>{
  const q=rings[9],a=car(q.s-40,q.lateral,q.alt),b=car(q.s+40,q.lateral,q.alt)
  const {error,t}=crossing(a,b,q)
  assert.ok(Math.abs(t-.5)<1e-9&&Math.abs(error-(330-q.lateral)*(1-Math.cos(40/330)))<1e-8)
  assert.ok(error>2)
})
test('无累计路程时跨零点与反向判别，末环恰落在步尾仅结算一次',()=>{
  const a=car(L-2),b=car(79)
  delete a.travel;delete b.travel
  assert.ok(crossing(a,b,r).hit);assert.equal(crossing(b,a,r),null)
  const g=race(),end=car(4300,-5,20)
  checkRings(g,car(4290,-5,20),end)
  assert.equal(checkRings(g,end,car(4301)),undefined)
  assert.equal(g.lapCount,2)
})
test('轻微磁吸能救回 12.5 米擦边轨迹，步长稳定',()=>{
  assert.equal(RING_HIT_RADIUS,10.5);assert.equal(MAGNET_RANGE,14.5)
  for(const dt of [1/120,1/60,.05,.1]){
    const c=car(r.s-20,10,11.5)
    for(let t=0;t<.4-1e-9;t+=dt){
      const prev={...c}
      c.travel=c.s+=dt*c.speed
      ringMagnet(c,r,dt)
      assert.ok(Math.hypot(c.lateral-prev.lateral,c.alt-prev.alt)<=MAGNET_PULL*dt+1e-8)
    }
    assert.ok(crossing(c,car(r.s+1,c.lateral,c.alt),r).hit)
  }
})
test('磁吸不影响正中、圈内、远处、静止与倒退',()=>{
  for(const [d,x,speed] of [[12,0,30],[10,10,30],[12,30,30],[35,12.5,30],[4,12.5,30],[12,12,0],[12,12,-10]]){
    const c={...car(r.s-d,x),speed},before={...c}
    ringMagnet(c,r,.5);assert.deepEqual(c,before)
  }
})

test('末环前浮点余量不会提前重装且重复结算',()=>{
  const g=race(),end=rings.at(-1)
  const at=s=>car(s,end.lateral,end.alt)
  const prev=at(end.s-2),near=at(end.s-1e-10),after=at(end.s+2)
  assert.equal(crossing(prev,near,end),null)
  assert.equal(checkRings(g,prev,near),undefined)
  assert.equal(checkRings(g,near,after).lap,1)
  assert.equal(g.lapCount,2);assert.equal(g.score,100)
})
test('单步跨整圈并回到原点，所有环依次结算',()=>{
  const g=race(),ids=[]
  checkRings(g,car(0),car(L),e=>ids.push(e.ring.id))
  assert.deepEqual(ids,rings.map(r=>r.id))
  assert.equal(g.lapCount,2)
})
