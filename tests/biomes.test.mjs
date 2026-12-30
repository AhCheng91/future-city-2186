import test from 'node:test'
import assert from 'node:assert/strict'
import {biomes,biomeAt,blendHalf,sampleBiome,blendPalette,resolvePalette,biomeVisibility,
  hexToRgb,mixRgb,rgbDistance,palettes} from '../src/pure/biomes.js'
import {lengths,L,point,deltaS,wrapS} from '../src/pure/circuit.js'
import {biomeToastVisible,biomeToastText} from '../src/pure/hudModel.js'
import {landmarks,approaches,approachPoint} from '../src/pure/landmarks.js'
import {colliders,bankLimit} from '../src/pure/collision.js'
import {cityLayout} from '../src/pure/cityLayout.js'
import {rings} from '../src/pure/rings.js'
import {bounds} from '../src/pure/radar.js'

const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' ≈ '+b)
test('实际门坐标、窗口和地图四至',()=>{
  assert.deepEqual(lengths,[0,1150,1150+330*Math.PI,2300+330*Math.PI,2300+660*Math.PI])
  assert.equal(blendHalf*2,280)
  assert.deepEqual(bounds,{minX:0,maxX:660,minZ:-905,maxZ:905})
  assert.deepEqual(biomes.map(b=>b.color),['#67faff','#3ff0d8','#ffb24d','#c2a6ff'])
})
test('归一化颜色运算和八位距离',()=>{
  assert.deepEqual(hexToRgb('#ff0000'),[1,0,0])
  assert.deepEqual(mixRgb([1,0,0],[0,1,0],.5),[.5,.5,0])
  near(rgbDistance([0,1,0],[0,1,1]),255)
})
test('生态提示淡出边界',()=>{
  assert.equal(biomeToastText('深海穹顶'),'进入 · 深海穹顶')
  assert.ok(!biomeToastVisible(null,0)&&biomeToastVisible(1,3.59)&&!biomeToastVisible(1,3.61))
})
test('最高环与中低环',()=>{
  assert.ok(Math.max(...rings.map(r=>r.alt))>=52)
  assert.ok(rings.filter(r=>r.alt>=8&&r.alt<=16).length>=4)
})
const boxes=colliders(cityLayout())
for(const kind of ['rail','arch','support','tether','obelisk','focus','jelly'])test(kind+' 登记且通道净空',()=>{
  const list=boxes.filter(b=>b.kind===kind)
  assert.ok(list.length&&list.every(b=>b.bottom>=62||Math.abs(b.lateral)-b.hw>=24))
})
for(const [to,b] of biomes.entries()){
  const {start:g,id,end}=b,from=(to+3)%4,prev=biomes[from].id
  const a=resolvePalette(prev),z=resolvePalette(id)
  test(id+' 弧长及左右归属',()=>{
    assert.ok(end-g>=900&&end-g<=1250)
    assert.equal(biomeAt(g-.00001).id,prev)
    assert.equal(biomeAt(g).id,id)
    assert.equal(rings.filter(r=>r.biome===id).length,7)
  })
  test(id+' 左闭右开含回绕',()=>{
    assert.deepEqual(sampleBiome(g-140.001),{from,to:from,mix:0,gate:null})
    assert.deepEqual(sampleBiome(g-140),{from,to,mix:0,gate:g})
    assert.deepEqual(sampleBiome(g),{from,to,mix:.5,gate:g})
    near(sampleBiome(g+139.999).mix,1-.001/280)
    assert.deepEqual(sampleBiome(g+140),{from:to,to,mix:0,gate:null})
    near(sampleBiome(g+3*L).mix,.5)
  })
  test(id+' 窗口外与内侧极限一致',()=>{
    for(const d of [-140,140,0]){
      const left=blendPalette(sampleBiome(g+d-1e-6)),right=blendPalette(sampleBiome(g+d+1e-6))
      for(const k in left)if(Array.isArray(left[k]))assert.ok(rgbDistance(left[k],right[k])<.001)
      else near(left[k],right[k],1e-6)
    }
  })
  test(id+' 端点与中点光照天空雾',()=>{
    for(const mix of [0,.5,1]){
      const p=blendPalette({from,to,mix})
      for(const k in a){
        if(Array.isArray(a[k]))assert.deepEqual(p[k],mixRgb(a[k],z[k],mix))
        else near(p[k],a[k]*(1-mix)+z[k]*mix)
      }
    }
  })
  test(id+' 每百分之一色彩变化无断层',()=>{
    let p=a
    for(let i=1;i<=100;i++){
      const next=blendPalette({from,to,mix:i/100})
      for(const k in a)if(Array.isArray(a[k]))next[k].forEach((v,j)=>near(v,p[k][j],.016))
      p=next
    }
  })
  test(id+' 大气透过与预告距离',()=>{
    assert.ok(Math.exp(-((a.density*550)**2))>=.2)
    const giants=landmarks.filter(p=>p.biome===id&&p.height>=180)
    assert.ok(giants.length>=2&&giants.some(p=>p.s-g>=20&&p.s-g<=260))
  })
  test(id+' 飞行走廊与地标净距',()=>{
    for(const p of landmarks.filter(p=>p.biome===id)){
      assert.equal(biomeAt(p.s).id,id)
      assert.ok(p.clearance>=62||Math.abs(p.lateral)>=62)
      for(const r of rings){
        const v=point(r.s,r.lateral),w=point(p.s,p.lateral)
        assert.ok(Math.hypot(v.x-w.x,v.z-w.z)>=12+r.radius)
        assert.ok(Math.hypot(deltaS(r.s,p.s),r.lateral-p.lateral)>=12)
      }
    }
  })
  test(id+' 生态剔除的前后边界',()=>{
    for(const d of [0,500,1400,1500])assert.ok(biomeVisibility(b,g-d))
    for(const d of [0,500,900])assert.ok(biomeVisibility(b,end+d))
    for(const s of [g-1501,g-2200,end+901,end+1200])assert.ok(!biomeVisibility(b,s))
    assert.ok(!biomeVisibility(b,wrapS(g-2500),1500,700))
  })
  test(id+' 低空岸线与抬升限制',()=>{
    assert.equal(bankLimit(g,2),[17.5,22.5,10.5,14.5][to])
    assert.equal(bankLimit(g,2.6),46)
    assert.equal(b.surface.water,to!==3)
  })
  for(const climate of ['morning','dusk','rain'])test(id+' '+climate+' 配色可解析与辨识度',()=>{
    const p=resolvePalette(id,climate)
    assert.deepEqual(Object.keys(p),Object.keys(palettes.neon))
    assert.ok(Object.values(p).flat().every(Number.isFinite))
    assert.equal(p.rain,+(climate==='rain'))
    near(p.density,z.density*({morning:1,dusk:1.1,rain:1.15})[climate])
    for(const other of biomes)if(other!==b){
      const q=resolvePalette(other.id,climate)
      for(const k of ['fog','horizon'])assert.ok(rgbDistance(p[k],q[k])>=60,k+' '+other.id)
    }
  })
}
for(const b of [biomes[0],biomes[2]])test(b.id+' 弯道前方400至600米内有可见轮廓',()=>{
  const giants=approaches[b.id].filter(([,height])=>height>=180).map(([lat])=>approachPoint(b.start,lat))
  for(let d=400;d<=600;d+=10){
    const car=point(b.start-d)
    assert.ok(giants.some(p=>{
      const dx=p.x-car.x,dz=p.z-car.z
      const along=dx*car.tx+dz*car.tz,offset=dx*car.nx+dz*car.nz
      return along>395&&along<660&&Math.abs(Math.atan2(offset,along)-.032)<.25
    }))
  }
})
