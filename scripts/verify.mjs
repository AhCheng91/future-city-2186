import {readFileSync,readdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'

assert.doesNotMatch(readFileSync('dist/index.html','utf8'),/https?:\/\//i)
const shots='screenshots/'
const report=JSON.parse(readFileSync(shots+'report.json','utf8'))
const files=report.screenshots.map(s=>s.file)
const html=readFileSync('index.html','utf8')
for(const id of ['hudPill','menu','drawer','soundModes','musicVolume','sfxVolume','telemetry','biomeToast'])assert.ok(html.includes('id="'+id+'"'))
assert.doesNotMatch(html,/id="(race|stats|open|speedometer)"/)
const required=['01-mobile-neon-v31','02-mobile-abyss-v31','03-mobile-solaris-v31',
  '04-mobile-orbital-v31','05-mobile-drawer-volumes-v31','06-desktop-solaris-v31']
assert.deepEqual(files,required.map(s=>s+'.png'))
for(const key of ['consoleErrors','pageExceptions','logErrors','failedRequests','externalRequests'])assert.equal(report[key],0)
if(report.controlsRun){
  assert.equal(report.controlsRun.issues.length,0)
  assert.equal(report.controlsRun.failure,undefined)
}
assert.equal(report.issues.length,0)
assert.equal(report.failure,undefined)
assert.ok(report.controls?.passed>=80)
assert.ok(report.ringCount===28)
for(const id of ['hudMinimal','hudDrawer','menuToggle','eyeHidden','soundModes','audioMusic','musicBiomeMorph','biomeToast','biomeTransition','radarBiomes',
  'volumeDefaults','volumeSliders','volumeAccessibility','volumePersistence','volumeNodesAfterReload','volumeModeall','volumeModesfx',
  'volumeModemute','volumeIsolation','sweep72','sweep120','sweepSeam','magnet']){
  assert.ok(report.controls.checks[id],id)
}
assert.equal(report.biomeCount,4)
assert.deepEqual(report.distinctBiomes,['neon','abyss','solaris','orbital'])
assert.ok(report.circuitLength>=4000&&report.circuitLength<=4800)
assert.equal(new Set(report.distinctBiomes).size,4)
const sizes={}
function directory(path){
  for(const entry of readdirSync(path,{withFileTypes:true})){
    const name=path+'/'+entry.name
    if(entry.isDirectory())directory(name)
    else sizes[name]=readFileSync(name).length
  }
}
directory('dist')
const total=Object.values(sizes).reduce((a,b)=>a+b,0)
assert.ok(total<=819200)
console.log('dist',sizes,total,'bytes')
const [neon,abyss,solaris,orbital,drawer,desktop]=report.screenshots
for(const shot of report.screenshots){
  assert.equal(shot.quality,'balanced')
  assert.ok(Object.values(shot.effective).every(Boolean))
  assert.equal(shot.drawerOpen,shot===drawer)
  assert.ok(!shot.hudHidden&&shot.mode==='drive')
  assert.equal(shot.weather,'morning')
}
assert.deepEqual([neon,abyss,solaris,orbital].map(s=>s.biome),report.distinctBiomes)
assert.ok(1150-neon.s>=400&&1150-neon.s<=600)
for(const shot of [solaris,desktop]){
  assert.equal(shot.biome,'solaris')
  assert.ok(shot.s>=report.circuitLength/2+200&&shot.s<=report.circuitLength/2+950)
  assert.ok(shot.drawCalls<=105&&shot.triangles<=380000)
}
assert.ok(orbital.altitude>=42&&orbital.altitude<=52)
assert.deepEqual(drawer.volumePercent,{music:80,sfx:50})
assert.equal(desktop.width,1280)
assert.ok(Object.values(report.controls.techniques).length===5)
for(const change of Object.values(report.controls.techniques))assert.ok(change.mean>.1&&change.max>20)

// Chromium emits non-interlaced RGB or RGBA. Undo PNG's five row filters
// so comparisons check the actual pixels rather than compressed bytes.
function paeth(a,b,c){
  const da=Math.abs(b-c),db=Math.abs(a-c),dc=Math.abs(a+b-2*c)
  return da<=db&&da<=dc?a:db<=dc?b:c
}
function decode(file,width,height){
  const buf=readFileSync(shots+file)
  assert.equal(buf.readBigUInt64BE(0),0x89504e470d0a1a0an)
  assert.equal(buf.readUInt32BE(16),width)
  assert.equal(buf.readUInt32BE(20),height)
  assert.equal(buf[24],8);assert.equal(buf[28],0)
  const channels=buf[25]===2 ? 3 : buf[25]===6 ? 4 : 0
  assert.ok(channels)
  const parts=[]
  for(let i=8;i<buf.length;){
    const n=buf.readUInt32BE(i)
    if(buf.toString('ascii',i+4,i+8)==='IDAT')parts.push(buf.subarray(i+8,i+8+n))
    i+=n+12
  }
  const stride=width*channels, raw=inflateSync(Buffer.concat(parts))
  assert.equal(raw.length,(stride+1)*height)
  const data=new Uint8Array(height*stride)
  let off=0,index=0
  for(let y=0;y<height;y++){
    const filter=raw[off++]
    assert.ok(filter<=4)
    for(let x=0;x<stride;x++,index++){
      const a=x>=channels?data[index-channels]:0
      const b=y?data[index-stride]:0
      const c=x>=channels&&y?data[index-stride-channels]:0
      const prev=filter===0?0:filter===1?a:filter===2?b:filter===3?(a+b)>>1:paeth(a,b,c)
      data[index]=prev+raw[off++]
    }
  }
  return {data,channels}
}

for(const [n,file] of files.entries()){
  const [width,height]=file.includes('landscape')?[1688,780]:file.includes('desktop')?[1280,720]:[780,1688]
  const {data,channels}=decode(file,width,height)
  const shot=report.screenshots[n]
  assert.deepEqual([shot.width,shot.height],[width,height])
  assert.ok(shot.drawCalls>10&&shot.drawCalls<=(shot===desktop?140:125)&&shot.triangles>1000&&shot.triangles<=450000)
  if(shot===orbital){
    // Sample the unobstructed cloud bank above the car, left of the guide ring.
    let dark=0,purple=0,silver=0,count=0
    for(let y=850;y<1130;y++)for(let x=110;x<440;x++){
      const i=(y*width+x)*channels,r=data[i],g=data[i+1],b=data[i+2]
      const luma=(r+2*g+b)/4
      if(luma<50)dark++
      if(b>g+12&&r>g+9)purple++
      if(luma>155&&b>=g&&g>=r)silver++
      count++
    }
    assert.ok(dark/count<.001&&purple/count<.001&&silver/count>.9)
    console.log('云海像素',count,'暗点',dark,'紫点',purple,'浅银蓝',silver)
  }
  const pixels=width*height
  let sum=0,squares=0,blacks=0
  for(let i=0;i<data.length;i+=channels){
    const value=(data[i]+2*data[i+1]+data[i+2])/4
    sum+=value;squares+=value*value
    if(value===0)blacks++
  }
  const mean=sum/pixels,sd=Math.sqrt(squares/pixels-mean*mean)
  console.log(file,width+'×'+height,'亮度',mean.toFixed(1),'标准差',sd.toFixed(1))
  assert.ok(mean>12&&mean<241&&sd>14&&blacks<pixels*.04)
}
console.log('构建入口与',files.length,'张截图校验通过')
