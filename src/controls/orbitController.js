import {clamp,damp,wheel,pinch,zoom} from '../pure/camera.js'
import {holdDirector} from '../pure/cinematic.js'

export function orbitController(el,director,nextShot){
  const fingers=new Map(),offset={theta:0,phi:0,scale:1}
  let enabled=false,dragging=false,tap=null
  function reset(){
    fingers.clear()
    dragging=false;tap=null
    offset.theta=offset.phi=0;offset.scale=1
  }
  const span=()=>{
    const [p,q]=fingers.values()
    return Math.hypot(p.x-q.x,p.y-q.y)
  }
  const moved=e=>Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>=6
  el.onpointerdown=e=>{
    if(!enabled||fingers.size>=2||e.button!==0)return
    el.setPointerCapture(e.pointerId)
    const p={x:e.clientX,y:e.clientY}
    fingers.set(e.pointerId,p)
    tap=fingers.size===1?{...p,time:e.timeStamp}:null
  }
  el.onpointermove=e=>{
    const p=fingers.get(e.pointerId)
    if(!enabled||!p||tap&&!moved(e))return
    tap=null;dragging=true
    holdDirector(director)
    const before=fingers.size===2?span():0
    if(!before){
      offset.theta-=(e.clientX-p.x)*.008
      offset.phi=clamp(offset.phi-(e.clientY-p.y)*.006,-1.6,1.6)
    }
    p.x=e.clientX;p.y=e.clientY
    if(before)offset.scale=pinch(12*offset.scale,before,span())/12
  }
  function end(e){
    if(!fingers.delete(e.pointerId))return
    const cut=e.type==='pointerup'&&tap&&!moved(e)&&e.timeStamp-tap.time<300
    tap=null
    if(!fingers.size){
      if(dragging)holdDirector(director)
      dragging=false
      if(cut)nextShot()
    }
  }
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=end
  el.onwheel=e=>{
    if(!enabled)return
    e.preventDefault()
    offset.scale=wheel(12*offset.scale,e.deltaY)/12
    holdDirector(director)
  }
  function set({theta,phi,radius}){
    if(Number.isFinite(theta))offset.theta=theta
    if(Number.isFinite(phi))offset.phi=clamp(phi,-1.6,1.6)
    if(Number.isFinite(radius))offset.scale=zoom(radius)/12
    holdDirector(director)
  }
  function step(dt){
    if(dragging)holdDirector(director)
    if(director.hold>0)return
    // Return by the shorter angle even after several full manual turns.
    const angle=Math.atan2(Math.sin(offset.theta),Math.cos(offset.theta))
    offset.theta=damp(angle,0,3.6,dt)
    offset.phi=damp(offset.phi,0,3.6,dt)
    offset.scale=damp(offset.scale,1,3.6,dt)
  }
  return {offset,reset,set,step,enable(on){enabled=on;reset()}}
}
