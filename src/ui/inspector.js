import { tiers } from '../pure/quality.js'
import { segment } from './bars.js'

const rows={
  volumetric:['体积光','Volumetric Lighting','光柱穿过楼隙的丁达尔光'],
  pbr:['PBR 材质','Physically Based Rendering','金属 / 玻璃 / 混凝土的物理反光'],
  planarReflection:['平面反射','Planar Reflections','运河水面实时倒影'],
  atmosphere:['大气透视','Atmospheric Perspective','远景逐层融进雾霭'],
  dof:['电影景深','Cinematic DoF','近清远虚的电影感散景'],
}
export function inspector(api){
  const panel=document.querySelector('#panel'), open=document.querySelector('#open')
  const tiersUI=segment('tiers',api.setQuality)
  const controls={}
  for(const [key,[name,en,description]] of Object.entries(rows)){
    const row=document.createElement('button')
    row.setAttribute('role','switch')
    row.dataset.id=key
    row.innerHTML='<span><strong>'+name+'</strong><small>'+en+'</small><span class="desc">'+description+'</span></span><i></i>'
    row.onclick=()=>api.setTechnique(key,row.getAttribute('aria-checked')!=='true')
    document.querySelector('#switches').append(row)
    controls[key]=row
  }
  document.querySelector('#allOn').onclick=()=>api.setAllTechniques(true)
  document.querySelector('#allOff').onclick=()=>api.setAllTechniques(false)
  open.onclick=()=>api.setDrawer(true)
  const close=()=>api.setDrawer(false)
  document.querySelector('#backdrop').onclick=panel.querySelector('.close').onclick=close
  window.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
  return (shown,quality,flags)=>{
    document.body.classList.toggle('inspecting',shown)
    panel.inert=!shown
    open.setAttribute('aria-expanded',shown)
    for(const [key,row] of Object.entries(controls)){
      row.disabled=key==='planarReflection'&&quality==='low'
      row.setAttribute('aria-checked',flags[key])
      row.querySelector('.desc').textContent=row.disabled?'流畅档已关闭':rows[key][2]
    }
    tiersUI(quality)
    document.querySelector('#tierHint').textContent=tiers[quality].hint
  }
}
