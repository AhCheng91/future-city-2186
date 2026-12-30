import * as T from 'three'
import { model } from './geometry.js'
import { canvas, texture } from './textures.js'

export function hoverCar(scene,m) {
  const root=new T.Group()
  root.scale.set(.90,.97,.89)
  scene.add(root)
  const {bar,band,finish}=model(root)
  function paint(tint, r, metal=1) {
    return m.surface('steel',tint,0,{side:T.DoubleSide,roughness:r,metalness:metal,normalScale:new T.Vector2(.32,.32)})
  }
  const skin=paint(0x86a8c4,.62), trim=paint(0xe5efff,.68), rubber=paint(0x111722,1.65,.18)
  const carbon=paint(0x1b2938,1.2,.75), crystal=m.surface('steel',0x1b3551,0,{
    side:T.DoubleSide,metalness:.63,roughness:.34,clearcoat:1,clearcoatRoughness:.075,
    normalScale:new T.Vector2(.13,.13),
  }), bronze=paint(0xc18c59,.66)
  const rim={value:new T.Color(0)}
  for(const mat of [skin,trim,rubber,carbon,crystal,bronze])m.rimLight(mat,rim)
  const rear=m.light(0xe34f37,2.45), core=m.light(0x86d7e0,5), main=m.light(0xb3d6e5,3.2)
  const amber=m.light(0xd38d4a,2.4)
  for(const mat of [rear,core,main,amber]) mat.side=T.DoubleSide

  // Each transverse profile consists of [x,y] points at a given z station.
  // Running a strip through corresponding points keeps the shoulder faceted.
  function shell(profiles,materials) {
    for(let i=0;i<materials.length;i++){
      const strip=profiles.map(([z,...row])=>[[...row[i],z],[...row[i+1],z]])
      band(materials[i],strip)
    }
  }
  for(const s of [-1,1]){
    const body=[
      [-2.63,[0,-.04],[.52,-.065],[.86,-.19],[.85,-.29],[.61,-.42],[0,-.43]],
      [-2.21,[0,.09],[.68,.085],[1.19,-.05],[1.22,-.3],[.88,-.48],[0,-.5]],
      [-1.29,[0,.21],[.84,.15],[1.37,.04],[1.27,-.33],[1.12,-.51],[0,-.51]],
      [ .24,[0,.21],[.92,.18],[1.26,.11],[1.32,-.34],[1.11,-.52],[0,-.52]],
      [1.44,[0,.25],[.96,.22],[1.44,.17],[1.48,-.32],[1.05,-.53],[0,-.53]],
      [2.19,[0,.21],[.78,.17],[1.42,.12],[1.44,-.3],[1.15,-.5],[0,-.5]],
    ]
    function half(list,mats) {
      shell(list.map(([z,...r])=>[z,...r.map(([x,y])=>[s*x,y])]),mats)
    }
    half(body,[skin,skin,carbon,rubber,carbon])
    band(carbon,body[0].slice(1).map(([x,y])=>[[0,y,-2.63],[s*x,y,-2.63]]))
    // Panoramic glazing and polished roof rails.
    half([
      [-1.38,[0,.215],[.40,.21],[.46,.204],[.71,.157]],
      [-.44,[0,.708],[.51,.676],[.55,.668],[.89,.182]],
      [ .23,[0,.806],[.53,.78],[.58,.755],[.91,.191]],
      [ .63,[0,.77],[.56,.736],[.61,.71],[.94,.215]],
      [1.46,[0,.41],[.62,.398],[.69,.394],[.97,.232]],
      [1.68,[0,.238],[.65,.235],[.71,.23],[1.01,.201]],
    ],[crystal,trim,crystal])
    half([
      [-.18,[0,.778],[.56,.74],[.58,.72]],
      [.24,[0,.82],[.54,.791],[.592,.77]],
      [.6,[0,.791],[.562,.755],[.61,.72]]
    ],[carbon,skin])
    // Rear glass demister bars and the brake light under the canopy lip.
    for(let i=0;i<6;i++){
      const z=.8+i*.117, y=.77-(z-.63)*.434
      bar(carbon,.264*s,y-.006,z,.522,.009,.014,-.039*s)
    }
    bar(rear,.244*s,.755,.706,.47,.026,.032,-.039*s)
    // Floating twin nacelles, separated by a dark intake channel.
    half([
      [-2.4,[.79,-.03],[1.03,-.04],[1.12,-.14],[1.14,-.25],[1.09,-.36],[.82,-.37]],
      [-1.83,[1.01,.12],[1.25,.15],[1.39,.04],[1.42,-.18],[1.35,-.37],[1.04,-.41]],
      [-.72,[1.12,.159],[1.29,.188],[1.43,.071],[1.44,-.18],[1.33,-.41],[1.02,-.42]],
      [.09,[1.06,.17],[1.33,.187],[1.41,.122],[1.43,-.18],[1.36,-.42],[1.06,-.44]],
      [1.06,[.91,.269],[1.44,.362],[1.57,.237],[1.65,-.24],[1.52,-.44],[1.12,-.47]],
      [2.31,[.87,.222],[1.56,.305],[1.69,.16],[1.67,-.34],[1.49,-.47],[1.03,-.47]]
    ],[skin,trim,skin,carbon,rubber])
    half([
      [-2.25,[.83,-.375],[1.2,-.365],[1.19,-.41]],
      [-1.18,[1.14,-.39],[1.5,-.39],[1.48,-.47]],
      [.45,[1.19,-.39],[1.55,-.37],[1.53,-.46]],
      [2.3,[1.14,-.425],[1.71,-.38],[1.64,-.49]]
    ],[carbon,trim])
    half([
      [-2.05,[.99,.052],[1.04,.069]],
      [-1.37,[1.06,.179],[1.1,.18]],
      [-.26,[1.11,.182],[1.16,.192]],
      [.6,[1.08,.234],[1.13,.243]],
      [1.52,[.975,.275],[1.04,.286]],
      [2.31,[.96,.242],[1.03,.25]]
    ],[bronze])
    for(let k=0;k<5;k++) bar(carbon,s*1.275,.33-k*.006,1.42+k*.126,.37,.037,.075,.12*s)
    bar(carbon,s*1.421,-.099,-.13,.062,.235,1.24,0,-s*.025)
    bar(main,s*1.46,-.203,-.14,.032,.022,1.56)
    bar(bronze,s*1.49,-.32,-.21,.024,.042,1.75)
    bar(trim,s*1.03,.325,-.61,.49,.052,.126,.24*s)
    bar(carbon,s*1.243,.393,-.6,.32,.105,.207,0,.28*s)
    bar(main,s*1.252,.393,-.708,.28,.03,.027,0,.28*s)
    // Razor headlamps, front splitter and hood vents.
    for(let j=0;j<2;j++){
      band(main,[[[s*.32,-.085-j*.065,-2.65],[s*.34,-.119-j*.065,-2.65]],
        [[s*.88,-.103-j*.061,-2.574],[s*.88,-.14-j*.061,-2.574]],
        [[s*1.29,.015-j*.079,-2.09],[s*1.31,-.035-j*.079,-2.09]]])
    }
    bar(carbon,s*.54,-.359,-2.58,1.03,.12,.25,0,-.09*s)
    bar(main,s*.545,-.418,-2.659,.78,.023,.127)
    for(let i=0;i<4;i++) bar(carbon,s*.656,.139+i*.012,-1.93+i*.088,.338,.026,.05,0,-.18*s)
    // Rear diffuser, shrouds with fins and hot exhaust cores.
    bar(rubber,s*.79,-.088,2.245,1.57,.521,.19)
    bar(carbon,s*1.18,-.135,2.29,.93,.53,.23,.068*s)
    bar(trim,s*1.18,-.123,2.41,.91,.346,.052,.068*s)
    bar(rubber,s*1.18,-.128,2.454,.855,.301,.11,.068*s)
    for(let i=0;i<3;i++) bar(core,s*1.18,-.197+i*.078,2.511,.706+i*.041,.039,.021,.068*s)
    for(let i=0;i<6;i++) bar(carbon,s*(.8+i*.149),-.126,2.526,.019,.279,.052,-.22*s)
    for(let i=0;i<5;i++) bar(carbon,s*(.17+i*.268),-.412,2.267,.052,.225,.396,.21*s)
    bar(trim,s*1.31,-.419,2.388,.66,.039,.102,.07*s)
    bar(rear,s*.442,.096,2.365,.9,.048,.057)
    bar(rear,s*1.192,.156,2.406,.975,.072,.069,.129*s)
    for(let i=0;i<6;i++) bar(rear,s*(1.12+i*.091),.081+i*.01,2.41,.06,.044,.047,-s*.21)
    bar(rear,s*1.662,.131,2.12,.04,.05,.55,0,s*.082)
    bar(carbon,s*1.432,.295,2.116,.072,.295,.255)
    bar(skin,s*1.32,.431,2.074,.696,.06,.274,.076*s,-.14*s)
    bar(amber,s*1.612,.45,2.219,.166,.038,.032)
  }
  for(let i=0;i<5;i++) bar(carbon,0,.28-i*.006,1.718+i*.1,1.48,.037,.058)
  bar(amber,0,.137,-1.995,.081,.028,.189)
  bar(core,0,-.521,.4,2.27,.025,3.07)
  bar(rubber,0,-.125,2.36,1.24,.303,.081)
  const ctx=canvas(384,96)
  ctx.fillStyle='#091523';ctx.fillRect(0,0,384,96)
  ctx.fillStyle='#edfaff';ctx.font='italic 900 84px sans-serif'
  ctx.textAlign='center';ctx.fillText('2 1 8 6',192,79)
  const plate=new T.MeshBasicMaterial({map:texture(ctx)})
  band(plate,[[[-.445,-.226,2.41],[.445,-.226,2.41]],[[-.445,-.013,2.41],[.445,-.013,2.41]]])
  finish()
  const engine=afterburners()
  root.add(engine)
  return {root,update(car,t,burn,color,rimFlash){
    rim.value.set(color).multiplyScalar(rimFlash*2.25)
    root.position.set(car.x,car.y,car.z)
    root.rotation.set(car.pitch,car.yaw,car.roll,'YXZ')
    engine.visible=burn.level>0
    const u=engine.material.uniforms
    for(const k in burn)u[k].value=burn[k]
    u.t.value=t
    core.color.set(0x86d7e0).multiplyScalar(3.2+burn.level*7.5)
  }}
}

