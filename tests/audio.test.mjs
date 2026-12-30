import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {thrusterParams,windGain,rainGain,padParams,chimeNotes,verticalShiftParams,
  volumeKey,defaultVolumes,clampVolume,parseVolumes,serializeVolumes,busGains,DUCK_FLOOR,DUCK_END,whooshGain,
  thudParams,canThud,masterGain,limiter} from '../src/pure/audioModel.js'
for(const key of ['frequency','cutoff','gain'])test('推进器单调 '+key,()=>{
  for(let i=0;i<100;i++)assert.ok(thrusterParams(i/100)[key]<thrusterParams((i+1)/100)[key])
})
test('速度越界夹紧',()=>{
  assert.deepEqual(thrusterParams(-5),thrusterParams(0));assert.deepEqual(thrusterParams(9),thrusterParams(1))
  assert.equal(thrusterParams(1).frequency,128);assert.equal(thrusterParams(0).cutoff,300)
})
test('冲刺音高与滤波提升',()=>{
  for(const s of [0,.3,.6,1]){
    const a=thrusterParams(s),b=thrusterParams(s,true),c=thrusterParams(s,true,true)
    assert.ok(a.frequency<b.frequency&&b.frequency<c.frequency&&c.frequency<=175)
    assert.ok(a.cutoff<b.cutoff&&b.cutoff<c.cutoff&&c.cutoff<=3500)
  }
})
test('风噪随速度和高度提高',()=>{
  for(let i=1;i<20;i++){
    assert.ok(windGain(i/20,.5)>windGain((i-1)/20,.5))
    assert.ok(windGain(.5,i/20)>windGain(.5,(i-1)/20))
  }
  assert.ok(windGain(6,3)<.5)
})
test('只有雨夜开启雨声',()=>{
  assert.equal(rainGain('morning'),0);assert.equal(rainGain('dusk'),0)
  assert.ok(rainGain('rain')>0);assert.equal(rainGain('rain',true),0)
})
test('和弦垫频率增益范围',()=>{
  for(const a of [-2,.5,4]){
    const p=padParams(a);assert.ok(p.gain>.04&&p.gain<.09&&p.cutoff>500&&p.cutoff<1000)
  }
})
test('穿环琶音长度、五声音阶、单调与上限',()=>{
  for(let i=1;i<=25;i++){
    const notes=chimeNotes(i)
    assert.ok(notes.length>=3&&notes.length<=5)
    assert.ok(notes.every((n,j)=>[0,2,4,7,9].includes(n%12)&&(!j||n>notes[j-1])&&n<=92))
  }
  assert.ok(chimeNotes(12)[0]>chimeNotes(1)[0])
})
test('升降方向改变喷口滤波',()=>{
  assert.equal(verticalShiftParams(0).gain,0)
  assert.ok(verticalShiftParams(12).frequency>verticalShiftParams(-12).frequency)
})
test('撞击强度与限频',()=>{
  assert.equal(thudParams(-1).strength,0);assert.equal(thudParams(10).strength,1)
  assert.ok(thudParams(.9).gain>thudParams(.1).gain)
  assert.ok(!canThud(1.199,1)&&canThud(1.2,1))
})
test('静音与动态压缩参数',()=>{
  assert.equal(masterGain(true),0);assert.ok(masterGain(false)<=.6)
  assert.ok(limiter.threshold<0&&limiter.ratio>=8&&limiter.knee===12&&limiter.attack<.01&&limiter.release>=.1)
})
test('真实声部和限幅器，无媒体依赖',()=>{
  const code=readFileSync('src/audio/soundscape.js','utf8')
  for(const s of ['AudioContext','new DynamicsCompressorNode','createOscillator','createBiquadFilter','createBuffer','setTargetAtTime','linearRampToValueAtTime'])assert.ok(code.includes(s))
  assert.doesNotMatch(code,/https?:|fetch\(|new Audio\(/)
})

test('音量默认值与独立存储键',()=>{
  assert.equal(volumeKey,'city2186.volumes.v1')
  assert.deepEqual(defaultVolumes,{music:.8,sfx:.5})
})
test('损坏音量按通道回退，合法零值保留，越界夹紧',()=>{
  for(const raw of [null,undefined,'bad','null','{}','[]','{"music":null,"sfx":"1"}'])
    assert.deepEqual(parseVolumes(raw),defaultVolumes)
  assert.deepEqual(parseVolumes('{"music":0}'),{music:0,sfx:.5})
  assert.deepEqual(parseVolumes('{"music":9,"sfx":-1}'),{music:1,sfx:0})
  assert.equal(clampVolume(-2),0);assert.equal(clampVolume(4),1)
  assert.deepEqual(parseVolumes(serializeVolumes({music:NaN,sfx:.37,extra:1})),{music:.8,sfx:.37})
})
for(const mode of ['all','sfx','mute'])test(mode+' 模式双通道零值、中点与满量程',()=>{
  for(const music of [0,.5,1])for(const sfx of [0,.5,1]){
    assert.deepEqual(busGains(mode,{music,sfx}),{master:mode==='mute'?0:.55,
      music:mode==='all'?music*.8:0,sfx:mode==='mute'?0:sfx*.5})
  }
})
test('持续层与加速噪声收敛，音乐短暂轻压',()=>{
  assert.ok(thrusterParams(1).gain<.13&&windGain(1,1)<.30)
  assert.ok(verticalShiftParams(26).gain<.095&&whooshGain(true)<=.34)
  assert.ok(DUCK_FLOOR>=.75&&DUCK_FLOOR<1&&DUCK_END<=.4)
})
