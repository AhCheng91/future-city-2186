import { clamp } from '../pure/camera.js'
export function joystick(base) {
  const knob=base.querySelector('.knob')
  const axes={x:0,y:0}
  let pointer=null
  let lastX=0,lastY=0
  function draw(x,y){
    if(x===lastX&&y===lastY)return
    lastX=x;lastY=y
    knob.style.transform='translate('+x*35+'px,'+-y*35+'px)'
  }
  function move(e){
    if(pointer!==e.pointerId) return
    const rect=base.getBoundingClientRect()
    const x=e.clientX-rect.left-rect.width/2, y=rect.top+rect.height/2-e.clientY
    const d=Math.max(38,Math.hypot(x,y))
    axes.x=clamp(x/d,-1,1);axes.y=clamp(y/d,-1,1)
    draw(axes.x,axes.y)
  }
  function reset(){
    pointer=null
    axes.x=axes.y=0
    base.classList.remove('dragging')
    draw(0,0)
  }
  base.onpointerdown=e=>{
    if(pointer!==null)return
    pointer=e.pointerId
    base.classList.add('dragging')
    base.setPointerCapture(pointer)
    move(e)
  }
  base.onpointermove=move
  base.onlostpointercapture=e=>{if(e.pointerId===pointer)reset()}
  window.addEventListener('blur',reset)
  return {axes,reset,draw}
}
