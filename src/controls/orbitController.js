import { damp, wheel, pitch, zoom, pinch, cartesian } from '../pure/camera.js'
export function orbitController(el){
  const current={theta:0,phi:1.17,radius:12}
  const target={...current}
  const fingers=new Map()
  let enabled=false
  const span=()=>{
    const [p,q]=fingers.values()
    return Math.hypot(p.x-q.x,p.y-q.y)
  }
  el.onpointerdown=e=>{
    if(!enabled||fingers.size>=2)return
    el.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  }
  el.onlostpointercapture=e=>fingers.delete(e.pointerId)
  el.onpointermove=e=>{
    const p=fingers.get(e.pointerId)
    if(!p||!enabled)return
    const before=fingers.size===2 ? span():0
    if(!before) {
      target.theta-=(e.clientX-p.x)*.008
      target.phi=pitch(target.phi-(e.clientY-p.y)*.006)
    }
    p.x=e.clientX;p.y=e.clientY
    if(before)target.radius=pinch(target.radius,before,span())
  }
  el.onwheel=e=>{
    if(!enabled)return
    e.preventDefault()
    target.radius=wheel(target.radius,e.deltaY)
  }
  function set({theta=current.theta,phi=current.phi,radius=current.radius}){
    current.theta=theta;current.phi=pitch(phi);current.radius=zoom(radius)
    Object.assign(target,current)
  }
  function step(dt,out){
    current.theta=damp(current.theta,target.theta,10,dt)
    current.phi=damp(current.phi,target.phi,10,dt)
    current.radius=damp(current.radius,target.radius,10,dt)
    cartesian(current.theta,current.phi,current.radius,out)
  }
  return {set,step,enable(on){enabled=on;fingers.clear()}}
}
