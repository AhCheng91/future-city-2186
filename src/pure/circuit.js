// Analytic stadium. Each half starts with a straight and ends in a right turn.
export const straight=700, radius=210, L=2*(straight+Math.PI*radius)
export const circuitLength=L
export const lengths=[0,straight,L/2,L/2+straight,L]
export const wrapS=s=>s>=0&&s<L?s:((s%L)+L)%L
export const deltaS=(a,b)=>wrapS(a-b+L/2)-L/2
export const districts=[
  ['neon','中央霓虹运河','#67faff'],['canyon','天桥峡谷','#ffbc6b'],
  ['plaza','港湾环形广场','#ff78c2'],['viaduct','高塔高架廊道','#bea2ff'],
].map(([id,name,color],i)=>({id,name,color,start:i*L/4,end:(i+1)*L/4}))
export const districtAt=s=>districts[Math.min(3,Math.floor(wrapS(s)*4/L))]
export function sample(s,out={}){
  s=wrapS(s)
  const reverse=s>=L/2, k=reverse?-1:1
  const u=reverse?s-L/2:s, a=Math.max(0,u-straight)/radius
  const c=Math.cos(a)*k, b=Math.sin(a)*k
  out.x=radius*(1-c)
  out.z=k*(straight/2-Math.min(u,straight))-radius*b
  out.tx=b;out.tz=-c;out.nx=c;out.nz=b
  out.yaw=-(reverse?Math.PI+a:a)
  return out
}
export function point(s,lateral=0,y=0,out={}){
  sample(s,out)
  out.x+=lateral*out.nx;out.z+=lateral*out.nz;out.y=y
  return out
}
export function waterWidth(s){
  const d=Math.abs(deltaS(s,1680))
  return 19+10*(.5+.5*Math.cos(Math.PI*Math.min(1,d/247)))
}
