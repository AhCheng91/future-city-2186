import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera} from 'three'
import {rings,race} from '../src/pure/rings.js'
import {gates} from '../src/world/rings.js'

test('巡航清空穿环实例，主相机与水面镜像同时隐藏光圈和信标，驾驶重新显示',()=>{
  const scene=new Scene(),energy=gates(scene),g=race()
  const main=new PerspectiveCamera(),mirror=new PerspectiveCamera()
  main.layers.enable(1)
  mirror.userData.planarMirror=true
  const visible=camera=>{
    const meshes=[]
    scene.traverseVisible(o=>{
      if(o.isMesh&&o.layers.test(camera.layers))meshes.push(o)
    })
    return meshes
  }
  energy.fire(rings[0],{speed:30},1)
  energy.draw(g,0,0,true)
  const reflected=visible(mirror)
  assert.equal(reflected.length,2)
  const batch=reflected.find(o=>o.isInstancedMesh)
  assert.equal(batch.count,24)
  for(const camera of [mirror,main]){
    batch.onBeforeRender(null,scene,camera)
    assert.equal(batch.material.uniforms.uMirror.value,camera===mirror?.34:1)
  }
  const particles=visible(main).filter(o=>!reflected.includes(o))
  assert.equal(particles.length,2)
  assert.ok(particles.every(o=>o.count>0))
  energy.reset()
  energy.setVisible(false)
  assert.ok(particles.every(o=>!o.visible&&o.count===0))
  energy.draw(g,1,0,false)
  assert.equal(energy.visible,false)
  for(const camera of [main,mirror])assert.deepEqual(visible(camera),[])
  const fx=energy.state()
  assert.ok(!fx.shockActive&&fx.shockCount===0&&fx.shockAge===-1&&fx.streaks===0&&!fx.ping.visible)
  assert.equal(fx.rimFlash+fx.exposurePulse,0)
  g.ringIndex=3
  energy.draw(g,2,0,true)
  assert.equal(energy.visible,true)
  for(const camera of [main,mirror])assert.deepEqual(visible(camera),reflected)
  assert.equal(batch.geometry.attributes.state.getX(3),2)
  energy.fire(rings[3],{speed:30},1)
  energy.draw(g,2,0,true)
  assert.ok(particles.every(o=>o.visible&&o.count>0))
  assert.deepEqual(visible(mirror),reflected)
})
