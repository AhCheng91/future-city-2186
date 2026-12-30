// Analytic stadium. Each half starts with a straight and ends in a right turn.
export const straight=1150, radius=330, L=2*(straight+Math.PI*radius)
export const circuitLength=L
export const lengths=[0,straight,L/2,L/2+straight,L]
export const wrapS=s=>s>=0&&s<L?s:((s%L)+L)%L
export const deltaS=(a,b)=>wrapS(a-b+L/2)-L/2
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
