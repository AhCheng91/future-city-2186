import {readFileSync,readdirSync} from 'node:fs'
import {imageStats} from './pixels.mjs'
import {strict as assert} from 'node:assert'

assert.doesNotMatch(readFileSync('dist/index.html','utf8'),/https?:\/\//i)
const shots='screenshots/'
const report=JSON.parse(readFileSync(shots+'report.json','utf8'))
const files=report.screenshots.map(s=>s.file)
const html=readFileSync('index.html','utf8')
for(const id of ['hudPill','raceHud','menu','drawer','soundModes','musicVolume','sfxVolume','telemetry','biomeToast','comboPing'])assert.ok(html.includes('id="'+id+'"'))
assert.doesNotMatch(html,/id="(race|stats|open|speedometer)"/)
const required=['01-mobile-drive-neon-24rings-v322','02-mobile-cruise-norings-v322','03-mobile-cruise-solaris-v322',
  '04-mobile-turbo-afterburner-v322','05-mobile-ring-shockwave-v322','06-desktop-corridor-v322']
assert.deepEqual(files,required.map(s=>s+'.png'))
for(const key of ['consoleErrors','pageExceptions','logErrors','failedRequests','externalRequests'])assert.equal(report[key],0)
if(report.controlsRun){
  assert.equal(report.controlsRun.issues.length,0)
  assert.equal(report.controlsRun.failure,undefined)
}
assert.equal(report.issues.length,0)
assert.equal(report.failure,undefined)
assert.ok(report.controls?.passed>=107)
assert.equal(report.controls.passed,Object.keys(report.controls.checks).length)
assert.ok(report.ringCount===24)
for(const id of ['hudMinimal','hudDrawer','menuToggle','eyeHidden','soundModes','audioMusic','musicBiomeMorph','biomeToast','biomeTransition','radarBiomes',
  'volumeDefaults','volumeSliders','volumeAccessibility','volumePersistence','volumeNodesAfterReload','volumeModeall','volumeModesfx',
  'volumeModemute','volumeIsolation','sweep72','sweep96','sweep120','sweepSeam','magnet','burstWake','lap','persistence',
  'corridor24','cruiseNoRings','cruiseRestore','overlap','comboRefresh','cinematic','cinematicCycle','cinematicDrag','cinematicClear','cinematicReplay','cinematicLap','afterburner','fovPunch','speedLines','shockwave','comboPing']){
  assert.ok(report.controls.checks[id],id)
}
const {corridor24,lap,cinematicLap}=report.controls.checks
assert.ok(cinematicLap.lapCount===1&&cinematicLap.score===0&&cinematicLap.hits===0&&
  cinematicLap.minimum>=1.5&&cinematicLap.cycles>=10&&cinematicLap.collisions===0)
assert.equal(corridor24.rings,24)
assert.deepEqual(corridor24.zones,[6,6,6,6])
assert.ok(corridor24.tiers.length===4&&corridor24.tiers.every(n=>n>=4))
assert.equal(lap.highScore,30000)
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
const [neon,cruiseNeon,cruiseSolaris,turbo,shock,desktop]=report.screenshots
for(const shot of report.screenshots){
  assert.equal(shot.quality,'balanced')
  assert.ok(Object.values(shot.effective).every(Boolean))
  assert.equal(shot.drawerOpen,false)
  assert.ok(!shot.hudHidden)
  const driving=shot!==cruiseNeon&&shot!==cruiseSolaris
  assert.equal(shot.mode,driving?'drive':'orbit')
  assert.equal(shot.ringsVisible,driving)
  assert.equal(shot.radarRingsVisible,driving)
  assert.equal(shot.ringHudVisible,driving)
  assert.deepEqual(shot.rings,{visible:driving,radar:driving,hud:driving})
  assert.equal(shot.weather,'morning')
}
assert.equal(neon.biome,'neon')
assert.ok(neon.s>=150&&neon.s<=1000)
assert.equal(neon.ringsPassed,0)
assert.equal(cruiseNeon.biome,'neon')
assert.equal(cruiseSolaris.biome,'solaris')
assert.ok(cruiseSolaris.s>=report.circuitLength/2+200&&cruiseSolaris.s<=report.circuitLength/2+950)
assert.ok(cruiseSolaris.drawCalls<=105&&cruiseSolaris.triangles<=380000)
for(const shot of [cruiseNeon,cruiseSolaris]){
  const {fx,cinematic}=shot
  assert.ok(shot.ringsPassed===0&&shot.score===0&&shot.combo===0&&shot.turboCharge===0&&shot.boost===0)
  assert.ok(fx.shockActive===false&&fx.shockAge===-1&&fx.shockCount===0&&fx.streaks===0&&
    fx.rimFlash===0&&fx.exposurePulse===0&&fx.pingVisible===false&&shot.burstParticles===0)
  assert.ok(cinematic?.clearance>=1.5&&cinematic.elapsed>=.8&&cinematic.blend===1)
  assert.ok(Number.isInteger(cinematic.index)&&cinematic.index>=0&&cinematic.index<5)
  assert.equal(['skim','side','hero','aerial','orbit'][cinematic.index],cinematic.preset)
}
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
assert.ok(shock.fx.shockCount===1&&shock.boost>0&&shock.fx.shockActive&&shock.fx.shockAge>=.08&&shock.fx.shockAge<=.16)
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
