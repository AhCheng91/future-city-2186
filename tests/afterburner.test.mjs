import test from 'node:test'
import assert from 'node:assert/strict'
import {afterburnerState,AFTERBURNER_LENGTH_MULT,speedLineIntensity} from '../src/pure/afterburner.js'
import {chaseFov,damp} from '../src/pure/camera.js'

test('双喷口共用固定倍率，两个计时器重叠也只拉伸一次',()=>{
  assert.equal(AFTERBURNER_LENGTH_MULT,3)
  assert.equal(afterburnerState().lengthScale,1)
  for(const speed of [0,22,120]){
    for(const [boost,turbo,scale] of [[0,0,1],[.01,0,3],[0,.01,3],[2,2,3]]){
      assert.equal(afterburnerState({speed,boost,turbo,power:3}).lengthScale,scale)
    }
  }
})
test('尾焰能量在巡航、穿环、涡轮时依次增强',()=>{
  for(const key of ['level','core','glow','diamondEnergy']){
    const list=[{}, {speed:60},{speed:120},{speed:120,boost:1},{speed:120,turbo:1}]
    const values=list.map(p=>afterburnerState(p)[key])
    for(let i=1;i<values.length;i++)assert.ok(values[i]>values[i-1])
  }
})
test('速度线留出低速区，两档加速强度分明',()=>{
  for(const speed of [0,10,22,30])assert.equal(speedLineIntensity(speed),0)
  for(let s=0;s<=120;s++){
    const a=speedLineIntensity(s),b=speedLineIntensity(s,1),c=speedLineIntensity(s,0,1)
    assert.ok(a>=speedLineIntensity(s-1)&&a<b&&b>=.45&&b<=.7&&c>=.85&&c<=1)
    assert.equal(speedLineIntensity(s,1,1),c)
  }
})
test('追尾机位自然展宽，穿环 78 度，手动冲刺 86 度',()=>{
  assert.deepEqual([0,60,120].map(s=>chaseFov(s)),[58,61,64])
  for(const s of [-5,0,60,120,150]){
    assert.equal(chaseFov(s,1),78)
    assert.equal(chaseFov(s,0,1),86)
    assert.equal(chaseFov(s,1,1),86)
  }
  assert.ok(damp(58,86,13,.35)>85)
})
test('非数值与越界输入下的能量、视场与速度线保持有限',()=>{
  for(const n of [-Infinity,-1,0,1,1e30,Infinity,NaN]){
    const {lengthScale,...e}=afterburnerState({speed:n,boost:n,turbo:n,power:n})
    assert.ok([1,3].includes(lengthScale))
    for(const x of [...Object.values(e),speedLineIntensity(n,n,n)])assert.ok(Number.isFinite(x)&&x>=0&&x<=1)
    const f=chaseFov(n,n,n)
    assert.ok(f>=56&&f<=92)
  }
})
