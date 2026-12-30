import {limiter,masterGain,thrusterParams,windGain,rainGain,padParams,verticalShiftParams,
  thudParams,canThud,chimeNotes} from '../pure/audioModel.js'
import {mulberry32} from '../pure/prng.js'

export function soundscape(){
  const key='city2186.muted'
  let muted=false,ctx,master,voices,unlocked=false,lastHit=-Infinity,previous=0,rainLevel=0
  try{muted=localStorage.getItem(key)==='1'}catch{}
  function gain(value,dest=master){
    const node=ctx.createGain()
    node.gain.value=value;node.connect(dest);return node
  }
  function filter(type,hz,dest){
    const f=ctx.createBiquadFilter()
    f.type=type;f.frequency.value=hz;f.Q.value=.7;f.connect(dest)
    return f
  }
  function tone(type,hz,dest,when=ctx.currentTime){
    const osc=ctx.createOscillator()
    osc.type=type;osc.frequency.value=hz;osc.connect(dest);osc.start(when)
    return osc
  }
  const random=mulberry32(447)
  function noise(){
    const b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const pcm=b.getChannelData(0)
    for(let i=0;i<pcm.length;i++)pcm[i]=random()*2-1
    return b
  }
  function play(buffer,dest,duration=0){
    const src=ctx.createBufferSource()
    src.buffer=buffer;src.loop=!duration;src.connect(dest);src.start()
    if(duration)src.stop(ctx.currentTime+duration)
  }
  function ramp(param,value,duration){
    const t=ctx.currentTime
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t)
    else{param.cancelScheduledValues(t);param.setValueAtTime(param.value,t)}
    param.linearRampToValueAtTime(value,t+duration)
  }
  function create(){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    ctx=new Context()
    const guard=new DynamicsCompressorNode(ctx,limiter)
    guard.connect(ctx.destination);master=gain(0,guard)
    ramp(master.gain,masterGain(muted),.12)
    const hum=gain(0),low=filter('lowpass',300,hum),buffer=noise()
    const engine=['triangle','sawtooth','sine'].map((type,i)=>tone(type,46,gain([.68,.21,.5][i],low)))
    const air=gain(0),wind=filter('bandpass',400,air)
    play(buffer,wind)
    const rain=gain(0)
    play(noise(),filter('highpass',1200,filter('lowpass',7000,rain)))
    const pad=gain(0),warm=filter('lowpass',700,pad)
    for(const [i,f] of [73.42,110,174.61,261.63,329.63].entries()){
      const o=tone(i%2?'triangle':'sine',f,gain(.32,warm))
      o.detune.value=(i-2)*1.7
    }
    tone('sine',.089,gain(110,warm.frequency))
    const jet=gain(0),jetFilter=filter('bandpass',700,jet)
    play(noise(),jetFilter)
    voices={hum,low,engine,buffer,air,wind,rain,pad,warm,jet,jetFilter}
  }
  async function unlock(){
    try{
      if(!ctx)create()
      if(!voices)return
      if(ctx.state!=='running')await ctx.resume()
      unlocked=ctx.state==='running'
    }catch{}
  }
  for(const event of ['pointerdown','touchstart','keydown'])
    window.addEventListener(event,unlock,{capture:true,passive:true})
  function setMuted(v){
    muted=!!v
    if(master)ramp(master.gain,masterGain(muted),.12)
    try{localStorage.setItem(key,muted?'1':'0')}catch{}
  }
  function envelope(when,peak,length,attack=.012){
    const node=gain(0),param=node.gain
    param.setValueAtTime(0,when)
    param.linearRampToValueAtTime(peak,when+attack)
    param.exponentialRampToValueAtTime(.0001,when+length)
    return node
  }
  function whoosh(deep=false){
    if(!voices||muted)return
    const t=ctx.currentTime,len=deep?.89:.71
    const f=filter('bandpass',deep?160:300,envelope(t,deep?.54:.38,len,.19))
    f.frequency.exponentialRampToValueAtTime(deep?2100:3500,t+.23)
    f.frequency.exponentialRampToValueAtTime(deep?260:500,t+len)
    play(voices.buffer,f,len)
  }
  function chime(combo){
    if(!voices||muted)return
    whoosh()
    chimeNotes(combo).forEach((note,i)=>{
      const time=ctx.currentTime+i*.069,f=440*2**((note-69)/12)
      for(const echo of [0,1]){
        const t=time+echo*.172
        tone(i%2?'sine':'triangle',f,envelope(t,echo?.033:.125,.48),t).stop(t+.5)
      }
    })
  }
  function thud(strength){
    if(!voices||muted||!canThud(ctx.currentTime,lastHit))return
    const t=lastHit=ctx.currentTime,p=thudParams(strength)
    const node=envelope(t,p.gain,.29),o=tone('sine',70,node)
    o.frequency.exponentialRampToValueAtTime(42,t+.24);o.stop(t+.3)
    play(voices.buffer,filter('lowpass',p.cutoff,node),.28)
  }
  function update(car,g,weather){
    if(!voices)return
    const s=car.speed/120,a=car.alt/55,v=voices,t=ctx.currentTime
    const smooth=(param,value)=>param.setTargetAtTime(value,t,.067)
    const p=thrusterParams(s,g.boost,g.turbo),pad=padParams(a),jet=verticalShiftParams(car.vy)
    v.engine.forEach((o,i)=>smooth(o.frequency,p.frequency*[1,1.009,.5][i]))
    smooth(v.low.frequency,p.cutoff);smooth(v.hum.gain,p.gain)
    smooth(v.wind.frequency,400+s*800);smooth(v.air.gain,windGain(s,a))
    smooth(v.warm.frequency,pad.cutoff);smooth(v.pad.gain,pad.gain)
    smooth(v.jet.gain,jet.gain);smooth(v.jetFilter.frequency,jet.frequency)
    const next=rainGain(weather,false)
    if(next!==rainLevel){rainLevel=next;ramp(v.rain.gain,next,.8)}
    const direction=Math.abs(car.vy)>1.5?Math.sign(car.vy):0
    if(direction&&direction!==previous&&!muted){
      const o=tone('sine',180,envelope(t,.047,.22))
      o.frequency.linearRampToValueAtTime(180+direction*90,t+.21);o.stop(t+.23)
    }
    previous=direction
  }
  return {update,chime,thud,whoosh,setMuted,state:()=>({unlocked,muted,contextState:ctx?.state||'idle'})}
}
