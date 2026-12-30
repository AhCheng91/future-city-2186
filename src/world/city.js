import * as T from 'three'
import {biomes,biomeVisibility} from '../pure/biomes.js'
import {neon} from './biomes/neon.js'
import {abyss} from './biomes/abyss.js'
import {solaris} from './biomes/solaris.js'
import {orbital} from './biomes/orbital.js'
import {monorail} from './monorail.js'

export function buildCity(scene,layout,m){
  const zones=[neon,abyss,solaris,orbital].map((build,i)=>{
    const near=new T.Group(),far=new T.Group()
    scene.add(near,far)
    const draw=build(near,far,layout,m)
    const train=i===0?monorail(near,layout.track,m):null
    return (w,t,car,game)=>{
      near.visible=biomeVisibility(biomes[i],car.s)
      far.visible=biomeVisibility(biomes[i],car.s,1900,1800)
      draw(w,t,car,game)
      if(train&&near.visible)train(w,t)
    }
  })
  return (w,t,car,game)=>{for(const zone of zones)zone(w,t,car,game)}
}
