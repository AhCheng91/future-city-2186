import test from 'node:test'
import assert from 'node:assert/strict'
import {race,rings,RING_COUNT,RING_SPACING,RING_PHASE,RING_HIT_RADIUS,ringMagnet,MAGNET_RANGE,MAGNET_PULL,ringGuide,crossing,tickRace,checkRings,pass,nextIndex} from '../src/pure/rings.js'
import {canTurbo,accelerate,triggerTurbo,reward} from '../src/pure/turbo.js'
import {wrapS,L,point} from '../src/pure/circuit.js'
import {colliders,clearance,contact} from '../src/pure/collision.js'
import {cityLayout} from '../src/pure/cityLayout.js'
import {chaseFov} from '../src/pure/camera.js'
import {landmarks} from '../src/pure/landmarks.js'
import {biomes,biomeAt} from '../src/pure/biomes.js'
const layout=cityLayout(),boxes=colliders(layout),r=rings[0]
const car=(s=0,lateral=0,alt=4)=>({s:wrapS(s),travel:s,lateral,alt,speed:30})
const gaps=rings.map((r,i)=>({a:r,b:rings[(i+1)%rings.length]}))
test('24 环等距网格含末环到首环',()=>{
  assert.equal(rings.length,24)
  assert.equal(RING_COUNT,rings.length)
  assert.equal(RING_SPACING,L/rings.length)
  assert.equal(RING_PHASE,60)
  const distances=gaps.map(({a,b},i)=>{
    assert.equal(a.s,wrapS(RING_PHASE+i*RING_SPACING))
    assert.equal(a.id,i);assert.ok(i===rings.length-1||b.s>a.s)
    const gap=wrapS(b.s-a.s)
    assert.ok(gap>=175&&gap<=190)
    assert.ok(Math.abs(gap-RING_SPACING)<1e-8)
    return gap
  })
  assert.ok(Math.max(...distances)-Math.min(...distances)<1e-6)
})
test('四生态分布完整，每区恰好 6 环',()=>{
  const counts=biomes.map(b=>rings.filter(r=>r.biome===b.id).length)
  assert.ok(counts.length===4&&counts.every(n=>n===6))
  assert.equal(counts.reduce((a,b)=>a+b),rings.length)
})
for(const [tier,min,max] of [['water',3.5,5.2],['bridge',5.2,9.5],['mid',9.5,32],['high',32,54]]){
  test(tier+' 层高度、数量和走廊',()=>{
    const list=rings.filter(r=>r.tier===tier)
    assert.ok(list.length>=4)
    assert.ok(list.every(r=>r.alt>min&&r.alt<=max&&Math.abs(r.lateral)<=(tier==='water'?10:18)))
  })
}
test('起点前方首环贴水且靠近中线',()=>{
  assert.equal(r.tier,'water')
  assert.ok(r.alt<=5.2&&Math.abs(r.lateral)<=5)
})
test('四档覆盖所有环，水平投影远离地标',()=>{
  for(const r of rings){
    assert.ok(['water','bridge','mid','high'].includes(r.tier))
    const a=point(r.s,r.lateral)
    for(const l of landmarks){
      const b=point(l.s,l.lateral)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=12+r.radius)
    }
  }
})
test('光圈与分区、视觉半径对应',()=>{
  for(const r of rings){
    assert.equal(r.biome,biomeAt(r.s).id);assert.equal(r.radius,7);assert.equal(r.hitRadius,10.5)
  }
})
test('每座桥下的光圈净空',()=>{
  for(const b of layout.bridges){
    for(const r of rings.filter(r=>Math.abs(r.s-b.s)<=16.4))assert.ok(r.alt+9<=b.base)
    const deck=boxes.find(v=>v.kind==='deck'&&v.s===b.s)
    // Also check a full deck depth on either side of the bridge center.
    const under=rings.filter(r=>Math.abs(r.s-b.s)<=2*deck.hd)
    assert.ok(under.length>0)
    for(const ring of under)assert.ok(ring.alt+12<=b.base)
    // A ring inside the span can split it into two different linear segments.
    for(const s of [b.s-2*deck.hd,b.s-deck.hd,b.s,b.s+deck.hd,b.s+2*deck.hd]){
      const {a,b:next}=gaps.find(({a,b})=>a.s<=s&&s<=b.s)
      assert.ok(a.s<=s&&s<=next.s)
      const t=(s-a.s)/(next.s-a.s)
      assert.ok(a.alt*(1-t)+next.alt*t+9<=b.base)
    }
  }
})
test('环心到所有碰撞体的净距 ≥ 12 m',()=>{
  for(const r of rings){
    const p=point(r.s,r.lateral,r.alt)
    assert.ok(boxes.every(b=>clearance(p,b)>=12))
  }
})
test('巡航爬降与横移留三成时间余量',()=>{
  for(const {a,b} of gaps){
    const t=wrapS(b.s-a.s)/22*.7
    assert.ok(Math.abs(a.alt-b.alt)<=12*t)
    assert.ok(Math.abs(a.lateral-b.lateral)<=17*t)
  }
})
test('正向跨面命中',()=>assert.ok(crossing(car(r.s-2),car(r.s+3),r).hit))
test('前进但未到达',()=>assert.equal(crossing(car(r.s-33),car(r.s-16),r),null))
test('擦边包含边界，超出判为错过',()=>{
  assert.ok(crossing(car(r.s-1,10.5),car(r.s+1,10.5),r).hit)
  assert.ok(!crossing(car(r.s-1,10.51),car(r.s+1,10.51),r).hit)
})
test('倒车和静止均无效',()=>{
  assert.equal(crossing(car(r.s+2),car(r.s-2),r),null);assert.equal(crossing(car(r.s),car(r.s),r),null)
})
test('跨接缝累计进度',()=>{
  assert.ok(crossing(car(L-1),car(L+r.s+1),r).hit)
  assert.equal(nextIndex(L-4),0)
})
test('精确插值过环点',()=>{
  const e=crossing(car(r.s-2,-6,2),car(r.s+4,12,8),r)
  assert.equal(e.t,1/3);assert.equal(e.error,0)
})
test('同圈重过无奖励',()=>{
  const g=race()
  for(let i=0;i<2;i++)checkRings(g,car(r.s-4),car(r.s+1))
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
  assert.equal(g.score,30000);assert.equal(g.lapCount,2);assert.equal(g.lastLap,4*rings.length)
  assert.equal(g.combo+g.ringIndex+g.ringsPassed+g.lapTime,0);assert.ok(g.armed.every(Boolean))
  pass(g,car(),r,true);assert.equal(g.score,30100)
})
test('跨圈方向指示向左上',()=>{
  const v=ringGuide(car(L-12,2,2),r)
  assert.ok(v.ahead);assert.ok(Math.abs(v.distance-(12+r.s))<1e-6);assert.equal(v.angle,-Math.PI/4)
})
test('右下与后方提示',()=>{
  const v=ringGuide(car(r.s+6,-5,9),r)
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
test('两种冲击视场以涡轮优先',()=>{
  assert.equal(chaseFov(60,1),78)
  assert.equal(chaseFov(60,0,1),86)
  assert.ok(chaseFov(200,2,2)===86&&chaseFov(-9,-1,-1)>=56)
})
test('沿 24 个环心插值，全圈每米净空可穿行',()=>{
  for(const {a,b} of gaps){
    const length=wrapS(b.s-a.s)
    for(let i=0;i<length;i++){
      const t=i/length
      const p=point(a.s+i,a.lateral*(1-t)+b.lateral*t,a.alt*(1-t)+b.alt*t)
      assert.ok(!boxes.some(box=>contact(p,box)))
    }
  }
})
test('无放置连续跑两圈，仅末环重装并累计 60,000 分',()=>{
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
  assert.equal(g.lapCount,3);assert.equal(g.score,60000)
})

for(const [speed,dt] of [[72,.1],[96,.1],[120,.1],[100,.4],[120,.5],[100,.8]]){
  test(speed+' m/s · 每步 '+(speed*dt).toFixed(1)+' 米连续扫掠含接缝，24/24',()=>{
    const g=race(),hits=[]
    function trace(s){
      const {a,b}=gaps.find(({a,b})=>wrapS(s-a.s)<wrapS(b.s-a.s))
      const t=wrapS(s-a.s)/wrapS(b.s-a.s)
      return {...car(s,a.lateral+(b.lateral-a.lateral)*t,a.alt+(b.alt-a.alt)*t),speed}
    }
    const start=(r.s-RING_SPACING)/2
    let prev=trace(start)
    while(prev.travel<L+start){
      const c=trace(Math.min(L+start,prev.travel+speed*dt))
      tickRace(g,dt)
      checkRings(g,prev,c,e=>{assert.ok(e.hit);hits.push(e.ring.id)})
      prev=c
    }
    assert.deepEqual(hits,rings.map(r=>r.id))
    assert.equal(g.lapCount,2);assert.equal(g.score,30000)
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
  const q=rings.find(r=>r.s>1300),a=car(q.s-40,q.lateral,q.alt),b=car(q.s+40,q.lateral,q.alt)
  const {error,t}=crossing(a,b,q)
  assert.ok(Math.abs(t-.5)<1e-9&&Math.abs(error-(330-q.lateral)*(1-Math.cos(40/330)))<1e-8)
  assert.ok(error>2)
})
test('无累计路程时跨零点与反向判别，末环恰落在步尾仅结算一次',()=>{
  const a=car(L-2),b=car(r.s+5)
  delete a.travel;delete b.travel
  assert.ok(crossing(a,b,r).hit);assert.equal(crossing(b,a,r),null)
  const g=race(),last=rings.at(-1),end=car(last.s,last.lateral,last.alt)
  checkRings(g,car(last.s-10,last.lateral,last.alt),end)
  assert.equal(checkRings(g,end,car(last.s+1)),undefined)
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
