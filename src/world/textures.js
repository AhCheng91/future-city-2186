import * as T from 'three'
import { mulberry32 } from '../pure/prng.js'
import { heightFog } from '../fx/atmosphere.js'
import { blendPMREM } from './sky.js'

export function canvas(w,h) {
  const el = document.createElement('canvas')
  el.width=w; el.height=h
  return el.getContext('2d')
}
export function texture(ctx, color = true) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  if(color) map.colorSpace=T.SRGBColorSpace
  return map
}
function maps(type) {
  const s=type==='glass' ? 512 : 256, random=mulberry32(118)
  const [albedo,rough,metal,normal,emissive]=Array.from({length:5},()=>canvas(s,s))
  const tile=(ctx,color,x=0,y=0,w=s,h=s)=>{
    ctx.fillStyle=color; ctx.fillRect(x,y,w,h)
  }
  const gray=n=>'rgb('+n+','+n+','+n+')'
  tile(normal,'#8080ff')
  tile(emissive,'black')
  if(type==='glass') {
    tile(albedo,'#192938'); tile(rough,'#989898'); tile(metal,'#bcbcbc')
    for(let y=0;y<s;y+=64) {
      const windowColor = random()<.46 ? '#d0a779' : '#afcbdc'
      for(let x=0;x<s;x+=32) {
        const k= Math.floor(random()*40), a=x+2, b=y+4
        tile(albedo,'rgb('+(51+k)+','+(76+k)+','+(94+k)+')',a,b,29,48)
        tile(albedo,'#acc4cc',x,y,32,2)
        tile(albedo,'#638098',x,y,1,64)
        tile(albedo,'#111e2a',a,b+35,29,2)
        tile(rough,gray(34+random()*58),a,b,29,48)
        tile(metal,gray(157+random()*55),a,b,29,48)
        tile(normal,'#c480e0',x,y,2,64); tile(normal,'#8080ff',a,b,28,48)
        tile(normal,'#477ce0',x+30,y,2,64)
        tile(normal,'#80ccee',x,y+2,32,2)
        tile(normal,'#803ada',x,y+51,32,2)
        if(random()<.52) {
          emissive.globalAlpha=.23+random()*.75
          tile(emissive,random()<.77 ? windowColor : '#deceab',a+1,b,26,18+random()*15)
          tile(emissive,'#fff3dc',a+4,b+1,20,3)
          tile(emissive,'#000000',a+16,b+7,4,24)
        }
      }
    }
  } else {
    const steel=type==='steel', wet=type==='bank'
    tile(metal,gray(steel?230:wet?105:12))
    for(let y=0;y<s;y++){
      const grain=random()*32
      for(let x=0;x<s;x+=steel ? 8 : 1){
        const n=random(), v=steel?158+grain+n*16:wet?70+n*36:170+n*49
        const pool=Math.sin(x*.051+y*.023)+Math.sin(y*.049)+Math.cos(x*.025-y*.042)+n*.3
        const r=steel?65+n*50:wet?(pool>.62?28:110+n*35):206+n*35
        const a=steel ? 8 : 1
        tile(albedo,gray(v),x,y,a,1);tile(rough,gray(r),x,y,a,1)
        const blue=116+22*n+(wet?Math.sin(y*.35+pool)*12:0)
        tile(normal,'rgb(128,'+blue+',254)',x,y,a,1)
      }
    }
    if(!steel&&type!=='sand') for(let i=0;i<s;i+=64) {
      tile(albedo,'#47505b',0,i,s,2);tile(albedo,'#47505b',i,0,2,s)
      tile(normal,'#80d3e2',0,i,s,2);tile(normal,'#c180da',i,0,2,s)
    }
  }
  return { map:texture(albedo), roughnessMap:texture(rough,false), metalnessMap:texture(metal,false),
    normalMap:texture(normal,false), ...(type==='glass' ? { emissive:0xffffff, emissiveMap:texture(emissive) } : {}) }
}

export function materials(sky) {
  const textures = Object.fromEntries(['glass','steel','stone','bank','sand'].map(k=>[k,maps(k)]))
  const swaps=[], replacements=new Map(), windows=[]
  function surface(type, tint, scale=0, settings={}) {
    const Surface=settings.clearcoat ? T.MeshPhysicalMaterial : T.MeshStandardMaterial
    const m=new Surface({ ...textures[type], color:tint, roughness:1, metalness:1, ...settings })
    if(type==='glass') windows.push(m)
    m.customProgramCacheKey=()=> 'city'+scale
    m.onBeforeCompile=shader=>{
      heightFog(shader)
      blendPMREM(shader,sky)
      if(!scale) return
      // Compute metric UVs from the transformed box basis per instance.
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        mat3 basis=mat3(modelMatrix);
        #ifdef USE_INSTANCING
          basis=basis*mat3(instanceMatrix);
        #endif
        vec3 size=vec3(length(basis[0]), length(basis[1]), length(basis[2]));
        vec2 tileUv=uv*vec2(abs(normal.x)>.5?size.z:size.x,abs(normal.y)>.5?size.z:size.y)/${scale.toFixed(2)};
        ${T.ShaderChunk.uv_vertex.replace(/\b(MAP|NORMALMAP|ROUGHNESSMAP|METALNESSMAP|EMISSIVEMAP)_UV\b/g,'tileUv')}`)
    }
    const flat=new T.MeshLambertMaterial({color:new T.Color(tint).lerp(new T.Color('#84929c'),.55).multiplyScalar(.66),side:m.side})
    flat.onBeforeCompile=heightFog
    replacements.set(m,flat)
    return m
  }
  function light(color, gain=1) {
    return new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(gain)})
  }
  const lib={
    glass:surface('glass',0xffffff,23), stone:surface('stone',0xbcc6cb,14),
    steel:surface('steel',0x597284,11), bank:surface('bank',0xb4c3d4,8),
    alloy:surface('steel',0xdbe3ea,6), dark:surface('steel',0x314458,7),
    champagne:surface('steel',0xcbab84,6),
    light,surface,
    rimLight(material,rim){
      for(const m of [material,replacements.get(material)]){
        const compile=m.onBeforeCompile
        m.customProgramCacheKey=()=> 'carRim'
        m.onBeforeCompile=shader=>{
          compile(shader)
          shader.uniforms.rimLight=rim
          shader.fragmentShader='uniform vec3 rimLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
            outgoingLight+=rimLight*(.09+1.75*grazing*grazing);
            #include <opaque_fragment>`)
        }
      }
    },
    capture(scene){
      scene.traverse(obj=>{
        if(replacements.has(obj.material)) swaps.push([obj,obj.material,replacements.get(obj.material)])
      })
    },
    update(w,active){
      for(let i=0;i<swaps.length;i++) swaps[i][0].material=swaps[i][active?1:2]
      for(let i=0;i<windows.length;i++) windows[i].emissiveIntensity=w.windows
      lib.bank.roughness=1-w.rain*.67
    },
  }
  return lib
}
