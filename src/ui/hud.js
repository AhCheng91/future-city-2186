export function hud(){
  const fps=document.querySelector('#fps'), calls=document.querySelector('#calls')
  const tris=document.querySelector('#tris'), speed=document.querySelector('#speed')
  const scale=document.querySelector('.scale')
  let avg=0, last=0, previous=-1
  const stats={fps:0,drawCalls:0,triangles:0}
  function update(dt,now,info,velocity,force) {
    if(dt>0)avg=avg ? avg*.88+dt*.12 : dt
    stats.drawCalls=info.calls; stats.triangles=info.triangles
    if(force||now-last>500) {
      stats.fps=avg ? +(1/avg).toFixed(avg>.5?1:0) : 0
      fps.textContent=stats.fps
      calls.textContent=info.calls
      tris.textContent=info.triangles>1e6 ? (info.triangles/1e6).toFixed(1)+'M' : (info.triangles/1000).toFixed(1)+'k'
      last=now
    }
    const km=Math.round(velocity*3.6)
    if(previous!==km){
      speed.textContent=String(km).padStart(3,'0')
      scale.style.setProperty('--power',Math.max(4,km/2.52)+'%')
      previous=km
    }
  }
  return {stats,update}
}
