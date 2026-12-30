import {limiter,soundModes,nextMode,busGains,thrusterParams,windGain,rainGain,verticalShiftParams,
  volumeKey,parseVolumes,serializeVolumes,clampVolume,MIX_RAMP,MUSIC_TRIM,WIND_Q,whooshGain,
  DUCK_FLOOR,DUCK_ATTACK,DUCK_HOLD,DUCK_END,thudParams,canThud,chimeNotes} from '../pure/audioModel.js'
import {musicState,midiToHz,stepSeconds,chordAt,bassAt,arpAt} from '../pure/musicModel.js'
import {mulberry32} from '../pure/prng.js'

export function soundscape(){
  const key='city2186.sound.v1',pureNeon={from:0,to:0,mix:0}
  let mode='all',ctx,master,sfxBus,musicBus,voices,unlocked=false,lastHit=-Infinity,previous=0,rainLevel=0
  let volumes=parseVolumes(null)
  try{
    volumes=parseVolumes(localStorage.getItem(volumeKey))
    const saved=localStorage.getItem(key)
    mode=soundModes.includes(saved)?saved:localStorage.getItem('city2186.muted')==='1'?'mute':'all'
  }catch{}
  let lastMode=mode==='mute'?'all':mode
  let music=musicState(pureNeon),step=0,notes=0,nextStepTime=0,bpm=music.bpm,timer,accent=false
  const random=mulberry32(447),chance=mulberry32(530)
  const sustained=new Set()
  function gain(value,dest=sfxBus){
    const node=ctx.createGain()
    node.gain.value=value;node.connect(dest);return node
  }
  function filter(type,hz,dest){
    const f=ctx.createBiquadFilter()
    f.type=type;f.frequency.value=hz;f.Q.value=.7;f.connect(dest)
    return f
  }
  function start(src,dest,when,end){
    src.connect(dest)
    src.onended=()=>{src.disconnect();sustained.delete(src)}
    src.start(when)
    if(end)src.stop(end)
    else sustained.add(src)
    return src
  }
  function tone(type,hz,dest,when=ctx.currentTime,end,detune=0){
    const o=ctx.createOscillator()
    o.type=type;o.frequency.value=hz;o.detune.value=detune
    return start(o,dest,when,end)
  }
  function noise(){
    const b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),pcm=b.getChannelData(0)
    for(let i=0;i<pcm.length;i++)pcm[i]=random()*2-1
    return b
  }
  function play(buffer,dest,duration=0){
    const src=ctx.createBufferSource()
    src.buffer=buffer;src.loop=!duration
    start(src,dest,ctx.currentTime,duration?ctx.currentTime+duration:0)
  }
  function ramp(param,value,duration){
    const t=ctx.currentTime
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t)
    else{param.cancelScheduledValues(t);param.setValueAtTime(param.value,t)}
    param.linearRampToValueAtTime(value,t+duration)
  }
  function mix(){
    if(!master)return
    const levels=busGains(mode,volumes)
    ramp(master.gain,levels.master,MIX_RAMP)
    ramp(musicBus.gain,levels.music,MIX_RAMP)
    ramp(sfxBus.gain,levels.sfx,MIX_RAMP)
  }
  function setVolume(kind,value){
    if(!Object.hasOwn(volumes,kind)||!Number.isFinite(value))return
    volumes[kind]=clampVolume(value)
    mix()
    try{localStorage.setItem(volumeKey,serializeVolumes(volumes))}catch{}
  }
  function setMode(id){
    if(!soundModes.includes(id))return
    mode=id
    if(mode!=='mute')lastMode=mode
    mix()
    try{localStorage.setItem(key,mode)}catch{}
  }
  function envelope(t,peak,length,attack=.012,dest=sfxBus){
    const node=gain(0,dest),param=node.gain
    param.setValueAtTime(0,t)
    param.linearRampToValueAtTime(peak,t+attack)
    param.exponentialRampToValueAtTime(.0001,t+length)
    return node
  }
  function create(){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    ctx=new Context()
    const guard=new DynamicsCompressorNode(ctx,limiter)
    guard.connect(ctx.destination);master=gain(0,guard)
    sfxBus=gain(0,master);musicBus=gain(0,master);mix()
    const hum=gain(0),low=filter('lowpass',300,hum),buffer=noise()
    const engine=['triangle','sawtooth','sine'].map((type,i)=>tone(type,46,gain([.68,.21,.5][i],low)))
    const air=gain(0),wind=filter('bandpass',400,air)
    wind.Q.value=WIND_Q
    play(buffer,wind)
    const rain=gain(0)
    play(noise(),filter('highpass',1200,filter('lowpass',7000,rain)))
    const jet=gain(0),jetFilter=filter('bandpass',700,jet)
    play(noise(),jetFilter)
    const duck=gain(1,gain(MUSIC_TRIM,musicBus))
    const main=filter('lowpass',music.cutoff,duck)
    const bassBus=gain(0,main),padBus=gain(0,main),arpBus=gain(0,main)
    const warm=filter('lowpass',music.cutoff*1.1,padBus)
    const kickBus=gain(0,duck),subBus=gain(0,duck)
    const wet=gain(0,duck)
    const echoes=[-.74,.74].map(pan=>{
      const delay=ctx.createDelay(.8),stereo=ctx.createStereoPanner()
      stereo.pan.value=pan
      arpBus.connect(delay);delay.connect(stereo);stereo.connect(wet)
      const feedback=gain(0,delay)
      delay.connect(filter('lowpass',2600,feedback))
      return {delay,feedback,pan}
    })
    voices={hum,low,engine,buffer,air,wind,rain,jet,jetFilter,duck,main,bassBus,padBus,warm,arpBus,kickBus,subBus,wet,echoes}
    morph()
  }
  function morph(){
    const v=voices,m=music,t=ctx.currentTime
    const target=(param,value)=>param.setTargetAtTime(value,t,.31)
    target(v.main.frequency,m.cutoff*(accent?1.42:1))
    target(v.main.Q,m.resonance*.55)
    target(v.warm.frequency,m.cutoff*1.1)
    target(v.bassBus.gain,m.bassLevel*1.12);target(v.arpBus.gain,m.arpLevel*1.32)
    target(v.padBus.gain,m.padLevel*1.18);target(v.kickBus.gain,m.kickLevel*1.12*(accent?1.24:1))
    target(v.subBus.gain,m.subLevel*(accent?1.12:.18))
    target(v.wet.gain,m.delayMix*.6)
    for(const {delay,feedback,pan} of v.echoes){
      target(delay.delayTime,Math.min(.8,m.delayTime*60/m.bpm*(1+pan*.045)))
      target(feedback.gain,m.delayFeedback)
    }
  }
  function sequence(t,dt){
    const m=music,v=voices,bar=Math.floor(step/16),chord=chordAt(m,bar)
    if(step%16===0){
      const pad=gain(0,v.warm),release=t+16*dt
      pad.gain.setValueAtTime(0,t)
      pad.gain.linearRampToValueAtTime(.24,t+1.18)
      pad.gain.setValueAtTime(.24,release-.16)
      pad.gain.linearRampToValueAtTime(0,release+1.31)
      for(const interval of chord)for(const detune of [-7,7]){
        tone(m.padWave,midiToHz(m.root+interval),pad,t,release+1.32,detune)
        notes++
      }
    }
    const bass=bassAt(m,step)
    if(bass!==null){
      const hz=midiToHz(m.root-12+chord[0]%12+bass),len=dt*1.42
      const f=filter('lowpass',m.cutoff,envelope(t,.78,len,.008,v.bassBus))
      f.Q.value=m.resonance
      f.frequency.setValueAtTime(m.cutoff*(accent?1.6:1.1),t)
      f.frequency.exponentialRampToValueAtTime(m.cutoff*.38,t+len)
      tone(m.bassWave,hz,f,t,t+len)
      tone('sine',hz*.5,gain(.34,f),t,t+len)
      notes+=2
    }
    const arp=arpAt(m,step)
    if(arp!==null&&chance()<m.arpDensity){
      const note=12*(1+Math.round(m.arpOctave))+m.root%12+chord[arp]
      tone(m.arpWave,midiToHz(note),envelope(t,.86,.35,.006,v.arpBus),t,t+.36)
      notes++
    }
    if(step%4===0){
      const kick=tone('sine',58,envelope(t,.94,.36,.005,v.kickBus),t,t+.37)
      kick.frequency.setValueAtTime(58,t)
      kick.frequency.exponentialRampToValueAtTime(38,t+.19)
      tone('sine',39,envelope(t+.07,.72,.35,.034,v.subBus),t+.07,t+.43)
      notes+=2
    }
  }
  function schedule(){
    if(ctx.state!=='running'||document.hidden)return
    const now=ctx.currentTime
    if(nextStepTime<now)nextStepTime=now+.012
    while(nextStepTime<now+.12){
      bpm+=(music.bpm-bpm)*(1-Math.exp(-stepSeconds(bpm)/.42))
      const dt=stepSeconds(bpm)
      if(mode==='all')sequence(nextStepTime,dt)
      nextStepTime+=dt;step++
    }
  }
  async function unlock(){
    try{
      if(!ctx)create()
      if(!voices)return
      if(ctx.state!=='running')await ctx.resume()
      unlocked=ctx.state==='running'
      if(unlocked&&!timer){
        bpm=music.bpm;schedule();timer=setInterval(schedule,35)
      }
    }catch{}
  }
  for(const event of ['pointerdown','touchstart','keydown'])
    window.addEventListener(event,unlock,{capture:true,passive:true})
  document.addEventListener('visibilitychange',()=>{
    if(!unlocked)return
    if(document.hidden)ctx.suspend().catch(()=>{})
    else unlock()
  })
  window.addEventListener('pagehide',e=>{
    clearInterval(timer);timer=null
    if(!e.persisted&&ctx){
      for(const src of sustained)src.stop()
      ctx.close().catch(()=>{})
    }
  })
  window.addEventListener('pageshow',e=>{if(e.persisted&&unlocked)unlock()})
  function whoosh(deep=false){
    if(!voices||mode==='mute'||!volumes.sfx)return
    const t=ctx.currentTime,len=deep?.89:.71
    const level=voices.duck.gain
    ramp(level,DUCK_FLOOR,DUCK_ATTACK)
    level.setValueAtTime(DUCK_FLOOR,t+DUCK_HOLD)
    level.linearRampToValueAtTime(1,t+DUCK_END)
    const f=filter('bandpass',deep?160:300,envelope(t,whooshGain(deep),len,.19))
    f.frequency.exponentialRampToValueAtTime(deep?2100:3500,t+.23)
    f.frequency.exponentialRampToValueAtTime(deep?260:500,t+len)
    play(voices.buffer,f,len)
  }
  function chime(combo){
    if(!voices||mode==='mute'||!volumes.sfx)return
    whoosh()
    const t=ctx.currentTime
    const snap=filter('bandpass',3200,envelope(t,.11,.085,.002))
    snap.frequency.exponentialRampToValueAtTime(470,t+.07)
    play(voices.buffer,snap,.09)
    chimeNotes(combo).forEach((note,i)=>{
      for(const echo of [0,1]){
        const t=ctx.currentTime+i*.069+echo*.172
        tone(i%2?'sine':'triangle',midiToHz(note),envelope(t,echo?.042:.21,.48),t,t+.5)
      }
    })
  }
  function thud(strength){
    if(!voices||mode==='mute'||!canThud(ctx.currentTime,lastHit))return
    const t=lastHit=ctx.currentTime,p=thudParams(strength)
    const node=envelope(t,p.gain,.29),o=tone('sine',70,node,t,t+.3)
    o.frequency.exponentialRampToValueAtTime(42,t+.24)
    play(voices.buffer,filter('lowpass',p.cutoff,node),.28)
  }
  function update(car,g,weather,sample=pureNeon){
    const sprint=g.boost>0||g.turbo>0
    if(sample.from!==music.from||sample.to!==music.to||sample.mix!==music.mix||sprint!==accent){
      music=musicState(sample);accent=sprint
      if(voices)morph()
    }
    if(!voices)return
    const s=car.speed/120,a=car.alt/58,v=voices,t=ctx.currentTime
    const smooth=(param,value)=>param.setTargetAtTime(value,t,.067)
    const p=thrusterParams(s,g.boost,g.turbo),jet=verticalShiftParams(car.vy)
    v.engine.forEach((o,i)=>smooth(o.frequency,p.frequency*[1,1.009,.5][i]))
    smooth(v.low.frequency,p.cutoff);smooth(v.hum.gain,p.gain)
    smooth(v.wind.frequency,400+s*800);smooth(v.air.gain,windGain(s,a))
    smooth(v.jet.gain,jet.gain);smooth(v.jetFilter.frequency,jet.frequency)
    const next=rainGain(weather,false)
    if(next!==rainLevel){rainLevel=next;ramp(v.rain.gain,next,.8)}
    const direction=Math.abs(car.vy)>1.5?Math.sign(car.vy):0
    if(direction&&direction!==previous&&mode!=='mute'){
      const o=tone('sine',180,envelope(t,.03,.22),t,t+.23)
      o.frequency.linearRampToValueAtTime(180+direction*90,t+.21)
    }
    previous=direction
  }
  function state(){
    const {biome,next,mix,bpm,cutoff,arpOctave}=music,contextState=ctx?.state||'idle'
    const gains=busGains(mode,volumes)
    const volumePercent={music:Math.round(volumes.music*100),sfx:Math.round(volumes.sfx*100)}
    return {unlocked,muted:mode==='mute',mode,musicOn:gains.music>0,sfxOn:gains.sfx>0,contextState,
      volumes:{...volumes},volumePercent,gains,
      liveGains:master?{master:master.gain.value,music:musicBus.gain.value,sfx:sfxBus.gain.value}:null,
      music:{biome,next,mix,bpm,cutoff,arpOctave,chordIndex:Math.floor(Math.max(0,step-1)/16)%4,step,notes,
        playing:!!timer&&gains.music>0&&contextState==='running'}}
  }
  return {update,chime,thud,whoosh,setVolume,setMode,setSoundMode:setMode,cycleMode:()=>setMode(nextMode(mode)),
    setMuted:v=>setMode(v?'mute':lastMode),state}
}
