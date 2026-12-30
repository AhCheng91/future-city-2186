export const recordsKey='city2186.records.v1'
const empty=()=>({bestLapMs:null,highScore:0,laps:0})
export function parseRecords(json){
  try{
    const {bestLapMs,highScore,laps}=JSON.parse(json)
    if((bestLapMs===null||Number.isFinite(bestLapMs)&&bestLapMs>0)&&Number.isSafeInteger(highScore)&&
      highScore>=0&&Number.isSafeInteger(laps)&&laps>=0)return {bestLapMs,highScore,laps}
  }catch{}
  return empty()
}
export function updateRecords(rec,{lapMs,score}){
  return {bestLapMs:Math.min(rec.bestLapMs??Infinity,Math.max(1,Math.round(lapMs))),
    highScore:Math.max(rec.highScore,score),laps:rec.laps+1}
}
export function readRecords(storage){
  try{return parseRecords(storage.getItem(recordsKey))}catch{return empty()}
}
export function saveRecords(storage,rec){
  try{storage.setItem(recordsKey,JSON.stringify(rec));return true}catch{return false}
}
