import test from 'node:test'
import assert from 'node:assert/strict'
import {SHOCK_LIFE,SHOCK_WAVES,createShockPool,spawnShock,stepShock,activeShocks,
  shockProgress,shockOpacity,flashEnvelope} from '../src/pure/ringFx.js'
import {comboPing} from '../src/pure/hudModel.js'

test('双同心激波复用固定容量的最旧槽位',()=>{
  assert.equal(SHOCK_LIFE,.42)
  assert.equal(SHOCK_WAVES,2)
  const p=createShockPool(2)
  assert.deepEqual(activeShocks(p),[])
  const a=spawnShock(p,{alt:8,lateral:2,yaw:1,tier:'bridge'})
  assert.equal(a.waves,2)
  stepShock(p,.05)
  const b=spawnShock(p,{alt:22})
  stepShock(p,.1)
  assert.ok(a.age>b.age)
  const c=spawnShock(p,{alt:33,yaw:.5,tier:'high'})
  assert.equal(c,a)
  assert.equal(c.age,0)
  assert.deepEqual([c.alt,c.yaw,c.tier],[33,.5,'high'])
  assert.equal(activeShocks(p).length,2)
  for(let i=0;i<500;i++)spawnShock(p,{alt:i})
  assert.equal(p.slots.length,2)
})
test('激波按年龄依次释放，超大、负数和无效步长稳定',()=>{
  const p=createShockPool(3),a=spawnShock(p,{})
  for(const dt of [-1,NaN,0])stepShock(p,dt)
  assert.equal(a.age,0)
  stepShock(p,.12)
  assert.equal(a.age,.12)
  const b=spawnShock(p,{})
  stepShock(p,.30)
  assert.deepEqual(activeShocks(p),[b])
  stepShock(p,1000)
  assert.equal(activeShocks(p).length,0)
})
test('激波快速扩张、尾段渐隐，进度限幅',()=>{
  assert.equal(shockProgress(0),0)
  assert.equal(shockProgress(.42),1)
  assert.ok(shockProgress(.21)>.5)
  assert.equal(shockOpacity(0),1)
  assert.equal(shockOpacity(.42),0)
  for(let i=-5;i<60;i++){
    const t=i*.01
    assert.ok(shockProgress(t)>=0&&shockProgress(t)<=1&&shockProgress(t)<=shockProgress(t+.01))
    if(i>=0)assert.ok(shockOpacity(t)>=shockOpacity(t+.01))
  }
})
test('车缘与曝光脉冲有上限并完全复原',()=>{
  assert.deepEqual(flashEnvelope(0),{rimFlash:1,exposurePulse:.08})
  for(const t of [-1,.35,1])assert.deepEqual(flashEnvelope(t),{rimFlash:0,exposurePulse:0})
  const {rimFlash,exposurePulse}=flashEnvelope(.12)
  assert.ok(rimFlash>0&&rimFlash<1&&exposurePulse>0&&exposurePulse<.08)
})
test('命中连击数字、上浮和淡出，错过与超时隐藏',()=>{
  const a=comboPing(3,0),b=comboPing(3,.22),c=comboPing(3,.61)
  assert.ok(a.visible&&a.text==='×3'&&a.sub==='BOOST'&&a.alpha===1)
  assert.ok(a.rise===0&&b.rise>0&&b.rise<c.rise&&c.rise>=10&&c.rise<=16)
  assert.ok(c.alpha>0&&c.alpha<b.alpha)
  assert.equal(comboPing(88,.1).text,'×88')
  for(const p of [comboPing(0,0),comboPing(1,-.1),comboPing(1,.7),comboPing(1,2)]){
    assert.ok(!p.visible&&p.alpha===0)
  }
})
