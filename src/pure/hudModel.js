export const formatFps=fps=>Number.isFinite(fps)&&fps>0?Math.max(.1,fps).toFixed(fps<2?1:0):'--'
export function formatTime(seconds){
  if(seconds==null)return '—'
  const ticks=Math.floor(seconds*10+1e-6),digits=n=>String(n).padStart(2,'0')
  return digits(Math.floor(ticks/600))+':'+digits(Math.floor(ticks/10)%60)+'.'+ticks%10
}
export const hudState=(hidden,action)=>action==='restore'?false:action==='toggle'?!hidden:hidden
export const toastVisible=(start,t)=>start!=null&&t>=start&&t-start<2.6
export const biomeToastVisible=toastVisible
export const biomeToastText=name=>'进入 · '+name

export function comboPing(combo,age){
  const visible=combo>=1&&age>=0&&age<.7-1e-9
  const t=visible?age/.7:1
  return {visible,text:visible?'×'+combo:'',sub:'BOOST',
    rise:14*(1-(1-t)**2),alpha:visible?Math.min(1,(1-t)*1.65):0}
}
