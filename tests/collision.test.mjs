import test from 'node:test'
import assert from 'node:assert/strict'
import {collision,colliders,clearance,contact,obb,slide} from '../src/pure/collision.js'
import {point,L} from '../src/pure/circuit.js'
import {cityLayout} from '../src/pure/cityLayout.js'
const boxes=colliders(cityLayout())
const wall=obb('building',100,40,12,26,0,60)
const deck=obb('deck',150,0,70,5,17,21)
const pier=obb('pier',150,28,4,8,0,17)
const car=(s,lateral,alt=6,speed=36,vl=0)=>({s,travel:s,lateral,alt,speed,vl,vy:0})
const pos=c=>point(c.s,c.lateral,c.alt)
const free=(c,b)=>assert.equal(contact(pos(c),b),null,JSON.stringify({c,b}))
test('第一排和部分第二排、桥塔与桥墩均登记',()=>{
  assert.ok(boxes.filter(b=>b.kind==='building').length>cityLayout().buildings.filter(v=>v.row===0).length)
  for(const id of ['pier','deck','tower'])assert.ok(boxes.some(b=>b.kind===id))
})
test('OBB 面最近点',()=>{
  const p=point(100,33,5)
  assert.equal(clearance(p,wall),1);assert.equal(contact(p,wall).nx,-1)
})
test('OBB 角最近点',()=>{
  const p=point(114,33,5),hit=contact(p,wall)
  assert.ok(Math.abs(clearance(p,wall)-Math.SQRT2)<1e-7)
  assert.ok(Math.abs(Math.hypot(hit.nx,hit.nz)-1)<1e-6)
})
test('曲线建筑旋转局部坐标',()=>{
  const b=obb('building',1340,-44,20,25,0,85),hit=contact(point(1340,-33,5),b)
  assert.ok(hit.nx*b.nx+hit.nz*b.nz>.9999)
})
test('去除法向速度，保留切向分量',()=>{
  const v=slide(12,54,-1,0)
  assert.equal(v.vx,0);assert.ok(v.vz>=54*.7)
  assert.equal(slide(-4,30,-1,0).vx,-4)
})
test('穿透推回且顺墙滑行',()=>{
  const c=car(100,32,6,50,12)
  collision([wall]).move(c,.05);free(c,wall)
  assert.ok(c.speed>=35&&c.vl<=0&&c.lateral<32)
})
test('向墙持续输入一秒后离开',()=>{
  const c=car(88,31,6,42,12),sim=collision([wall])
  for(let i=0;i<60;i++){
    c.vl=12;sim.move(c,1/60);free(c,wall)
  }
  assert.ok(c.travel>116)
})
test('桥下和桥上可通行',()=>{
  for(const alt of [8,29]){
    const c=car(138,0,alt,120)
    assert.equal(collision([deck]).move(c,.2),0);assert.ok(Math.abs(c.travel-162)<1e-8)
  }
})
test('上升到桥底停止',()=>{
  const c=car(150,0,15.2,0);c.vy=11
  collision([deck]).move(c,.05,1)
  free(c,deck);assert.ok(c.alt<15.41)
})
test('正向撞桥面不穿透，自动滑离',()=>{
  const c=car(142,0,19,120),sim=collision([deck])
  sim.move(c,.05);assert.ok(c.travel<145);free(c,deck)
  for(let i=0;i<60;i++){sim.move(c,1/60);free(c,deck)}
  assert.ok(c.travel>158)
})
test('桥墩撞击',()=>{
  const c=car(141,28,8,120)
  const force=collision([pier]).move(c,.05)
  assert.ok(force>0&&force<=1&&c.travel<144);free(c,pier)
})
test('高速大步不穿薄墙',()=>{
  const thin=obb('pier',100,27,.5,.4,0,12)
  const c=car(96,27,8,120)
  collision([thin]).move(c,.1)
  assert.ok(c.travel<98);free(c,thin)
})
test('低空被岸挡，高空可过',()=>{
  for(const sign of [-1,1]){
    const low=car(80,17*sign,2,24,sign*20),high=car(80,17*sign,3,24,sign*20)
    const sim=collision([])
    sim.move(low,.2);sim.move(high,.2)
    assert.equal(Math.abs(low.lateral),17.5);assert.ok(low.speed>=18)
    assert.ok(Math.abs(high.lateral)>19)
  }
})
test('越堤后下降不会钻入地面',()=>{
  const c=car(30,26,2.7);c.vy=-10
  collision([]).move(c,.1,-1)
  assert.equal(c.alt,2.6);assert.equal(c.lateral,26)
})
test('走廊外沿限位',()=>{
  const c=car(50,-45,20,30,-25)
  collision([]).move(c,.2)
  assert.equal(c.lateral,-46);assert.equal(c.vl,0)
})
test('碰撞广相跨接缝',()=>{
  const b=obb('tower',1,-40,12,12,0,200)
  assert.ok(collision([b]).nearby(L-3).includes(b))
})
test('接缝只换弧长，不重置速度或累计路程',()=>{
  const c=car(L-1,0,10,60)
  collision(boxes).move(c,.05)
  assert.ok(Math.abs(c.s-2)<1e-6&&Math.abs(c.travel-L-2)<1e-6&&c.speed===60)
})
test('同输入确定性',()=>{
  function run(){
    const sim=collision(boxes),c=car(762,-3,19,110)
    for(let i=0;i<180;i++)sim.move(c,1/60)
    return {c,stats:sim.stats}
  }
  assert.deepEqual(run(),run())
})
test('单轨与第二桥墩之间持续横推仍能滑离',()=>{
  const sim=collision(boxes),c=car(779,28.7,11.8,43)
  for(let i=0;i<60;i++){
    c.vl+=(16-c.vl)*.12
    sim.move(c,1/60)
    for(const b of sim.nearby(c.s))free(c,b)
  }
  assert.ok(c.s>791,c.s)
})
test('沿岸墙角反复满舵无越界与残留接触',()=>{
  const sim=collision(boxes),c=car(857.73,-46,12.7,49,-2.2)
  for(let i=0;i<240;i++){
    c.vl+=(-22-c.vl)*.1;c.speed=Math.min(110,c.speed+.4)
    sim.move(c,1/60)
    assert.ok(Math.abs(c.lateral)<=46&&c.alt>=1.8&&c.alt<=58)
    for(const b of sim.nearby(c.s))free(c,b)
  }
  assert.ok(c.s>900)
})
test('沙海收窄前平顺抬升，无门口横向位移',()=>{
  const sim=collision(boxes),c=car(L/2-52,19,1.8,42)
  for(let i=0;i<82;i++){
    const y=c.alt
    sim.move(c,1/60)
    assert.ok(Math.abs(y-c.alt)<.05)
    assert.equal(c.lateral,19)
  }
  assert.ok(c.s>L/2&&c.alt>=2.6)
})
test('贴近沙丘时随地形升高，不越过高度上限',()=>{
  const sim=collision(boxes),c=car(L/2+150,-42,3,22)
  let highest=0
  for(let i=0;i<360;i++){
    sim.move(c,1/60,-1)
    assert.ok(c.alt>=2.6&&c.alt<=58)
    highest=Math.max(c.alt,highest)
  }
  assert.ok(highest>10)
})

for(const [s,half] of [[400,19],[1450,24],[2540,12],[3650,16]]){
  test(s+' 米低空持续横推不越界',()=>{
    const c=car(s,half-1.6,2,12,16)
    collision(boxes).move(c,.1)
    assert.equal(c.alt,2)
    assert.equal(c.lateral,half-1.5)
    assert.equal(c.vl,0)
  })
}
