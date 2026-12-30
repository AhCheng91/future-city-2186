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
  'world/sky':['PMREMGenerator','fromScene','scene.environment'],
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
  for(const word of ['体积光','PBR 材质','平面反射','大气透视','电影景深','流畅','均衡','极致','流畅档已关闭'])assert.ok(content.includes(word))
})
test('源码无远程资源和外部图片加载',()=>{
  for(const f of readdirSync('src',{recursive:true})){
    if(!/\.(css|js)$/.test(f))continue
    const s=read('src/'+f)
    assert.doesNotMatch(s,remote)
    assert.doesNotMatch(s,/TextureLoader|ImageLoader|fetch\(/)
  }
})
