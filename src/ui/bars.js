import {modeLabel} from '../pure/audioModel.js'
export function segment(id, fn) {
  const buttons=document.querySelectorAll('#'+id+' button')
  for(const button of buttons)button.onclick=()=>fn(button.dataset.id)
  return value=>{
    for(const button of buttons)button.setAttribute('aria-pressed',button.dataset.id===value)
  }
}
export function bars(api) {
  const mode=segment('modes',api.setMode),weather=segment('weather',api.setWeather)
  const sound=segment('soundModes',api.setSoundMode),icon=document.querySelector('#sound')
  return (m,w,id)=>{
    sound(id)
    icon.dataset.mode=id
    icon.setAttribute('aria-label','♪ '+modeLabel(id))
    icon.setAttribute('aria-pressed',id!=='mute')
    mode(m);weather(w)
    document.querySelector('#raceHud').hidden=m!=='drive'
    document.querySelector('#joystick').hidden=m!=='drive'
    document.querySelector('#telemetry').hidden=m!=='drive'
    document.querySelector('#orbitHint').hidden=m==='drive'
  }
}
