import {biomes} from './biomes.js'

export const musicStates={
  neon:{
    bpm:108,root:45,scale:[0,2,3,5,7,8,10],
    chords:[[0,3,7,12],[8,12,15,19],[3,7,10,15],[10,14,17,22]],
    bassPattern:[0,null,0,12,0,7,null,12,0,0,null,7,0,null,12,7],
    arpPattern:[0,1,2,1,3,null,2,1,0,2,3,1,2,1,0,2],
    cutoff:1450,resonance:6,arpOctave:4,arpDensity:.8,padLevel:.05,bassLevel:.10,arpLevel:.05,
    kickLevel:.10,subLevel:.065,delayMix:.28,delayFeedback:.32,delayTime:.75,
    padWave:'triangle',bassWave:'sawtooth',arpWave:'sawtooth'
  },
  abyss:{
    bpm:74,root:50,scale:[0,2,3,5,7,9,10],
    chords:[[0,3,7,14],[5,9,12,16],[3,7,10,17],[10,14,17,21]],
    bassPattern:[0,null,null,null,7,null,null,null,0,null,12,null,7,null,null,null],
    arpPattern:[3,null,1,2,null,0,2,null,1,2,3,null,0,null,1,2],
    cutoff:520,resonance:3,arpOctave:5,arpDensity:.5,padLevel:.075,bassLevel:.065,arpLevel:.042,
    kickLevel:.03,subLevel:.09,delayMix:.51,delayFeedback:.46,delayTime:.75,
    padWave:'sine',bassWave:'triangle',arpWave:'sine'
  },
  solaris:{
    bpm:96,root:43,scale:[0,2,4,5,7,9,10],
    chords:[[0,7,12,19],[5,12,17,24],[7,14,19,26],[0,7,14,19]],
    bassPattern:[0,null,7,null,12,null,7,0,null,7,0,null,12,7,null,0],
    arpPattern:[0,2,null,3,1,0,2,null,3,0,1,2,null,3,1,0],
    cutoff:1150,resonance:4,arpOctave:3,arpDensity:.65,padLevel:.07,bassLevel:.085,arpLevel:.045,
    kickLevel:.075,subLevel:.054,delayMix:.23,delayFeedback:.28,delayTime:.5,
    padWave:'sawtooth',bassWave:'square',arpWave:'triangle'
  },
  orbital:{
    bpm:122,root:57,scale:[0,2,4,6,7,9,11],
    chords:[[0,4,7,14],[2,7,9,16],[4,9,11,18],[0,7,9,14]],
    bassPattern:[0,null,7,12,0,null,12,null,7,0,null,12,0,7,null,12],
    arpPattern:[0,1,2,3,1,2,3,2,0,2,1,3,2,1,3,1],
    cutoff:2600,resonance:4.5,arpOctave:6,arpDensity:.9,padLevel:.06,bassLevel:.075,arpLevel:.05,
    kickLevel:.085,subLevel:.072,delayMix:.42,delayFeedback:.4,delayTime:.625,
    padWave:'triangle',bassWave:'sawtooth',arpWave:'triangle'
  }
}
export const continuous=Object.keys(musicStates.neon).filter(k=>k!=='root'&&typeof musicStates.neon[k]==='number')
export function musicState({from,to,mix}){
  const biome=biomes[mix<.5?from:to].id
  const state={...musicStates[biome],biome,from,to,mix,next:biomes[to].id}
  if(from!==to){
    const a=musicStates[biomes[from].id],b=musicStates[biomes[to].id]
    for(const k of continuous)state[k]=a[k]*(1-mix)+b[k]*mix
  }
  return state
}
export const midiToHz=m=>440*2**((m-69)/12)
export const stepSeconds=(bpm,subdiv=4)=>60/bpm/subdiv
export const chordAt=(s,bar)=>s.chords[bar%s.chords.length]
export const bassAt=(s,i)=>s.bassPattern[i%16]
export const arpAt=(s,i)=>s.arpPattern[i%16]
