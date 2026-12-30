import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {collectorSpires,gantries,GANTRY_BOTTOM,heliostats,mesas,saltTowers,skiffs} from '../src/pure/solarisLayout.js'
import {biomes,biomeAt} from '../src/pure/biomes.js'
import {landmarks} from '../src/pure/landmarks.js'
import {rings} from '../src/pure/rings.js'
import {point} from '../src/pure/circuit.js'
import {clearance,obb} from '../src/pure/collision.js'

const code=readFileSync('src/world/biomes/solaris.js','utf8')
test('沙海五类建筑与动画使用合批或实例绘制',()=>{
  for(const term of ['collectors(props,m,bank)','conduits(bank)','canyon(dunes,m)','patrol(root,m)',
    'sandVeils(root,b,rand)','saltField(main)','new T.InstancedMesh(geometry,material,skiffs.length)',
    'T.AdditiveBlending','instanceColor.needsUpdate','new T.PlaneGeometry','sediment'])assert.ok(code.includes(term),term)
})
test('集热塔均在走廊外，84 面定日镜避开塔座',()=>{
  assert.equal(collectorSpires.length,12)
  assert.equal(heliostats.length,84)
  for(const t of collectorSpires){
    assert.equal(biomeAt(t.s).id,'solaris')
    assert.ok(t.s>biomes[2].start+60&&t.s<biomes[2].end-60)
    assert.ok(t.height>=70&&t.height<=220&&Math.abs(t.lateral)-t.halfWidth>46+2.6)
    for(const mirror of heliostats){
      assert.ok(Math.abs(mirror.s-t.s)>=t.halfDepth+6||Math.abs(mirror.lateral-t.lateral)>=t.halfWidth+6)
    }
  }
})
test('五座拱架与十二座巨塔的包围盒均避开 88 环',()=>{
  assert.equal(gantries.length,5)
  assert.ok(GANTRY_BOTTOM>=62)
  const boxes=collectorSpires.map(t=>obb('spire',t.s,t.lateral,2*t.halfWidth,2*t.halfDepth,0,t.height))
  for(const g of gantries){
    assert.ok(g.bottom>=62&&g.span>=80&&g.span<=120)
    boxes.push(obb('gantry',g.s,0,g.span,14,g.bottom,95))
  }
  assert.equal(rings.length,88)
  for(const r of rings)for(const b of boxes){
    assert.ok(clearance(point(r.s,r.lateral,r.alt),b)>=r.radius+2)
  }
})
test('峡谷台地分布于两侧，与方尖碑和聚焦塔分离',()=>{
  assert.ok(mesas.length>=20)
  for(const m of mesas){
    assert.ok(m.height>=40&&m.height<=170&&Math.abs(m.lateral)-m.radius>=95)
    for(const l of landmarks.filter(l=>l.biome==='solaris')){
      const half=l.kind==='focus'?20:34
      assert.ok(Math.abs(m.s-l.s)>m.radius*1.36+half||Math.abs(m.lateral-l.lateral)>m.radius+half)
    }
  }
})
test('十四架巡逻艇与八座远方熔盐塔分属副航道和远景',()=>{
  assert.equal(skiffs.length,14);assert.equal(saltTowers.length,8)
  for(const v of skiffs)assert.ok(Math.abs(v.lateral)>=22&&Math.abs(v.lateral)<=44&&v.alt>=12&&v.alt<=46)
  for(const t of saltTowers)assert.ok(t.s-2480>=400&&t.s-2480<=900&&Math.abs(t.lateral)>80)
})
