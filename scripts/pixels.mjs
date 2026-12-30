import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'

// Chromium emits non-interlaced RGB or RGBA. Undo PNG's five row filters
// so comparisons check the actual pixels rather than compressed bytes.
function paeth(a,b,c){
  const da=Math.abs(b-c),db=Math.abs(a-c),dc=Math.abs(a+b-2*c)
  return da<=db&&da<=dc?a:db<=dc?b:c
}
export function decode(buf,width,height){
  assert.equal(buf.readBigUInt64BE(0),0x89504e470d0a1a0an)
  assert.equal(buf.readUInt32BE(16),width)
  assert.equal(buf.readUInt32BE(20),height)
  assert.equal(buf[24],8);assert.equal(buf[28],0)
  const channels=buf[25]===2 ? 3 : buf[25]===6 ? 4 : 0
  assert.ok(channels)
  const parts=[]
  for(let i=8;i<buf.length;){
    const n=buf.readUInt32BE(i)
    if(buf.toString('ascii',i+4,i+8)==='IDAT')parts.push(buf.subarray(i+8,i+8+n))
    i+=n+12
  }
  const stride=width*channels, raw=inflateSync(Buffer.concat(parts))
  assert.equal(raw.length,(stride+1)*height)
  const data=new Uint8Array(height*stride)
  let off=0,index=0
  for(let y=0;y<height;y++){
    const filter=raw[off++]
    assert.ok(filter<=4)
    for(let x=0;x<stride;x++,index++){
      const a=x>=channels?data[index-channels]:0
      const b=y?data[index-stride]:0
      const c=x>=channels&&y?data[index-stride-channels]:0
      const prev=filter===0?0:filter===1?a:filter===2?b:filter===3?(a+b)>>1:paeth(a,b,c)
      data[index]=prev+raw[off++]
    }
  }
  return {data,channels}
}

export function imageStats(png,width,height,file){
  const {data,channels}=decode(png,width,height)
  const pixels=width*height
  let sum=0,squares=0,blacks=0
  for(let i=0;i<data.length;i+=channels){
    const value=(data[i]+2*data[i+1]+data[i+2])/4
    sum+=value;squares+=value*value
    if(value===0)blacks++
  }
  const mean=sum/pixels,sd=Math.sqrt(squares/pixels-mean*mean)
  assert.ok(mean>12&&mean<241&&sd>14&&blacks<pixels*.04,file)
  return {mean,sd,blacks}
}
