import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const remote=/https?:\/\//i
test('入口不含外链',()=>assert.doesNotMatch(read('index.html'),remote))
test('生产 HTML 无外链',()=>assert.doesNotMatch(read(existsSync('dist/index.html')?'dist/index.html':'index.html'),remote))
test('Vite 相对路径',()=>assert.match(read('vite.config.js'),/base:\s*'\.\/'/))
test('依赖与命令',()=>{
  const pkg=JSON.parse(read('package.json'))
  assert.equal(pkg.type,'module')
  for(const name of ['dev','preview','build','capture','test'])assert.ok(pkg.scripts[name])
  assert.deepEqual(Object.keys(pkg.dependencies).sort(),['three','vite'])
})
test('纯逻辑无渲染或浏览器依赖',()=>{
  for(const f of readdirSync('src/pure'))assert.doesNotMatch(read('src/pure/'+f),/\b(three|document|window|WebGLRenderer)\b/)
})
const sources={
  'world/volumetric':['AdditiveBlending','ShaderMaterial','noise'],
  'world/textures':['MeshStandardMaterial','CanvasTexture','normalMap','roughnessMap','metalnessMap','emissiveMap','SRGBColorSpace'],
  'world/sky':['PMREMGenerator','fromScene','aurora','stars','biome','scene.environment'],
  'world/water':['fragmentShader','reflection','ripples','camDist','farFade'],
  'fx/planarReflection':['WebGLRenderTarget','mirror','renderer.render'],
  'fx/atmosphere':['FogExp2','level','haze'],
  'world/hoverCar':['Mach','diamondEnergy','AdditiveBlending','afterburners','rimLight'],
  'world/ringFx':['SHOCK_WAVES','new T.InstancedMesh','streaks','mulberry32','spawnShock'],
  'world/rings':['new T.InstancedMesh','ringEffects','uMirror'],
  'app':['afterburnerState','speedLineIntensity','fovTarget','exposurePulse'],
  'fx/dof':['speedFx','rays','DepthTexture','HalfFloatType','circle','tonemapping_fragment','colorspace_fragment']
}
for(const [file,terms] of Object.entries(sources))test(file+' 技术关键实现',()=>{
  const content=read('src/'+file+'.js')
  for(const term of terms)assert.ok(content.includes(term),term)
})
test('开关和画质 UI 文案',()=>{
  const content=read('index.html')+read('src/ui/inspector.js')
  for(const word of ['体积光','PBR 材质','平面反射','大气透视','电影景深','流畅','均衡','极致','流畅档已关闭','全开','仅音效','静音'])assert.ok(content.includes(word))
})
test('源码无远程资源和外部图片加载',()=>{
  for(const f of readdirSync('src',{recursive:true})){
    if(!/\.(css|js)$/.test(f))continue
    const s=read('src/'+f)
    assert.doesNotMatch(s,remote)
    assert.doesNotMatch(s,/TextureLoader|ImageLoader|XMLHttpRequest|AudioLoader|fetch\(/)
  }
})
test('版本号与测试脚本',()=>{
  const pkg=JSON.parse(read('package.json'))
  const lock=JSON.parse(read('package-lock.json'))
  assert.equal(lock.version,pkg.version);assert.equal(lock.packages[''].version,pkg.version)
  assert.equal(pkg.version,'3.2.2');assert.equal(pkg.scripts.test,'node --test tests/*.test.mjs')
})
test('三种天气、飞行与壁纸按钮',()=>{
  const s=read('index.html')
  for(const t of ['晴晨','雾霭黄昏','霓虹雨夜','▲ 上升','▼ 下降','⚡ 冲刺','↻ 重开','巡航','拖动调整视角 · 双指缩放 · 轻点切机位','👁','♪'])assert.ok(s.includes(t))
  assert.ok(s.includes('<b id="passed">0/24</b>'))
  assert.match(s,/id="fps">--/);assert.doesNotMatch(s,/<audio/i)
})
test('音频与持久存储',()=>{
  const s=read('src/audio/soundscape.js')
  for(const t of ['AudioContext','DynamicsCompressorNode','createDelay','createOscillator','localStorage'])assert.ok(s.includes(t))
})
test('源码、脚本与测试串安全审计',()=>{
  const banned=new RegExp(['s'+'k'+'-', 'TO'+'DO'].join('|'))
  for(const dir of ['src','scripts','tests'])for(const f of readdirSync(dir,{recursive:true})){
    if(/\.(m?js|css)$/.test(f))assert.doesNotMatch(read(dir+'/'+f),banned)
  }
  assert.doesNotMatch(read('index.html'),banned)
})
test('无外部媒体',()=>{
  const re=/<audio|\.(mp3|wav|ogg|webp|jpe?g|png)\b/i
  assert.doesNotMatch(read('index.html'),re)
  for(const f of readdirSync('src',{recursive:true}))if(/\.(js|css)$/.test(f))assert.doesNotMatch(read('src/'+f),re)
})

test('双音量滑块有百分比读数与名称',()=>{
  const html=read('index.html')
  for(const [kind,label] of [['music','音乐音量'],['sfx','音效音量']]){
    const id=kind+'Volume'
    const input=html.match(new RegExp('<input id="'+id+'"[^>]*>'))?.[0]
    assert.ok(input?.includes(label))
    for(const key of ['type="range"','min="0"','max="100"','step="1"','aria-valuetext','aria-label'])assert.ok(input.includes(key))
    assert.ok(html.includes('<output for="'+id+'">'))
  }
})
test('发布目录不超过 760 KiB（778240 字节）',()=>{
  const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  const bytes=files.reduce((n,f)=>n+readFileSync(f.parentPath+'/'+f.name).length,0)
  assert.ok(bytes>0&&bytes<=778240,String(bytes))
})
test('连击提示初始隐藏，双激波与流光各使用一批实例',()=>{
  assert.ok(read('index.html').includes('id="comboPing" hidden aria-hidden="true"'))
  assert.match(read('src/styles.css'),/#comboPing\{pointer-events:none/)
  assert.equal(read('src/world/ringFx.js').match(/new T\.InstancedMesh/g).length,2)
  assert.equal(read('src/world/rings.js').match(/new T\.InstancedMesh/g).length,1)
})
test('v3.2.2 六张截图、特效时序、预算与完整浏览器验收',async()=>{
  await import('../scripts/verify.mjs')
  const {controls,screenshots}=JSON.parse(read('screenshots/report.json'))
  assert.ok(controls.passed>=107&&controls.passed===Object.keys(controls.checks).length)
  assert.deepEqual(screenshots.map(s=>s.file),[
    '01-mobile-drive-neon-24rings-v322.png','02-mobile-cruise-norings-v322.png','03-mobile-cruise-solaris-v322.png',
    '04-mobile-turbo-afterburner-v322.png','05-mobile-ring-shockwave-v322.png','06-desktop-corridor-v322.png'
  ])
  assert.ok(screenshots.every(s=>!s.drawerOpen&&s.triangles<=380000))
  assert.equal(screenshots[0].biome,'neon')
  assert.equal(screenshots[3].fx.afterburnerLength,3)
  assert.equal(screenshots[4].fx.pingVisible,true)
  assert.equal(screenshots[2].biome,'solaris')
  for(const shot of screenshots.slice(1,3)){
    assert.equal(shot.mode,'orbit')
    assert.deepEqual(shot.rings,{visible:false,radar:false,hud:false})
  }
  const desktop=screenshots[5]
  assert.deepEqual([desktop.width,desktop.height],[1280,720])
})
