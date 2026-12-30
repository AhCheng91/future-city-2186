import test from 'node:test'
import assert from 'node:assert/strict'
import {MAX_VY,initialAltitude,heightLimit,climbPitch,liftKeys,climb} from '../src/pure/altitude.js'
const pilot=()=>({alt:initialAltitude,vy:0})
test('初始飞行高度',()=>assert.equal(pilot().alt,6.5))
test('水面与高空限制',()=>assert.deepEqual([-5,22,100].map(heightLimit),[1.8,22,58]))
test('升降键映射',()=>{
  assert.deepEqual(liftKeys,{Space:1,KeyE:1,ShiftLeft:-1,ShiftRight:-1,KeyQ:-1})
})
test('垂速单调收敛',()=>{
  const c=pilot()
  for(let i=0;i<90;i++){const before=c.vy;climb(c,1,1/60);assert.ok(c.vy>before&&c.vy<26)}
  assert.ok(c.vy>25.5)
})
test('松手惯性衰减',()=>{
  const c=pilot();climb(c,1,.5);const before={...c};climb(c,0,.1)
  assert.ok(c.alt>before.alt&&c.vy<before.vy&&c.vy>0)
})
test('俯仰方向与幅度',()=>{
  assert.ok(climbPitch(26)===.14&&climbPitch(-1)<0&&climbPitch(50)<.16)
})
test('大步长不越界、不持续震动',()=>{
  const c=pilot()
  for(const d of [-1,1])for(let i=0;i<5;i++){
    climb(c,d,30);assert.equal(c.alt,d<0?1.8:58);assert.equal(c.vy,0)
  }
})

test('轻按 100 毫秒立即响应，四分之一秒升高至少 3.5 米',()=>{
  assert.equal(MAX_VY,26)
  const c=pilot();climb(c,1,.1)
  assert.ok(c.vy>18&&c.alt-initialAltitude>1.8)
  const stepped=pilot()
  for(let i=0;i<15;i++)climb(stepped,1,1/60)
  assert.ok(stepped.alt-initialAltitude>=3.5)
})
