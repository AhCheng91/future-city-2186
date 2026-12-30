import {districts} from '../pure/circuit.js'
import {rings} from '../pure/rings.js'
import {bounds,radarProject,radarPoint,radarRingAngle} from '../pure/radar.js'
export function radar(){
  const canvas=document.querySelector('#radar'),ctx=canvas.getContext('2d'),size=96
  const paths=districts.map(d=>{
    const path=new Path2D()
    for(let j=0;j<=64;j++){
      const p=radarPoint(d.start+(d.end-d.start)*j/64,0,size)
      path.lineTo(p.x,p.y)
    }
    return path
  })
  const dots=rings.map(r=>radarPoint(r.s,r.lateral,size))
  let prev=-1
  return (car,game,t,force)=>{
    if(!force&&t-prev<.09)return
    prev=t
    const px=Math.round(size*Math.min(2,devicePixelRatio))
    if(canvas.width!==px)canvas.width=canvas.height=px
    ctx.setTransform(px/size,0,0,px/size,0,0)
    ctx.clearRect(0,0,size,size)
    ctx.save();ctx.translate(48,48);ctx.rotate(.67);ctx.translate(-48,-48)
    const circle=(p,r,color,fill=true)=>{
      ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2)
      if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.stroke()}
    }
    ctx.lineWidth=.6
    circle({x:48,y:48},43,'#b9f7ff42',false)
    circle({x:48,y:48},24,'#b9f7ff35',false)
    paths.forEach((path,i)=>{
      ctx.strokeStyle='#00091caa';ctx.lineWidth=5;ctx.stroke(path)
      ctx.strokeStyle=districts[i].color;ctx.lineWidth=2;ctx.stroke(path)
    })
    dots.forEach((p,i)=>circle(p,1.35,game.armed[i]?'#fff':'#506887'))
    const target=dots[game.ringIndex]
    ctx.lineWidth=1.4
    circle(target,5+3*(t%1),'#ffdc82aa',false);circle(target,3.3,'#ffca42')
    const p=radarProject(car.x,car.z,bounds,size)
    ctx.translate(p.x,p.y);ctx.rotate(radarRingAngle(car))
    ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,6);ctx.lineTo(0,4);ctx.lineTo(-5,6);ctx.closePath()
    ctx.lineWidth=2;ctx.strokeStyle='#042947';ctx.stroke();ctx.fillStyle='#edffff';ctx.fill()
    ctx.restore()
  }
}
