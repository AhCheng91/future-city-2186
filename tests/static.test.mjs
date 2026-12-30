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
  'world/water':['fragmentShader','reflection','ripples'],
  'fx/planarReflection':['WebGLRenderTarget','mirror','renderer.render'],
  'fx/atmosphere':['FogExp2','level','haze'],
  'fx/dof':['DepthTexture','HalfFloatType','circle','tonemapping_fragment','colorspace_fragment']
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
  assert.equal(pkg.version,'3.1.0');assert.equal(pkg.scripts.test,'node --test tests/*.test.mjs')
})
test('三种天气、飞行与壁纸按钮',()=>{
  const s=read('index.html')
  for(const t of ['晴晨','雾霭黄昏','霓虹雨夜','▲ 上升','▼ 下降','⚡ 冲刺','↻ 重开','👁','♪'])assert.ok(s.includes(t))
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
test('发布目录不超过 800 KiB（819200 字节）',()=>{
  const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  const bytes=files.reduce((n,f)=>n+readFileSync(f.parentPath+'/'+f.name).length,0)
  assert.ok(bytes>0&&bytes<=819200,String(bytes))
})
test('v3.1 六张截图、抽屉状态、预算与完整浏览器验收',async()=>{
  // Share the PNG decoder and budget checks with the standalone verifier.
  await import('../scripts/verify.mjs')
  const {controls,screenshots}=JSON.parse(read('screenshots/report.json'))
  assert.ok(controls.passed>=80&&controls.passed===Object.keys(controls.checks).length)
  assert.deepEqual(screenshots.map(s=>s.file),[
    '01-mobile-neon-v31.png','02-mobile-abyss-v31.png','03-mobile-solaris-v31.png',
    '04-mobile-orbital-v31.png','05-mobile-drawer-volumes-v31.png','06-desktop-solaris-v31.png'
  ])
  assert.deepEqual(screenshots.map(s=>s.drawerOpen),[false,false,false,false,true,false])
  assert.deepEqual(screenshots.slice(0,4).map(s=>s.biome),['neon','abyss','solaris','orbital'])
  const desktop=screenshots[5]
  assert.deepEqual([desktop.width,desktop.height,desktop.biome],[1280,720,'solaris'])
})
