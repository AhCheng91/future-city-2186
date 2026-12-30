import {clamp} from './camera.js'

export const AFTERBURNER_LENGTH_MULT=3
const unit=n=>clamp(n||0,0,1)
export function afterburnerState({speed=0,boost=0,turbo=0,power=0}={}){
  const hot=boost>0||turbo>0
  const level=unit(.32*unit(speed/120)+.12*unit(power)+.36*hot+.2*(turbo>0))
  return {level,lengthScale:hot?AFTERBURNER_LENGTH_MULT:1,
    glow:.16+.84*level,core:.32+.68*level,diamondEnergy:.25+.75*level}
}
export function speedLineIntensity(speed=0,boost=0,turbo=0){
  const wind=unit((speed-38)/82)
  return Math.max(.23*wind,(.48+.17*wind)*unit(boost*3),(.87+.13*wind)*unit(turbo*3))
}
