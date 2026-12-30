import * as T from 'three'
import { cityLayout } from './pure/cityLayout.js'
import { createFlags } from './pure/flags.js'
import { weather, defaultWeather } from './pure/weather.js'
import { tiers, resolvePixelRatio } from './pure/quality.js'
import { damp, chaseFov, spherical } from './pure/camera.js'
import {PRESETS,createDirector,stepDirector,nextShot,setShot,createRig,stepCamera,stepCruise} from './pure/cinematic.js'
import {afterburnerState,speedLineIntensity} from './pure/afterburner.js'
import { createSky } from './world/sky.js'
import { materials } from './world/textures.js'
import { buildCity } from './world/city.js'
import {biomes,biomeAt,sampleBiome,blendPalette} from './pure/biomes.js'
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

import { point,sample,L,deltaS } from './pure/circuit.js'
import { hudState } from './pure/hudModel.js'
import { race,rings,checkRings,ringMagnet,tickRace,ringGuide,nextIndex } from './pure/rings.js'
import { triggerTurbo } from './pure/turbo.js'
import { readRecords,saveRecords,updateRecords } from './pure/records.js'
import { soundscape } from './audio/soundscape.js'
import { gates } from './world/rings.js'
import { wake } from './world/wake.js'

export function App(capture){
  document.body.classList.toggle('capture',capture)
  const canvas=document.querySelector('#view')
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',preserveDrawingBuffer:capture})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.info.autoReset=false
  const world=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.22,3100)
  camera.layers.enable(1)
  const layout=cityLayout(), sky=createSky(world,renderer), lib=materials(sky)
  const city=buildCity(world,layout,lib)
  const vehicles=airTraffic(world,layout.lanes,lib), player=hoverCar(world,lib)
  const water=canal(world), fog=atmosphere(world), shafts=volumetric(world), drops=rain(world)
  const energy=gates(world), spray=wake(world), audio=soundscape()
  const mirror=planarReflection(renderer,world,water.surface,drops.lines)
  const post=dof(renderer,camera)
  lib.capture(world)
  const drive=driveController(layout,()=>api.triggerTurbo()), car=drive.car
  const director=createDirector(), orbit=orbitController(canvas,director,()=>api.nextShot())
  let rig=createRig(),cruiseTime=0
  const flags=createFlags(), meter=hud()
  let mode='drive', climate=defaultWeather, quality='balanced', drawerOpen=false
  let effective=flags.effective(quality), paused=capture, clock=0, last=0, pose=null
  let dirty=true, resizeNeeded=true, deviceRatio=0, moving=1
  const size=new T.Vector2(), game=race()
  const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)}
  let records=readRecords(storage),hudHidden=false
  const prior={},camFrame={},farFrame={}
  const exhaust=()=>afterburnerState({speed:car.speed,power:car.power,boost:game.boost,turbo:game.turbo})
  const targetFov=()=>mode==='orbit'?rig.fov:chaseFov(car.speed,game.boost,game.turbo)
  function cinematicState(){
    const {id:preset,duration}=PRESETS[director.index]
    return {active:mode==='orbit',preset,duration,...director,clearance:rig.clearance,
      minClearance:Number.isFinite(rig.minClearance)?rig.minClearance:0}
  }
  function aim(dt=0){
    stepCamera(rig,director,car,drive.boxes,orbit.offset,dt)
  }
  const lineTarget=()=>speedLineIntensity(car.speed,game.boost,game.turbo)
  function fxState(){
    const {level,lengthScale}=exhaust()
    const effects=energy.state()
    const {visible,text}=effects.ping
    return {afterburner:{level,lengthScale},afterburnerLength:lengthScale,
      fov:camera.fov,turbo:game.turbo,boost:game.boost,fovTarget:targetFov(),speedLine,...effects,
      ping:{visible:visible&&!hudHidden&&!drawerOpen,text}}
  }
  function onPass(event){
    if(event.hit){
      energy.fire(event.ring,car,event.combo)
      audio.chime(event.combo)
    }
    if(event.lap){
      records=updateRecords(records,{lapMs:event.lapTime*1000,score:game.score})
      saveRecords(storage,records);meter.complete(event,records,clock)
    }
  }
  function simulate(dt){
    clock+=dt
    const cruising=mode==='orbit'
    prior.travel=car.travel;prior.s=car.s;prior.alt=car.alt;prior.lateral=car.lateral
    tickRace(game,dt)
    if(cruising)cruiseTime+=dt
    else energy.step(dt)
    const impact=cruising?stepCruise(car,drive.physics,cruiseTime,dt,game.boost):drive.step(dt,clock,game)
    const biome=biomeAt(car.s)
    if(biome!==biomeAt(prior.s))meter.enter(biome.name,clock)
    if(impact)audio.thud(impact)
    if(!cruising){
      const next=rings[game.ringIndex]
      if(game.armed[next.id]&&car.travel>prior.travel&&ringMagnet(car,next,dt))drive.position()
      checkRings(game,prior,car,onPass)
    }
    spray.step(dt,car)
    followAlt=damp(followAlt,car.alt,16,dt)
    if(cruising){
      orbit.step(dt)
      stepDirector(director,dt)
      aim(dt)
    }
    const target=chaseFov(car.speed,game.boost,game.turbo)
    pull=damp(pull,game.turbo>0?.8:game.boost>0?.35:0,9,dt)
    rumble=damp(rumble,game.turbo>0?1:0,16,dt)
    speedLine=damp(speedLine,lineTarget(),14,dt)
    if(speedLine<.0001)speedLine=0
    driveFov=damp(driveFov,target,target>driveFov?13:3.8,dt)
  }
  function advance(seconds){
    if(!Number.isFinite(seconds)||seconds<0)return
    const steps=Math.round(seconds*60)
    for(let i=0;i<steps;i++)simulate(1/60)
    refresh()
  }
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
  function requestResize(){resizeNeeded=true;dirty=true;dirtyPose=true}
  window.addEventListener('orientationchange',requestResize)
  window.addEventListener('resize',requestResize)
  window.visualViewport?.addEventListener('resize',requestResize)
  const fromPos=new T.Vector3(),fromRot=new T.Quaternion(), look=new T.Vector3(), pos=new T.Vector3()
  let prevFov=58, followAlt=car.alt, driveFov=58, pull=0, rumble=0, speedLine=0, remainder=0
  function transition(){
    fromPos.copy(camera.position); fromRot.copy(camera.quaternion)
    prevFov=camera.fov;moving=capture||paused?1:0
  }
  function updateCamera(dt){
    const narrow=camera.aspect<.8
    const frame=pose||mode
    let fov=58
    camera.up.set(0,1,0)
    if(frame==='orbit'){
      camera.position.copy(rig.position)
      camera.lookAt(look.copy(rig.look))
      fov=rig.fov
    }else if(frame==='closeup'){
      pos.set(4.9,2.1,-6.7)
      camera.position.set(car.x+car.nx*pos.x-car.tx*pos.z,Math.max(.55,car.y+pos.y),car.z+car.nz*pos.x-car.tz*pos.z)
      camera.lookAt(look.set(car.x,car.y,car.z))
      fov=narrow?55:50
    }else if(frame==='panorama'){
      const back=narrow?12:13,up=narrow?6.1:6.3
      camera.position.set(car.x-car.tx*back,car.y+up,car.z-car.tz*back)
      camera.rotation.set(narrow?-.036:-.068,car.yaw-.023,0,'YXZ')
      fov=narrow?78:64
    }else if(frame==='canal'||frame==='aerial'){
      if(frame==='canal'){
        point(car.s+6,3,1.15,camFrame);point(car.s+165,0,18,farFrame)
        camera.position.copy(camFrame);camera.lookAt(look.copy(farFrame))
      }else{
        camera.position.set(330,narrow?2110:1620,narrow?620:1440)
        camera.lookAt(look.set(330,0,0))
      }
    }else{
      const high=followAlt/58
      let back=(narrow?10.6:9.35)+pull
      let height=followAlt+3.95+high*2.65
      // Keep the camera on the same side of a deck until the tail clears it.
      for(const b of layout.bridges){
        const d=deltaS(car.s,b.s)
        if(d>=-b.d/2-6&&d<=b.d/2+back+3){
          const edge=b.d/2+1.4
          if(car.alt<b.base){
            const margin=Math.max(0,Math.abs(d-back)-edge)
            height=Math.min(height,b.base-.72+Math.max(0,margin-2)*.35)
          }else if(car.alt<=b.base+b.h+1.2&&d>edge){
            back=Math.min(back,d-edge)
            height=car.alt+back*.4
          }
        }
      }
      const stats=drive.physics.stats
      const shake=.13*stats.impact*stats.shake/.22
      const offset=car.heading*2+shake*Math.sin(91*clock)+rumble*(.035*Math.sin(clock*83)+.018*Math.sin(clock*121))
      camera.position.set(car.x-car.tx*back+car.nx*offset,height+shake*Math.sin(126*clock)+rumble*.04*Math.sin(clock*107),car.z-car.tz*back+car.nz*offset)
      sample(car.s+17,camFrame)
      const curve=Math.atan2(camFrame.tx*car.nx+camFrame.tz*car.nz,camFrame.tx*car.tx+camFrame.tz*car.tz)
      const tilt=Math.atan2(height-car.alt,back)
      camera.rotation.set(-tilt+.263+high*.127,car.yaw-car.heading*.69-curve*.63,car.roll*.17,'YXZ')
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
  function refresh(){
    if(!locked||dirtyPose)updateCamera(0)
    audio.update(car,game,climate,sampleBiome(car.s))
    meter.update(car,game,clock,true,energy.state().ping,mode==='drive');dirty=true
  }
  function frame(now,once=false){
    const elapsed=last?Math.max(0,(now-last)*.001):0
    last=now
    const dt=paused||once?0:Math.min(.1,elapsed)
    if(resizeNeeded||deviceRatio!==window.devicePixelRatio)resize()
    if(dt){
      remainder+=dt
      while(remainder>=1/60){simulate(1/60);remainder-=1/60}
    }
    if(!locked||dirtyPose)updateCamera(dt)
    dirtyPose=false
    const effects=energy.state()
    const w=sky.update(dt,effective,car,clock,effects.exposurePulse)
    lib.update(w,effective.pbr)
    fog(w,effective.atmosphere)
    city(w,clock,car,game);vehicles(w,clock);player.update(car,clock,exhaust(),energy.color,effects.rimFlash)
    water.update(w,clock,car,game);shafts(w,clock,effective.volumetric);drops.update(w,clock,tiers[quality].rain)
    energy.draw(game,clock,effective.atmosphere?w.density:0,mode==='drive')
    spray.draw(size.y)
    audio.update(car,game,climate,sampleBiome(car.s))
    renderer.info.reset()
    mirror.render(camera,effective.planarReflection)
    post.render(world,effective.dof,camera.position.distanceTo(player.root.position),car.speed,mode==='orbit',clock,speedLine)
    meter.render(once||paused?0:elapsed,renderer.info.render,dirty||once)
    if(!hudHidden)meter.update(car,game,clock,dirty||once,effects.ping,mode==='drive')
    dirty=false
  }
  let locked=false,dirtyPose=false
  const present=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
  let ready, presenting=0
  function environment(){
    const {id,name}=biomeAt(car.s),sample=sampleBiome(car.s)
    return {biome:id,biomeName:name,district:id,districtName:name,biomes:biomes.map(b=>b.id),
      districts:biomes.map(b=>b.id),radarColors:biomes.map(b=>b.color),
      biomeFrom:biomes[sample.from].id,biomeTo:biomes[sample.to].id,biomeMix:sample.mix,
      biomeToast:hudHidden?null:meter.notice(clock),palette:blendPalette(sample,climate),
      soundMode:audio.state().mode}
  }
  const api={
    whenReady:()=>ready,
    state:()=>({mode,cinematic:cinematicState(),weather:climate,quality,toggles:flags.snapshot(),effective:{...effective},
      drawerOpen,...meter.stats,speed:car.speed,paused, fov:camera.fov,roll:car.roll,x:car.x,z:car.z,
      camera:camera.position.toArray(),time:clock,dpr:renderer.getPixelRatio(),
      ...game,armed:game.armed.slice(),circuitLength:L,...environment(),s:car.s,lateral:car.lateral,alt:car.alt,altitude:car.alt,vy:car.vy,pitch:car.pitch,
      ringsVisible:mode==='drive'&&energy.visible,radarRingsVisible:mode==='drive',ringHudVisible:mode==='drive',
      ringsTotal:rings.length,nextRing:rings[game.ringIndex],nextRingDistance:ringGuide(car,rings[game.ringIndex]).distance,
      fx:fxState(),collision:{...drive.physics.stats},wakeParticles:spray.count,burstParticles:energy.count,axes:{...drive.axes},
      hudHidden,audio:audio.state(),records:{...records}}),
    teleport(params){
      drive.place(params);meter.dismiss();spray.reset()
      if(mode==='drive'&&params.s!=null)game.ringIndex=nextIndex(car.s)
      if(mode==='orbit')aim()
      followAlt=car.alt;driveFov=chaseFov(car.speed,game.boost,game.turbo);speedLine=lineTarget()
      dirtyPose=true;refresh()
    },
    advance,
    setAltitudeTarget:m=>drive.target(m),
    nudgeAltitude:m=>drive.target(car.alt+m),
    restart(){
      api.setMode('drive');api.setDrawer(false)
      drive.reset();Object.assign(game,race());clock=0
      Object.assign(director,createDirector());rig=createRig()
      followAlt=car.alt;driveFov=58;moving=1;pull=rumble=speedLine=remainder=0
      energy.reset();spray.reset();meter.clear();refresh()
    },
    setHudHidden(v){
      hudHidden=!!v;drive.release()
      for(const el of document.querySelectorAll('#city > :not(#view,#drawer)'))el.inert=hudHidden
      if(hudHidden)api.setDrawer(false)
      document.body.classList.toggle('hud-hidden',hudHidden)
      dirty=true
    },
    setVolume(kind,value){audio.setVolume(kind,value);sync()},
    setSoundMode(id){audio.setMode(id);sync()},
    setMuted(v){audio.setMuted(v);sync()},
    triggerTurbo(){
      if(mode!=='drive'||!triggerTurbo(game,car))return false
      audio.whoosh(true);refresh();return true
    },
    setWeather(id){
      if(!Object.hasOwn(weather,id))return
      climate=id;sky.change(id,capture||paused);sync()
    },
    setQuality(id){ if(!Object.hasOwn(tiers,id))return;quality=id;requestResize();sync() },
    setMode(id){
      if(id!=='orbit'&&id!=='drive')return
      locked=false;pose=null
      if(id!==mode){
        mode=id
        energy.reset()
        energy.setVisible(mode==='drive')
        drive.enable(mode==='drive');orbit.enable(mode==='orbit')
        if(mode==='orbit'){
          game.combo=game.comboTimer=game.boost=game.wave=0
          speedLine=lineTarget()
          drive.physics.reset()
          moving=1;cruiseTime=0;rig=createRig()
          Object.assign(director,createDirector())
          if(!paused&&!capture){
            // Start the first move at the current chase distance and pitch.
            const dy=camera.position.y-car.alt
            const back=Math.hypot(camera.position.x-car.x,camera.position.z-car.z)
            rig.pose={...spherical(0,dy,back),lead:0,lift:dy+back*Math.tan(camera.rotation.x),fov:camera.fov}
            director.blend=0
          }
          aim()
        }else{
          game.ringIndex=nextIndex(car.s)
          transition()
        }
      }
      sync();refresh()
    },
    setTechnique(k,v){flags.set(k,v);sync()},
    setAllTechniques(v){flags.setAll(v);sync()},
    setDrawer(v){drawerOpen=!!v&&!hudHidden;if(v)drive.release();sync()},
    setSpeed(s){drive.setSpeed(s);driveFov=targetFov();speedLine=lineTarget();dirty=true},
    setOrbit(params){api.setMode('orbit');orbit.set(params);aim();refresh()},
    nextShot(){
      if(mode!=='orbit')return
      locked=false;pose=null;nextShot(director);dirty=true
    },
    setShot(id){
      if(mode!=='orbit'||!setShot(director,id))return
      locked=false;pose=null;orbit.reset();aim();refresh()
    },
    setCameraPose(name){
      if(!['hero','canal','closeup','aerial','panorama'].includes(name))return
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
  if(capture)api.giveTurboCharge=n=>{game.turboCharge=Math.min(100,Math.max(0,n));refresh()}
  meter.bind(api)
  window.addEventListener('pointerdown',e=>{
    if(!hudHidden)return
    e.preventDefault();e.stopImmediatePropagation();api.setHudHidden(hudState(hudHidden,'restore'))
  },true)
  function sync(){
    effective=flags.effective(quality)
    document.querySelector('#tools').hidden=mode!=='drive'
    const sound=audio.state()
    drawBars(mode,climate,sound.mode);drawPanel(drawerOpen,quality,effective,sound.volumePercent)
    dirty=true
  }
  function tick(now){
    if(!presenting&&(!paused||(dirty&&(!capture||resizeNeeded))))frame(now)
    requestAnimationFrame(tick)
  }
  sync()
  frame(performance.now(),true)
  ready=present()
  requestAnimationFrame(tick)
  return api
}
