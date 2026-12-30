import test from 'node:test'
import assert from 'node:assert/strict'
import {musicStates,musicState,continuous,midiToHz,stepSeconds,chordAt,bassAt,arpAt} from '../src/pure/musicModel.js'
import {soundModes,nextMode,modeLabel,busGains} from '../src/pure/audioModel.js'
import {biomes,sampleBiome} from '../src/pure/biomes.js'

test('标准音与分拍',()=>{
  assert.equal(midiToHz(69),440)
  assert.equal(midiToHz(57),220)
  assert.equal(stepSeconds(120),.125)
  assert.equal(stepSeconds(75,2),.4)
})
test('声音循环及对应中文',()=>{
  assert.deepEqual(soundModes.map(nextMode),['sfx','mute','all'])
  assert.deepEqual(soundModes.map(modeLabel),['全开','仅音效','静音'])
})
test('模式分级与安全电平',()=>{
  const [all,sfx,mute]=soundModes.map(mode=>busGains(mode))
  assert.ok(all.master===.55&&Math.abs(all.music-.64)<1e-8&&all.sfx===.25)
  assert.deepEqual(sfx,{...all,music:0})
  assert.deepEqual(mute,{master:0,music:0,sfx:0})
})
for(const [i,{id,start}] of biomes.entries()){
  const b=musicStates[id],a=musicStates[biomes[(i+3)%4].id]
  test(id+' 速度音区音阶与和声个性',()=>{
    for(const c of Object.values(musicStates))if(c!==b){
      assert.ok(Math.abs(b.bpm-c.bpm)>=8&&Math.abs(b.cutoff-c.cutoff)>=250)
      for(const k of ['arpOctave','root','chords','scale'])assert.notDeepEqual(b[k],c[k])
    }
  })
  test(id+' 循环序列与反馈稳定',()=>{
    assert.ok(b.delayFeedback>=0&&b.delayFeedback<.6&&b.delayTime*60/b.bpm<=.8)
    assert.equal(b.chords.length,4)
    for(const p of [b.bassPattern,b.arpPattern])assert.equal(p.length,16)
    for(let j=0;j<16;j++){
      const chord=chordAt(b,j)
      assert.ok(chord.length>=3&&chord.length<=5&&chord.every(Number.isFinite))
      assert.deepEqual(chordAt(b,j+4),chord)
      assert.equal(bassAt(b,j+16),b.bassPattern[j])
      assert.equal(arpAt(b,j+16),b.arpPattern[j])
      assert.ok(arpAt(b,j)===null||Number.isFinite(chord[arpAt(b,j)]))
    }
  })
  test(id+' 过渡端点与门中点',()=>{
    const pure=musicState(sampleBiome(start+150)),middle=musicState(sampleBiome(start))
    for(const k in b)assert.deepEqual(pure[k],b[k])
    for(const k of continuous)assert.equal(middle[k],(a[k]+b[k])/2)
    assert.equal(middle.biome,id)
    assert.equal(middle.mix,.5)
    assert.equal(musicState(sampleBiome(start-.01)).root,a.root)
  })
  test(id+' 音乐与弧长每百分之一同步',()=>{
    for(let j=0;j<=100;j++){
      const s=musicState(sampleBiome(start-140+2.8*j))
      for(const k of continuous)assert.ok(Math.abs(s[k]-(a[k]+(b[k]-a[k])*j/100))<1e-7,k)
    }
  })
}
