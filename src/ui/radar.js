import {biomes} from '../pure/biomes.js'
import {rings} from '../pure/rings.js'
import {bounds,radarProject,radarPoint,radarRingAngle} from '../pure/radar.js'
export function radar(){
  const canvas=document.querySelector('#radar'),ctx=canvas.getContext('2d'),size=68
  const paths=biomes.map(d=>{
    const path=new Path2D()
    for(let j=0;j<=64;j++){
      const p=radarPoint(d.start+(d.end-d.start)*j/64,0,size)
      path.lineTo(p.x,p.y)
    }
    return path
  })
  const dots=rings.map(r=>radarPoint(r.s,r.lateral,size))
  let prev=-1
  return (car,game,t,force,showRings=true)=>{
    if(!force&&t-prev<.09)return
    prev=t
    const px=Math.round(size*Math.min(2,devicePixelRatio))
    if(canvas.width!==px)canvas.width=canvas.height=px
    ctx.setTransform(px/size,0,0,px/size,0,0)
    ctx.clearRect(0,0,size,size)
    ctx.save();ctx.translate(34,34);ctx.rotate(.67);ctx.translate(-34,-34)
    const circle=(p,r,color,fill=true)=>{
      ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2)
      if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.stroke()}
    }
    ctx.lineWidth=.6
    circle({x:34,y:34},30,'#b9f7ff42',false)
    circle({x:34,y:34},17,'#b9f7ff35',false)
    paths.forEach((path,i)=>{
      ctx.strokeStyle='#00091caa';ctx.lineWidth=5;ctx.stroke(path)
      ctx.strokeStyle=biomes[i].color;ctx.lineWidth=2;ctx.stroke(path)
    })
    if(showRings){
      dots.forEach((p,i)=>{
        const ahead=(i-game.ringIndex+dots.length)%dots.length
        if(!ahead)return
        if(ahead<=6&&game.armed[i])circle(p,.77,ahead<4?'#fff':'#abffff')
        else circle(p,.57,game.armed[i]?'#e0f9ff61':'#354d7052')
      })
      const target=dots[game.ringIndex]
      ctx.lineWidth=1.4
      circle(target,3.7+2*(t%1),'#ffdc82aa',false);circle(target,2.4,'#ffca42')
    }
    const p=radarProject(car.x,car.z,bounds,size)
    ctx.translate(p.x,p.y);ctx.rotate(radarRingAngle(car))
    ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(3.6,4);ctx.lineTo(0,2.6);ctx.lineTo(-3.6,4);ctx.closePath()
    ctx.lineWidth=2;ctx.strokeStyle='#042947';ctx.stroke();ctx.fillStyle='#edffff';ctx.fill()
    ctx.restore()
  }
}
