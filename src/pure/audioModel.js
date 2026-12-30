import {clamp} from './camera.js'
const unit=v=>clamp(v,0,1)
export const limiter={threshold:-10,knee:12,ratio:8,attack:.003,release:.2}
export const masterGain=muted=>muted?0:.55
export function thrusterParams(speed01,boosting,turbo){
  const s=unit(speed01)
  return {frequency:(46+82*s)*(turbo?1.35:boosting?1.28:1),
    cutoff:300+2300*s+(turbo?900:boosting?600:0),gain:.05+.17*s}
}
export const windGain=(speed01,alt01)=>.012+.16*unit(speed01)+.29*unit(alt01)
export const rainGain=(weather,muted)=>weather==='rain'&&!muted?.16:0
export const padParams=alt=>({cutoff:620+240*unit(alt),gain:.058+.018*unit(alt)})
export const verticalShiftParams=vy=>({gain:.14*unit(Math.abs(vy)/12),frequency:720+clamp(vy,-12,12)*32})
export const thudParams=strength=>({strength:unit(strength),gain:.08+.26*unit(strength),cutoff:120+480*unit(strength),interval:.2})
export const canThud=(time,last)=>time-last>=.2-1e-8
export function chimeNotes(combo){
  const notes=[0,2,4,7,9],index=clamp(Math.floor((combo-1)/2),0,10)
  return Array.from({length:4},(_,i)=>60+12*Math.floor((i+index)/5)+notes[(i+index)%5])
}
export const soundModes=['all','sfx','mute']
export const nextMode=mode=>soundModes[(soundModes.indexOf(mode)+1)%3]
export const modeLabel=mode=>({all:'全开',sfx:'仅音效',mute:'静音'})[mode]
export const busGains=mode=>({master:masterGain(mode==='mute'),music:mode==='all'?.42:0,sfx:+(mode!=='mute')})
