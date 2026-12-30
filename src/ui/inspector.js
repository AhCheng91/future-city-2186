import { tiers } from '../pure/quality.js'
import { segment } from './bars.js'

const rows={
  volumetric:['体积光','光柱穿过楼隙的丁达尔光'],
  pbr:['PBR 材质','金属 / 玻璃 / 混凝土的物理反光'],
  planarReflection:['平面反射','运河水面实时倒影'],
  atmosphere:['大气透视','远景逐层融进雾霭'],
  dof:['电影景深','近清远虚的电影感散景'],
}
export function inspector(api){
  const panel=document.querySelector('#drawer'), open=document.querySelector('#menu')
  const tiersUI=segment('tiers',api.setQuality)
  const sliders=panel.querySelectorAll('input[data-volume]')
  for(const slider of sliders){
    slider.oninput=()=>api.setVolume(slider.dataset.volume,slider.valueAsNumber/100)
  }
  const controls={}
  for(const [key,[name,description]] of Object.entries(rows)){
    const row=document.createElement('button')
    row.setAttribute('role','switch')
    row.dataset.id=key
    row.innerHTML='<span><strong>'+name+'</strong><span class="desc">'+description+'</span></span><i></i>'
    row.onclick=()=>api.setTechnique(key,row.getAttribute('aria-checked')!=='true')
    document.querySelector('#switches').append(row)
    controls[key]=row
  }
  document.querySelector('#allOn').onclick=()=>api.setAllTechniques(true)
  document.querySelector('#allOff').onclick=()=>api.setAllTechniques(false)
  open.onclick=()=>api.setDrawer(panel.inert)
  const close=()=>api.setDrawer(false)
  document.querySelector('#backdrop').onclick=panel.querySelector('.close').onclick=close
  window.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
  return (shown,quality,flags,percent)=>{
    for(const slider of sliders){
      const n=percent[slider.dataset.volume],text=n+'%'
      if(slider.valueAsNumber!==n)slider.value=n
      slider.style.setProperty('--fill',text)
      slider.setAttribute('aria-valuetext',text)
      slider.nextElementSibling.value=text
    }
    document.body.classList.toggle('inspecting',shown)
    panel.inert=!shown
    open.setAttribute('aria-expanded',shown)
    for(const [key,row] of Object.entries(controls)){
      row.disabled=key==='planarReflection'&&quality==='low'
      row.setAttribute('aria-checked',flags[key])
      row.querySelector('.desc').textContent=row.disabled?'流畅档已关闭':rows[key][1]
    }
    tiersUI(quality)
    document.querySelector('#tierHint').textContent=tiers[quality].hint+(quality==='low'?' · 流畅档已关闭平面反射':'')
  }
}
