import * as T from 'three'

export function planarReflection(renderer,scene,water,rain){
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  const mirror=new T.PerspectiveCamera()
  mirror.userData.planarMirror=true
  const forward=new T.Vector3(), up=new T.Vector3()
  const u=water.material.uniforms
  function resize(w,h,scale){
    target.setSize(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)))
  }
  function render(camera,enabled){
    enabled=enabled&&water.visible
    u.useMirror.value=enabled
    if(!enabled) return
    camera.updateMatrixWorld()
    forward.set(0,0,-1).applyQuaternion(camera.quaternion)
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    mirror.position.copy(camera.position)
    mirror.position.y*=-1
    forward.y*=-1
    up.y*=-1
    mirror.up.copy(up)
    mirror.lookAt(forward.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirror.updateMatrixWorld()
    u.matrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    u.reflection.value=target.texture
    const visible=rain.visible
    water.visible=rain.visible=false
    try{
      renderer.setRenderTarget(target)
      renderer.render(scene,mirror)
    }finally{
      water.visible=true
      rain.visible=visible
    }
  }
  return {resize,render}
}