// One batch for both nozzles. A camera-facing axial section resolves the
// Mach diamonds inside each elliptical, tapering heat shell at grazing angles.
function afterburners(){
  const geo=new T.BufferGeometry(),verts=[],uv=[],indices=[]
  const radial=20,rows=12
  for(const side of [-1,1])for(const shell of [0,1]){
    const cols=shell?radial:1
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const a=j/cols*Math.PI*2,k=verts.length/3
      verts.push(shell?Math.cos(a):j*2-1,shell?Math.sin(a):0,i/rows)
      uv.push(side,shell)
      if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    defines:{JET_LENGTH:2.3},
    uniforms:{level:{value:0},lengthScale:{value:1},glow:{value:0},core:{value:0},diamondEnergy:{value:0},t:{value:0}},
    vertexShader:`
      uniform float lengthScale,level;
      varying vec4 jet;
      varying float lowerEdge;
      void main(){
        float u=position.z;
        vec3 origin=vec3(uv.x*1.18,-.15,2.515);
        vec3 ray=(modelViewMatrix*vec4(origin,1.)).xyz;
        mat3 basis=mat3(modelViewMatrix);
        vec2 across=(transpose(basis)*cross(ray,basis[2])).xy;
        across=length(across)>.0001?normalize(across):vec2(1.,0.);
        float width=(.62+.30*level)*pow(1.-u,1.12);
        vec2 offset=mix(across*position.x,position.xy*vec2(1.,.64),uv.y);
        vec3 p=origin+vec3(offset*width,JET_LENGTH*lengthScale*u);
        jet=vec4(dot(offset,across),u,uv);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        lowerEdge=gl_Position.w+gl_Position.y;
      }`,
    fragmentShader:`
      uniform float t,level,lengthScale,glow,core,diamondEnergy;
      varying vec4 jet;
      varying float lowerEdge;
      void main(){
        float u=jet.y,z=u*JET_LENGTH*lengthScale;
        float clock=t+jet.z*.043;
        float r2=jet.x*jet.x;
        float fade=(1.-smoothstep(.55,1.,u))*(1.-.38*u);
        // Let a cruise plume die away before a tight framing clips the tip.
        float hot=step(2.,lengthScale);
        fade*=mix(smoothstep(.025,.17,lowerEdge*gl_FragCoord.w),1.,hot);
        if(jet.w>.5){
          gl_FragColor=vec4(.08,.31,1.,glow*fade*.043*exp(-4.*r2));
          return;
        }
        // Axial distance to the nearest moving compression disc. Its faint
        // elliptical rim and hot centre sit inside a continuous gas envelope.
        float phase=z*mix(1.06,1.38,hot)-clock*(1.5+level*1.7)-.36*(1.-hot);
        float dz=fract(phase+.5)-.5;
        float disc=9.*r2+100.*dz*dz/(1.-.84*u);
        float diamond=exp(-disc)+.32*exp(-7.*(disc-1.4)*(disc-1.4));
        float flicker=.94+.14*sin(97.*clock-z*11.)+.09*sin(143.*clock+z*7.);
        float x=jet.x+.012*sin(52.*clock-z*8.)+.008*sin(75.*clock+z*17.);
        float filament=exp(-x*x*625.)*flicker;
        float gas=hot*level*exp(-8.*r2)*(.8+.2*sin(z*2.1-clock*4.));
        vec3 col=vec3(.048,.045,.68)*exp(-5.5*r2)*glow
                +vec3(.014,.32,1.65)*exp(-12.*r2)*core
                +vec3(.36,.82,1.55)*gas
                +vec3(1.35,2.,2.5)*filament*core
                +vec3(1.8,3.1,4.6)*diamond*diamondEnergy;
        gl_FragColor=vec4(col,fade);
      }`
  })
  material.forceSinglePass=true
  const jets=new T.Mesh(geo,material)
  jets.frustumCulled=false
  return jets
}
