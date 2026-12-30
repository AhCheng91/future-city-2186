import {MAX_VY} from './altitude.js'
import {clamp} from './camera.js'
const unit=v=>clamp(v,0,1)
export const limiter={threshold:-10,knee:12,ratio:8,attack:.003,release:.2}
export const masterGain=muted=>muted?0:.55
export function thrusterParams(speed01,boosting,turbo){
  const s=unit(speed01)
  return {frequency:(46+82*s)*(turbo?1.35:boosting?1.28:1),
    cutoff:300+2300*s+(turbo?900:boosting?600:0),gain:.03+.097*s}
}
export const windGain=(speed01,alt01)=>.007+.096*unit(speed01)+.174*unit(alt01)
export const rainGain=(weather,muted)=>weather==='rain'&&!muted?.10:0
export const padParams=alt=>({cutoff:620+240*unit(alt),gain:.058+.018*unit(alt)})
export const verticalShiftParams=vy=>({gain:.084*unit(Math.abs(vy)/MAX_VY),frequency:720+clamp(vy/MAX_VY,-1,1)*384})
export const thudParams=strength=>({strength:unit(strength),gain:.08+.26*unit(strength),cutoff:120+480*unit(strength),interval:.2})
export const canThud=(time,last)=>time-last>=.2-1e-8
export function chimeNotes(combo){
  const notes=[0,2,4,7,9],index=clamp(Math.floor((combo-1)/2),0,10)
  return Array.from({length:4},(_,i)=>60+12*Math.floor((i+index)/5)+notes[(i+index)%5])
}
export const soundModes=['all','sfx','mute']
export const nextMode=mode=>soundModes[(soundModes.indexOf(mode)+1)%3]
export const modeLabel=mode=>({all:'全开',sfx:'仅音效',mute:'静音'})[mode]
export const volumeKey='city2186.volumes.v1'
export const defaultVolumes=Object.freeze({music:.80,sfx:.50})
export const MUSIC_BUS=.80,SFX_BUS=.50,MIX_RAMP=.08
// Voice trim precedes ducking. The two output faders stay linear and independent.
export const MUSIC_TRIM=1.4,WIND_Q=1.38
export const DUCK_FLOOR=.82,DUCK_ATTACK=.025,DUCK_HOLD=.075,DUCK_END=.32
export const whooshGain=deep=>deep?.32:.23
export const clampVolume=(v,fallback=0)=>Number.isFinite(v)?unit(v):fallback
const normalized=v=>({
  music:clampVolume(v?.music,defaultVolumes.music),
  sfx:clampVolume(v?.sfx,defaultVolumes.sfx)
})
export function parseVolumes(raw){
  try{return normalized(JSON.parse(raw))}catch{return {...defaultVolumes}}
}
export const serializeVolumes=v=>JSON.stringify(normalized(v))
export function busGains(mode,volumes=defaultVolumes){
  const {music,sfx}=normalized(volumes)
  return {master:masterGain(mode==='mute'),music:mode==='all'?music*MUSIC_BUS:0,
    sfx:mode==='mute'?0:sfx*SFX_BUS}
}
