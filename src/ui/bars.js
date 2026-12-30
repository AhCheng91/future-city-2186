export function segment(id, fn) {
  const buttons=document.querySelectorAll('#'+id+' button')
  for(const button of buttons)button.onclick=()=>fn(button.dataset.id)
  return value=>{
    for(const button of buttons)button.setAttribute('aria-pressed',button.dataset.id===value)
  }
}
export function bars(api) {
  const mode=segment('modes',api.setMode),weather=segment('weather',api.setWeather)
  return (m,w)=>{
    mode(m);weather(w)
    document.querySelector('#joystick').hidden=m!=='drive'
    document.querySelector('#speedometer').hidden=m!=='drive'
    document.querySelector('#orbitHint').hidden=m==='drive'
  }
}
