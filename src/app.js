import * as T from 'three'
import { cityLayout } from './pure/cityLayout.js'
import { createFlags } from './pure/flags.js'
import { weather, defaultWeather } from './pure/weather.js'
import { tiers, tierId, resolvePixelRatio } from './pure/quality.js'
import { clamp, damp, chaseFov } from './pure/camera.js'
import { createSky } from './world/sky.js'
import { materials } from './world/textures.js'
import { buildCity } from './world/city.js'
import { monorail } from './world/monorail.js'
import { hoverCar } from './world/hoverCar.js'
import { airTraffic } from './world/traffic.js'
import { canal } from './world/water.js'
import { rain } from './world/rain.js'
import { volumetric } from './world/volumetric.js'
import { atmosphere } from './fx/atmosphere.js'
import { planarReflection } from './fx/planarReflection.js'
import { dof } from './fx/dof.js'
import { driveController } from './controls/driveController.js'
import { orbitController } from './controls/orbitController.js'
import { inspector } from './ui/inspector.js'
import { bars } from './ui/bars.js'
import { hud } from './ui/hud.js'

export function App(capture){
  document.body.classList.toggle('capture',capture)
  const canvas=document.querySelector('#view')
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',preserveDrawingBuffer:capture})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.info.autoReset=false
  const world=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.23,1650)
  const layout=cityLayout(), sky=createSky(world,renderer), lib=materials(sky)
  const city=buildCity(world,layout,lib), train=monorail(world,layout.track,lib)
  const vehicles=airTraffic(world,layout.lanes,lib), player=hoverCar(world,lib)
  const water=canal(world), fog=atmosphere(world), shafts=volumetric(world), drops=rain(world)
  const mirror=planarReflection(renderer,world,water.surface,drops.lines)
  const post=dof(renderer,camera)
  lib.capture(world)
  const drive=driveController(), orbit=orbitController(canvas), car=drive.car
  const flags=createFlags(), meter=hud()
  let mode='drive', climate=defaultWeather, quality='balanced', drawerOpen=false
  let effective=flags.effective(quality), paused=capture, clock=0, last=0, pose=null
  let dirty=true, resizeNeeded=true, deviceRatio=0, moving=1
  const size=new T.Vector2()
  function resize(){
    deviceRatio=window.devicePixelRatio||1
    const w=Math.round(window.visualViewport?.width||innerWidth)
    const h=Math.round(window.visualViewport?.height||innerHeight)
    renderer.setPixelRatio(resolvePixelRatio(deviceRatio,quality))
    renderer.setSize(w,h,false)
    renderer.getDrawingBufferSize(size)
    camera.aspect=w/h
    mirror.resize(size.x,size.y,tiers[quality].reflection)
    post.resize(size.x,size.y,tiers[quality])
    resizeNeeded=false
  }
  function requestResize(){resizeNeeded=true;dirty=true}
  window.addEventListener('resize',requestResize)
  window.visualViewport?.addEventListener('resize',requestResize)
  const fromPos=new T.Vector3(),fromRot=new T.Quaternion(), look=new T.Vector3(), pos=new T.Vector3()
  let prevFov=58, followX=0, driveFov=58
  function transition(){
    fromPos.copy(camera.position); fromRot.copy(camera.quaternion)
    prevFov=camera.fov;moving=capture||paused?1:0
  }
  function updateCamera(dt){
    const narrow=camera.aspect<.8
    const frame=pose||mode
    let fov=58
    if(frame==='orbit'||frame==='closeup'){
      if(frame==='orbit')orbit.step(dt,pos)
      else pos.set(4.9,2.1,-6.7)
      pos.x+=car.x;pos.y=Math.max(.55,pos.y+car.y);pos.z+=car.z
      camera.position.copy(pos)
      camera.up.set(0,1,0)
      look.set(car.x,car.y,car.z)
      // Compensate for perspective on the long nose in a portrait close-up.
      if(narrow){
        const dx=pos.x-car.x, dz=pos.z-car.z
        look.x+=.53*dx*dz/Math.max(1,dx*dx+dz*dz)
      }
      camera.lookAt(look)
      fov=narrow?55:50
    } else if(frame==='canal'||frame==='aerial'){
      camera.position.set(frame==='canal'?3:-12,frame==='canal'?1.15:115,car.z-6)
      camera.up.set(0,1,0)
      camera.lookAt(look.set(0,frame==='canal'?28:3,car.z-(frame==='canal'?310:140)))
    } else {
      followX=damp(followX,car.x+car.yaw*2.4,8,dt)
      driveFov=damp(driveFov,chaseFov(car.speed),5,dt)
      camera.position.set(followX,narrow?8.06:8.19,car.z+(narrow?10.84:9.46))
      camera.rotation.set(narrow?-.09:-.101,car.yaw*.37,car.roll*.17,'YXZ')
      fov=driveFov
    }
    if(moving<1){
      moving=Math.min(1,moving+dt/.78)
      const ease=moving*moving*(3-2*moving)
      camera.position.lerp(fromPos,1-ease)
      camera.quaternion.slerp(fromRot,1-ease)
      fov=T.MathUtils.lerp(prevFov,fov,ease)
    }
    camera.fov=fov;camera.updateProjectionMatrix()
  }
  function frame(now,once=false){
    const elapsed=last ? Math.max(0,(now-last)*.001) : 0
    last=now
    const dt=paused||once ? 0 : Math.min(.09,elapsed)
    if(resizeNeeded||deviceRatio!==window.devicePixelRatio)resize()
    clock+=dt
    drive.step(dt,clock)
    if(!locked||dirtyPose)updateCamera(dt)
    dirtyPose=false
    const w=sky.update(dt,effective,car)
    lib.update(w,effective.pbr)
    fog(w,effective.atmosphere)
    city(w,clock);train(w,clock);vehicles(w,dt);player.update(car,clock,car.power)
    water.update(w,clock);shafts(w,clock,effective.volumetric);drops.update(w,clock,tiers[quality].rain)
    // Report the complete visible frame, including the reflection and compositing.
    renderer.info.reset()
    mirror.render(camera,effective.planarReflection)
    post.render(world,effective.dof,camera.position.distanceTo(player.root.position),car.speed,mode==='orbit',mode==='drive'&&!locked?car.passage:0,w.fog)
    meter.update(elapsed,now,renderer.info.render,car.speed,dirty||once)
    dirty=false
  }
  let locked=false,dirtyPose=false
  const present=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
  let ready, presenting=0
  const api={
    whenReady:()=>ready,
    state:()=>({mode,weather:climate,quality,toggles:flags.snapshot(),effective:{...effective},
      drawerOpen,...meter.stats,speed:car.speed,paused, fov:camera.fov,roll:car.roll,x:car.x,z:car.z,
      camera:camera.position.toArray(),time:clock,dpr:renderer.getPixelRatio()}),
    setWeather(id){
      if(!Object.hasOwn(weather,id))return
      climate=id;sky.change(id,capture||paused);sync()
    },
    setQuality(id){ quality=tierId(id);requestResize();sync() },
    setMode(id){
      if(id!=='orbit'&&id!=='drive')return
      locked=false;pose=null
      if(id!==mode)transition()
      mode=id;drive.enable(mode==='drive');orbit.enable(mode==='orbit');sync()
    },
    setTechnique(k,v){flags.set(k,v);sync()},
    setAllTechniques(v){flags.setAll(v);sync()},
    setDrawer(v){drawerOpen=!!v;sync()},
    setSpeed(s){drive.setSpeed(s);driveFov=chaseFov(car.speed);dirty=true},
    setOrbit(params){api.setMode('orbit');orbit.set(params);moving=1;dirty=true},
    setCameraPose(name){
      if(!['hero','canal','closeup','aerial'].includes(name))return
      pose=name;locked=dirtyPose=dirty=true;moving=1
    },
    lockCamera(v){locked=!!v;if(!locked)pose=null;dirty=true},
    pause(v){paused=!!v;last=0;dirty=true},
    async renderOnce(){
      presenting++
      try{
        frame(performance.now(),true)
        await present()
      }finally{presenting--}
    },
  }
  const drawBars=bars(api), drawPanel=inspector(api)
  function sync(){
    effective=flags.effective(quality)
    drawBars(mode,climate);drawPanel(drawerOpen,quality,effective)
    dirty=true
  }
  function tick(now){
    if(!presenting&&(!paused||(!capture&&dirty)))frame(now)
    requestAnimationFrame(tick)
  }
  sync()
  frame(performance.now(),true)
  ready=present()
  requestAnimationFrame(tick)
  return api
}
