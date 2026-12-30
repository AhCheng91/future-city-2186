export function joystick(base){
  const knob=base.querySelector('.knob'),axes={x:0,y:0}
  let pointer=null,x=0,y=0,enabled=true
  function draw(dx,dy){knob.style.transform='translate('+dx*45+'px,'+-dy*45+'px)'}
  function reset(){
    pointer=null;axes.x=axes.y=0
    base.classList.remove('dragging');base.style.translate=''
    draw(0,0)
  }
  window.addEventListener('pointerdown',e=>{
    if(!enabled||pointer!==null||e.button!==0||e.clientX>innerWidth*.58||e.clientY<innerHeight*.45||
       e.target.closest('button,aside,#backdrop,nav,.instruments,#radar,#race,#toast')||
       document.body.matches('.inspecting,.hud-hidden'))return
    pointer=e.pointerId;x=e.clientX;y=e.clientY
    const home=base.parentElement.getBoundingClientRect()
    const style=getComputedStyle(base)
    const cx=home.x+parseFloat(style.marginLeft)+base.offsetWidth/2
    const cy=home.bottom-parseFloat(style.marginBottom)-base.offsetHeight/2
    base.style.translate=(x-cx)+'px '+(y-cy)+'px'
    base.classList.add('dragging')
    base.setPointerCapture(pointer);e.preventDefault()
  })
  base.addEventListener('pointermove',e=>{
    if(pointer!==e.pointerId)return
    const dx=e.clientX-x,dy=y-e.clientY,m=Math.hypot(dx,dy)
    const k=Math.min(1,Math.max(0,(m-5)/40))/(m||1)
    axes.x=dx*k;axes.y=dy*k;draw(axes.x,axes.y)
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])
    base.addEventListener(name,e=>{if(e.pointerId===pointer)reset()})
  for(const name of ['blur','orientationchange'])window.addEventListener(name,reset)
  return {axes,reset,draw,enable(v){enabled=v;reset()}}
}
