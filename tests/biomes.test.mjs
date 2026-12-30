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
  assert.deepEqual(biomes.map(b=>b.color),['#69baca','#66c5aa','#d7a46b','#a5ccda'])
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
    assert.ok(rings.filter(r=>r.biome===id).length===10)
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

function hsl([r,g,b]){
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo
  if(!d)return {h:0,s:0}
  const h=hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d
  return {h:(h*60+360)%360,s:d/(1-Math.abs(hi+lo-1))}
}
test('轨道全色板为低饱和冷银蓝，保留清冷星空',()=>{
  const p=resolvePalette('orbital','morning')
  assert.equal(p.stars,1)
  for(const rgb of Object.values(p).filter(Array.isArray)){
    const {h,s}=hsl(rgb)
    assert.ok(h>=190&&h<=240&&rgb[2]>=rgb[0]&&s<=.45,JSON.stringify({rgb,h,s}))
  }
})
test('云层径向淡出，极光移除洋红',async()=>{
  const {readFileSync}=await import('node:fs')
  const sky=readFileSync('src/world/sky.js','utf8')
  const sea=readFileSync('src/world/biomes/orbital.js','utf8')
  assert.ok(!sky.includes('vec3(.88,.09,1.46)')&&sky.includes('vec3(.35,.78,.92)'))
  assert.match(sea,/radialFade\(v\)/)
  assert.doesNotMatch(sea,/0x569dff|0x87fbff|smoothstep\(\.38,\.5,abs/)
})

// Mean HSL saturation of these nine morning colors in v3.0, before tone mapping.
const baseline={neon:.83090,abyss:.83721,solaris:.80503,orbital:.78917}
for(const {id} of biomes)test(id+' 晴晨九色平均饱和度较 v3.0 降低至少三成',()=>{
  const p=resolvePalette(id,'morning')
  const keys=['zenith','sky','horizon','fog','sun','ambient','ground','beam','secondary']
  const mean=keys.reduce((sum,key)=>sum+hsl(p[key]).s,0)/keys.length
  assert.ok(mean<=Math.min(.46,baseline[id]*.70),String(mean))
  if(id==='neon')for(const rgb of Object.values(p).filter(Array.isArray)){
    const {h,s}=hsl(rgb)
    assert.ok(h<290||h>345||s<=.45)
  }
})

for(const weather of ['dusk','rain'])test('轨道 '+weather+' 仍保留钢蓝与冷银',()=>{
  const p=resolvePalette('orbital',weather)
  for(const key of ['sky','horizon','fog','beam','secondary']){
    const [r,g,b]=p[key]
    assert.ok(b>=g&&g>=r,key)
  }
})
