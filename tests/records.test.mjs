import test from 'node:test'
import assert from 'node:assert/strict'
import {recordsKey,parseRecords,updateRecords,readRecords,saveRecords} from '../src/pure/records.js'
import {formatFps,formatTime,hudState,toastVisible} from '../src/pure/hudModel.js'
const empty={bestLapMs:null,highScore:0,laps:0},one={bestLapMs:45000,highScore:700,laps:1}
test('纪录键名',()=>assert.equal(recordsKey,'city2186.records.v1'))
test('安全序列化往返',()=>{
  const store={getItem(k){return this[k]},setItem(k,v){this[k]=v}}
  assert.ok(saveRecords(store,one));assert.deepEqual(readRecords(store),one)
})
test('损坏、旧版与非数字回退',()=>{
  for(const v of [null,'bad','{}','[]','{"best":9}',JSON.stringify({...one,laps:-1}),
    JSON.stringify({...one,highScore:'700'}),JSON.stringify({...one,bestLapMs:-12})])assert.deepEqual(parseRecords(v),empty)
})
test('第一圈写入',()=>assert.deepEqual(updateRecords(empty,{lapMs:45000,score:700}),one))
test('慢圈仅改善积分',()=>assert.deepEqual(updateRecords(one,{lapMs:51000,score:900}),{...one,laps:2,highScore:900}))
test('快圈仅改善时间',()=>assert.deepEqual(updateRecords(one,{lapMs:43400,score:500}),{...one,laps:2,bestLapMs:43400}))
test('隐私模式和写入配额',()=>{
  const bad=()=>{throw Error('storage unavailable')},store={getItem:bad,setItem:bad}
  assert.deepEqual(readRecords(store),empty);assert.equal(saveRecords(store,one),false)
})
test('圈速格式',()=>{
  assert.equal(formatTime(null),'—');assert.equal(formatTime(61.29),'01:01.2');assert.equal(formatTime(0),'00:00.0')
})
test('无采样帧率格式',()=>{
  for(const v of [0,null,NaN,undefined,Infinity,-1])assert.equal(formatFps(v),'--')
})
test('有效帧率始终为非零数值',()=>{
  assert.equal(formatFps(1/.5),'2');assert.equal(formatFps(1.24),'1.2')
  assert.equal(formatFps(.01),'0.1');assert.equal(formatFps(59.87),'60')
})
test('壁纸模式恢复幂等',()=>{
  assert.equal(hudState(false,'toggle'),true)
  assert.equal(hudState(true,'restore'),false);assert.equal(hudState(false,'restore'),false)
})
test('提示时间窗口',()=>{
  assert.ok(!toastVisible(null,0)&&toastVisible(2,3)&&!toastVisible(2,5))
})
