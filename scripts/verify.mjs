import {readFileSync,readdirSync} from 'node:fs'
import {imageStats} from './pixels.mjs'
import {strict as assert} from 'node:assert'

assert.doesNotMatch(readFileSync('dist/index.html','utf8'),/https?:\/\//i)
const shots='screenshots/'
const report=JSON.parse(readFileSync(shots+'report.json','utf8'))
const files=report.screenshots.map(s=>s.file)
const html=readFileSync('index.html','utf8')
for(const id of ['hudPill','menu','drawer','soundModes','musicVolume','sfxVolume','telemetry','biomeToast','comboPing'])assert.ok(html.includes('id="'+id+'"'))
assert.doesNotMatch(html,/id="(race|stats|open|speedometer)"/)
const required=['01-mobile-corridor-neon-v321','02-mobile-turbo-afterburner-v321','03-mobile-ring-shockwave-v321',
  '04-mobile-corridor-solaris-v321','05-mobile-cinematic-roam-v321','06-desktop-corridor-v321']
assert.deepEqual(files,required.map(s=>s+'.png'))
for(const key of ['consoleErrors','pageExceptions','logErrors','failedRequests','externalRequests'])assert.equal(report[key],0)
if(report.controlsRun){
  assert.equal(report.controlsRun.issues.length,0)
  assert.equal(report.controlsRun.failure,undefined)
}
assert.equal(report.issues.length,0)
assert.equal(report.failure,undefined)
assert.ok(report.controls?.passed>=105)
assert.ok(report.ringCount===40)
for(const id of ['hudMinimal','hudDrawer','menuToggle','eyeHidden','soundModes','audioMusic','musicBiomeMorph','biomeToast','biomeTransition','radarBiomes',
  'volumeDefaults','volumeSliders','volumeAccessibility','volumePersistence','volumeNodesAfterReload','volumeModeall','volumeModesfx',
  'volumeModemute','volumeIsolation','sweep72','sweep96','sweep120','sweepSeam','magnet','burstWake','lap','persistence',
  'corridor40','overlap','comboRefresh','cinematic','cinematicCycle','cinematicDrag','cinematicClear','cinematicReplay','cinematicLap','afterburner','fovPunch','speedLines','shockwave','comboPing']){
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
assert.ok(total<=778240)
console.log('dist',sizes,total,'bytes')
const [neon,turbo,shock,solaris,roam,desktop]=report.screenshots
for(const shot of report.screenshots){
  assert.equal(shot.quality,'balanced')
  assert.ok(Object.values(shot.effective).every(Boolean))
  assert.equal(shot.drawerOpen,false)
  assert.ok(!shot.hudHidden)
  assert.equal(shot.mode,shot===roam?'orbit':'drive')
  assert.equal(shot.weather,'morning')
}
assert.equal(neon.biome,'neon')
assert.ok(neon.s>=150&&neon.s<=1000)
assert.equal(solaris.biome,'solaris')
assert.ok(solaris.s>=report.circuitLength/2+200&&solaris.s<=report.circuitLength/2+950)
assert.ok(solaris.drawCalls<=105&&solaris.triangles<=380000)
assert.equal(roam.mode,'orbit')
assert.ok(roam.cinematic?.clearance>=1.5&&roam.cinematic.elapsed>=.8&&roam.cinematic.blend===1)
assert.ok(Number.isInteger(roam.cinematic.index)&&roam.cinematic.index>=0&&roam.cinematic.index<5)
assert.equal(['skim','side','hero','aerial','orbit'][roam.cinematic.index],roam.cinematic.preset)
assert.deepEqual([desktop.width,desktop.height],[1280,720])
for(const s of report.screenshots){
  assert.ok(report.distinctBiomes.includes(s.biome))
  assert.equal(s.fx.fov,s.fov)
  assert.equal(s.fx.turbo,s.turbo)
  assert.equal(s.fx.boost,s.boost)
  assert.equal(s.fx.afterburnerLength,s.turbo||s.boost?3:1)
  assert.ok(s.fx.speedLine>=0&&s.fx.speedLine<=1)
}
assert.ok(turbo.biome==='neon'&&turbo.turbo>0&&turbo.fx.afterburnerLength===3&&turbo.fx.speedLine>.5&&turbo.fov>84)
assert.ok(shock.boost>0&&shock.fx.shockActive&&shock.fx.shockAge>=.08&&shock.fx.shockAge<=.16)
assert.ok(shock.fx.shockWaves===2&&shock.fx.streaks>0&&shock.fx.rimFlash>0&&shock.fx.pingVisible)
assert.deepEqual(neon.volumePercent,{music:80,sfx:50})
assert.ok(Object.values(report.controls.techniques).length===5)
for(const change of Object.values(report.controls.techniques))assert.ok(change.mean>.1&&change.max>20)

for(const [n,file] of files.entries()){
  const [width,height]=file.includes('desktop')?[1280,720]:[780,1688]
  const shot=report.screenshots[n]
  assert.deepEqual([shot.width,shot.height],[width,height])
  assert.ok(shot.drawCalls>10&&shot.drawCalls<=(shot===desktop?140:130)&&shot.triangles>1000&&shot.triangles<=380000)
  const {mean,sd}=imageStats(readFileSync(shots+file),width,height,file)
  console.log(file,width+'×'+height,'亮度',mean.toFixed(1),'标准差',sd.toFixed(1))
}
console.log('构建入口与',files.length,'张截图校验通过')
