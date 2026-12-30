import {formatFps,formatTime,toastVisible,biomeToastText,biomeToastVisible} from '../pure/hudModel.js'
import {rings} from '../pure/rings.js'
import {nextMode} from '../pure/audioModel.js'
import {canTurbo} from '../pure/turbo.js'
import {radar} from './radar.js'
const el=id=>document.getElementById(id)
const print=(id,v)=>{const node=el(id);if(node.textContent!==String(v))node.textContent=v}
const score=n=>n.toLocaleString('zh-CN')
export function hud(){
  const drawRadar=radar(),turbo=el('turbo'),toast=el('toast')
  const ping=el('comboPing')
  const number=ping.querySelector('b'),label=ping.querySelector('small')
  const stats={fps:null,drawCalls:0,triangles:0}
  let elapsed=0,frames=0,start=null,alt=-1,entry=null
  function render(dt,info,force){
    stats.drawCalls=info.calls;stats.triangles=info.triangles
    if(dt>0){elapsed+=dt;frames++}
    if(elapsed>=.5||force){
      if(elapsed>=.5){stats.fps=frames/elapsed;frames=elapsed=0}
      const fps=formatFps(stats.fps)
      print('fps',fps)
      print('telemetryDetail',fps+' FPS · '+info.calls+' calls · '+Math.round(info.triangles/1000)+'k tris')
    }
  }
  function update(car,g,time,force,flash,showRings=true){
    if(!showRings)start=null
    ping.hidden=!flash.visible
    if(flash.visible){
      if(number.textContent!==flash.text){
        number.textContent=flash.text;label.textContent=flash.sub
        ping.classList.toggle('gold',flash.text!=='×1'&&flash.text!=='×2')
      }
      ping.style.opacity=flash.alpha
      ping.style.transform='translateY('+-flash.rise+'px)'
    }
    print('speed',Math.round(car.speed*3.6))
    if(force||Math.abs(car.alt-alt)>.55)alt=Math.round(car.alt)
    print('altitude',alt);el('height').classList.toggle('low',car.alt<4.5)
    print('passed',g.ringsPassed+'/'+rings.length);print('combo','×'+g.combo)
    print('score',score(g.score)+' 分');print('timer',formatTime(g.lapTime).slice(0,-2))
    const notice=el('biomeToast')
    notice.hidden=!biomeToastVisible(entry,time)
    if(!notice.hidden)notice.style.opacity=Math.min(1,(time-entry+.02)/.25,(entry+2.6-time)/.36)
    turbo.classList.toggle('ready',canTurbo(g.turboCharge))
    turbo.classList.toggle('running',g.turbo>0)
    turbo.style.setProperty('--charge',g.turboCharge)
    turbo.setAttribute('aria-label','⚡ 冲刺 '+g.turboCharge+'%')
    toast.hidden=!toastVisible(start,time)
    if(!toast.hidden)toast.style.opacity=Math.min(1,(start+2.6-time)/.29)
    drawRadar(car,g,time,force,showRings)
  }
  function complete(e,rec,t){
    start=t
    toast.querySelector('strong').textContent='完成第 '+e.lap+' 圈 · '+formatTime(e.lapTime)
    toast.querySelector('small').textContent=(rec.bestLapMs===Math.round(e.lapTime*1000)?'新纪录! ':'')+
      '最佳 '+formatTime(rec.bestLapMs/1000)+' · 最高分 '+score(rec.highScore)
  }
  function bind(api){
    el('restart').onclick=toast.querySelector('button').onclick=api.restart
    el('eye').onclick=()=>api.setHudHidden(true)
    el('sound').onclick=()=>api.setSoundMode(nextMode(api.state().soundMode))
    turbo.onclick=()=>{
      if(!api.triggerTurbo()){
        turbo.classList.remove('empty');void turbo.offsetWidth;turbo.classList.add('empty')
      }
    }
  }
  return {stats,render,update,complete,bind,
    enter(name,t){entry=t;print('biomeToast',biomeToastText(name))},
    notice(t){return entry===null?null:{text:el('biomeToast').textContent,visible:biomeToastVisible(entry,t)}},
    dismiss(){entry=null;el('biomeToast').hidden=true},
    clear(){this.dismiss();start=null;alt=-1;toast.hidden=true}}
}
