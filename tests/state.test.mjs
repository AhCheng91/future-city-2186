import test from 'node:test'
import assert from 'node:assert/strict'
import { createFlags, names } from '../src/pure/flags.js'
import { tiers, tierId, resolvePixelRatio, effectiveFlags } from '../src/pure/quality.js'
import { damp, chaseFov, bank, cartesian, spherical, zoom, pitch, wheel, pinch } from '../src/pure/camera.js'
import { weather, defaultWeather } from '../src/pure/weather.js'
const ids=['volumetric','pbr','planarReflection','atmosphere','dof']
const levels=Object.values(tiers)
const allOn=Object.fromEntries(ids.map(k=>[k,true]))
test('三档像素比上限',()=>assert.deepEqual(levels.map(v=>v.dpr),[1,1.5,2]))
test('反射分辨率分级',()=>{
  assert.equal(tiers.low.reflection,0)
  assert.equal(tiers.balanced.reflection,.5)
  assert.ok(tiers.ultra.reflection>=.75)
})
for(const k of ['dof','rain','taps','msaa'])test(k+' 随画质递增',()=>assert.ok(levels[0][k]<levels[1][k]&&levels[2][k]>levels[1][k]))
test('原生比率低于上限时保留原生值',()=>assert.equal(resolvePixelRatio(1.25,'ultra'),1.25))
test('高分屏按档位限制',()=>assert.equal(resolvePixelRatio(3,'balanced'),1.5))
test('无效像素比回退',()=>assert.equal(resolvePixelRatio(undefined,'ultra'),1))
test('非法档位回退均衡',()=>{
  assert.equal(tierId('invalid'),'balanced')
  assert.equal(resolvePixelRatio(2,'constructor'),1.5)
})
test('流畅只覆盖反射',()=>{
  assert.deepEqual(effectiveFlags(allOn,'low'),{...allOn,planarReflection:false})
  assert.equal(allOn.planarReflection,true)
})
test('离开流畅档恢复用户偏好',()=>{
  const f=createFlags()
  assert.equal(f.effective('low').planarReflection,false)
  assert.equal(f.effective('balanced').planarReflection,true)
  f.set('planarReflection',false)
  assert.equal(f.effective('ultra').planarReflection,false)
})
test('五个开关标识固定',()=>assert.deepEqual(names(),ids))
test('默认全部开启',()=>assert.deepEqual(createFlags().snapshot(),allOn))
for(const id of ids)test('独立切换 '+id,()=>{
  const f=createFlags()
  f.toggle(id);assert.deepEqual(f.snapshot(),{...allOn,[id]:false})
  f.toggle(id);assert.deepEqual(f.snapshot(),allOn)
})
test('全关全开',()=>{
  const f=createFlags()
  f.setAll(false);assert.ok(Object.values(f.snapshot()).every(x=>!x))
  f.setAll(true);assert.deepEqual(f.snapshot(),allOn)
})
test('拒绝未知开关',()=>{
  const f=createFlags()
  f.set('wrong',true);f.toggle('constructor')
  assert.deepEqual(f.snapshot(),allOn)
})
test('快照与名称不可反向污染',()=>{
  const f=createFlags()
  f.snapshot().pbr=false;f.names().pop()
  assert.deepEqual(f.snapshot(),allOn);assert.deepEqual(f.names(),ids)
})
test('追尾阻尼逐步逼近且无过冲',()=>{
  let x=-3
  for(let i=0;i<100;i++){
    const y=damp(x,7,7,.016)
    assert.ok(y>x&&y<=7);x=y
  }
  assert.ok(Math.abs(x-7)<.001)
})
test('阻尼对步长划分不敏感',()=>assert.ok(Math.abs(damp(damp(0,10,3,.2),10,3,.8)-damp(0,10,3,1))<1e-8))
test('车速与 FOV 单调相关',()=>{
  for(let i=0;i<120;i++)assert.ok(chaseFov(i+1)>chaseFov(i))
})
test('视场角上下限',()=>assert.deepEqual([chaseFov(-1),chaseFov(130)],[58,64]))
test('转向侧倾正负及限幅',()=>{
  assert.equal(bank(0),0);assert.ok(bank(-.3)<0&&bank(.3)>0)
  assert.equal(bank(3),bank(1));assert.ok(bank(3)<.4)
})
test('轨道坐标精确互转',()=>{
  for(const a of [-3,-1,.5,2.8]){
    const v=cartesian(a,1.35,17),s=spherical(v.x,v.y,v.z)
    assert.ok(Math.abs(s.theta-a)+Math.abs(s.phi-1.35)+Math.abs(s.radius-17)<1e-9)
  }
})
test('球坐标半径夹取',()=>assert.deepEqual([-1,28,112].map(zoom),[5,28,110]))
test('轨道俯仰不翻转',()=>assert.ok(pitch(0)>0&&pitch(Math.PI)<Math.PI&&pitch(1)===1))
test('捏合比例及下限',()=>{
  assert.equal(pinch(20,80,160),10)
  assert.equal(pinch(20,80,40),40)
  assert.equal(pinch(7,25,100),5)
})
test('滚轮方向与可逆性',()=>{
  assert.ok(wheel(18,-80)<18&&wheel(18,80)>18)
  assert.ok(Math.abs(wheel(wheel(18,80),-80)-18)<1e-8)
})
test('预设中英文标识',()=>{
  assert.deepEqual(Object.keys(weather),['morning','dusk','rain'])
  assert.deepEqual(Object.values(weather).map(w=>w.name),['晴晨','雾霭黄昏','霓虹雨夜'])
})
test('默认晴晨',()=>assert.equal(defaultWeather,'morning'))
test('只有雨夜降水',()=>assert.deepEqual(Object.values(weather).map(w=>w.rain),[false,false,true]))
test('雾密度相对关系',()=>{
  assert.ok(weather.morning.density<weather.rain.density&&weather.rain.density<weather.dusk.density)
  assert.ok(weather.morning.density>=.0015&&weather.dusk.density<=.005)
})
test('所有天气的颜色字段合法',()=>{
  for(const w of Object.values(weather))for(const k of ['zenith','sky','horizon','fog','sun','ambient','ground','deep','beam','secondary'])assert.match(w[k],/^#[a-f\d]{6}$/i)
})
