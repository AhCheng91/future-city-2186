import * as T from 'three'

// Add a low layer to the homogeneous exponential fog. Its column density
// falls off above the canal, leaving crowns visible above the haze.
export function heightFog(shader) {
  shader.vertexShader = 'varying float level;\n' + shader.vertexShader.replace('#include <fog_vertex>', `
    #include <fog_vertex>
    level = (transpose(mat3(viewMatrix)) * mvPosition.xyz).y + cameraPosition.y;`)
  shader.fragmentShader = 'varying float level;\n' + shader.fragmentShader.replace('#include <fog_fragment>', `
    #include <fog_fragment>
    #ifdef USE_FOG
      float layer = exp(-max(0., level)*0.029);
      float haze = 1.-exp(-fogDensity*vFogDepth*(0.09+0.69*layer));
      gl_FragColor.rgb = mix(gl_FragColor.rgb,fogColor*(1.+0.16*layer),haze);
    #endif`)
}
export function atmosphere(scene) {
  const fog = new T.FogExp2()
  scene.fog = fog
  return (weather, active) => {
    fog.color.copy(weather.fog)
    fog.density = active ? weather.density : 0
  }
}
