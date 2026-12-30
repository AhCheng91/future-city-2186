import {approachPoint,approaches} from '../../pure/landmarks.js'
import * as T from 'three'
import {point} from '../../pure/circuit.js'
import {biomes,sectionWidth,duneHeight} from '../../pure/biomes.js'
import {mulberry32} from '../../pure/prng.js'
import {model,boxes} from '../geometry.js'
import {grid,skyline,particles} from './common.js'
import {collectorSpires,gantries,heliostats,mesas,saltTowers,skiffs} from '../../pure/solarisLayout.js'

// Recessed copper slots, cooling fins and stepped shoulders share two box batches.
function collectors(props,m,bank){
  const titanium=m.surface('steel',0xffffff,8,{roughness:1.55,metalness:.66})
  const bronze=m.light(0xffffff,2.18)
  for(const [i,tower] of collectorSpires.entries()){
    const {s,lateral,height:h}=tower
    const block=(x,y,z,w,height,d,color,lit=false)=>{
      const p=point(s+z,lateral+x,y)
      props.box(lit?bronze:titanium,p.x,p.y,p.z,w,height,d,0,0,0,color)
    }
    const dark=0x33383b,alloy=0x636262,edge=0x99816a,copper=0xc58a4a
    block(0,h*.3,0,30,h*.60,33,dark)
    block(0,h*.66,0,24,h*.45,26,0x464a4b)
    block(0,h*.9,0,15,h*.20,16,dark)
    for(const sign of [-1,1]){
      // Exposed ribs flank a vertical heat exchanger on each face.
      for(let j=0;j<4;j++){
        const top=h*(.68+.072*j),x=sign*(13.6-j*2.85)
        block(x,top*.51,0,1.48,top*.98,35-j*1.2,j===0?edge:alloy)
      }
      block(0,h*.48,sign*16.6,5.1,h*.64,1.2,0x191e21)
      block(0,h*.48,sign*17.3,1.02,h*.62,.28,copper,true)
      for(let k=0;k<10;k++){
        block(0,h*(.27+.041*k),sign*17.6,6,.83,.66,edge)
      }
      block(sign*12,h*.72,0,1.15,h*.23,19,alloy)
      block(sign*12.6,h*.72,0,.31,h*.2,1.2,copper,true)
    }
    for(const [y,w,d] of [[.23,32,36],[.57,32,36],[.84,25,29]]){
      block(0,h*y,0,w,2.4,d,edge)
      block(0,h*y+.12,0,w+.15,.64,d+.14,copper,true)
    }
    const p=point(s,lateral)
    if(i%3){
      bank.pillar(p,h*.88,h*.12,11,8)
      bank.hoop(p,h*.93,10.5,.64,copper,2.3)
      bank.hoop(p,h,8.5,.72,0xd9ae78,2.6)
    }else{
      for(let j=-1;j<=1;j++)block(j*5,h*.95,0,2.2,.1*h,19,edge)
    }
  }
}

function conduits(bank){
  for(const {s,span,bottom} of gantries){
    const half=span/2
    // The lowest chord has radius 1.5 m and is seated 1.5 m above the datum.
    const chord=bottom+1.5
    const at=(j,z,top=false)=>{
      const x=j/8-1
      return point(s+z,half*x,chord+(top?6+17*(1-x*x):0))
    }
    for(const z of [-4.5,4.5]){
      const path=Array.from({length:17},(_,j)=>at(j,z,true))
      bank.tube(path,1.35)
      bank.beam(at(0,z),at(16,z),1.5)
      for(let j=0;j<16;j++){
        const k=j%2
        bank.beam(at(j+k,z),at(j+1-k,z,true),.46)
        if(!k)bank.beam(at(j,z),at(j,z,true),.33,0xb38b63,1.4)
      }
    }
    for(let j=0;j<=16;j+=2){
      bank.beam(at(j,-5.1,true),at(j,5.1,true),.92)
      bank.beam(at(j,-5.1),at(j,5.1),1.22)
    }
    for(const z of [-6.05,6.05]){
      bank.tube(Array.from({length:17},(_,j)=>at(j,z,true)),.4,0xd6a367,2.9)
      bank.beam(at(0,z),at(16,z),.55,0xd69b5f,2.9)
    }
    for(const side of [-1,1]){
      for(const z of [-4,4]){
        const top=point(s+z,side*57,94)
        bank.beam(top,point(s+z,side*16,chord+1),.41)
        bank.beam(top,point(s+z,side*35,chord+1),.36)
      }
    }
  }
}

function canyon(dunes,m){
  const stone=m.surface('sand',0xa7846a,0,{roughness:1.1,metalness:.04,side:T.DoubleSide})
  const base=stone.onBeforeCompile
  stone.customProgramCacheKey=()=>'mesa'
  stone.onBeforeCompile=shader=>{
    base(shader)
    shader.vertexShader='varying vec3 rock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rock=position;`)
    shader.fragmentShader='varying vec3 rock;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float bed=rock.y+sin(.083*rock.z+.13*rock.x)*.78+2.1*sin(rock.z*.021);
      float sediment=smoothstep(.14,.85,cos(bed*.67)+.4*cos(bed*1.75));
      float fissure=pow(.5+.5*sin(rock.z*.25+sin(rock.x*.47)+.025*bed),6.);
      outgoingLight*=mix(vec3(.69,.63,.59),vec3(1.21,1.13,1.04),sediment)*(1.-.29*fissure);
      outgoingLight+=vec3(.076,.038,.021);
      #include <opaque_fragment>`)
  }
  for(const {s,lateral,radius,height} of mesas){
    const ledges=[[0,1],[.35,.91],[.42,.84],[.44,.68],[.74,.61],[.77,.54],[.92,.52],[.94,.58],[1,.54],[1,0]]
    const geo=grid(20,ledges.length-1,(u,v)=>{
      const [y,r]=ledges[Math.round(v*(ledges.length-1))],a=2*Math.PI*u
      const eroded=radius*r*(.90+.06*Math.cos(5*a+s)+.04*Math.sin(8*a+v*4))
      const h=height*y+1.7*Math.sin(4*a+s)*r
      return point(s+eroded*Math.sin(a)*1.36,lateral+eroded*Math.cos(a),h)
    })
    dunes.add(stone,geo)
  }
}

function saltField(main){
  for(const {s,lateral,height:h} of saltTowers){
    const p=point(s,lateral)
    main.pillar(p,0,h,9,3.2,null,1,7)
    main.pillar(p,h-18,16,5,10)
    main.pillar(p,h-3,5,9,8,0xe8be8a,3.4)
    main.pillar(p,h,67,.95,.08,0xecc18f,3)
    main.hoop(p,h-17,5,.52,0xbe905d,1.9)
  }
}

function patrol(root,m){
  const proto=new T.Group(),hull=model(proto),nav=m.light(0xffffff)
  const metal=m.surface('steel',0x867f77,0,{metalness:.72,roughness:1.12})
  hull.bar(metal,0,0,0,2.9,1.2,7)
  hull.bar(metal,0,.65,.2,1.9,.7,3.4)
  for(const side of [-1,1]){
    hull.bar(metal,side*2.8,0,0,3.1,.29,4.4,side*.16)
    hull.bar(metal,side*4.2,.25,0,.71,.68,6.4)
    hull.bar(nav,side*4.2,.25,-3.3,.66,.47,.39)
    hull.bar(nav,side*4.2,.25,3.3,.66,.47,.39)
  }
  hull.finish()
  const meshes=proto.children.map(({geometry,material})=>{
    const mesh=new T.InstancedMesh(geometry,material,skiffs.length)
    mesh.frustumCulled=false
    root.add(mesh)
    return mesh
  })
  const o=new T.Object3D(),light=new T.Color(),p={}
  return t=>{
    skiffs.forEach(({s,lateral,alt},i)=>{
      const phase=t*.35+i*1.7
      point(s+Math.sin(t*.074+i*.12)*48,lateral+Math.sin(phase)*1.35,alt+1.9*Math.sin(phase*.73),p)
      o.position.copy(p);o.rotation.set(.048*Math.sin(phase),p.yaw+.17*Math.cos(phase),.13*Math.cos(phase))
      o.updateMatrix()
      for(const mesh of meshes)mesh.setMatrixAt(i,o.matrix)
      meshes[1].setColorAt(i,light.set(i%2?0x83bdc6:0xd9a269).multiplyScalar(1.7+.78*Math.sin(phase*4)))
    })
    for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true
    meshes[1].instanceColor.needsUpdate=true
  }
}

function sandVeils(root,b,rand){
  const time={value:0}
  const veils=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{time},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`uniform float time;varying vec2 v;varying float seed,fade;
      void main(){
        v=uv;seed=float(gl_InstanceID);
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        p.x+=9.*sin(time*.21+seed)+v.y*6.;
        fade=smoothstep(16.,61.,-p.z)*(1.-smoothstep(175.,440.,-p.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float time;varying vec2 v;varying float seed,fade;
      void main(){
        float phase=time*.38+seed*5.;
        float f=v.x+.048*sin(v.y*5.+phase);
        float plume=exp(-abs(f-.5)*7.)*(.62+.38*sin(phase+15.*f+2.*v.y));
        float a=1.-smoothstep(.12,.5,length(v-.5));
        gl_FragColor=vec4(.76,.47,.25,.23*fade*plume*a);
      }`
  }),34)
  const o=new T.Object3D()
  for(let i=0;i<veils.count;i++){
    o.position.copy(point(b.start+34+i*32,(i%2?-1:1)*(22+rand()*49),17+rand()*10))
    o.scale.set(42+rand()*52,32+rand()*42,1);o.updateMatrix()
    veils.setMatrixAt(i,o.matrix)
  }
  root.add(veils)
  return t=>{time.value=t}
}

export function solaris(root,far,layout,m){
  const b=biomes[2],rand=mulberry32(744)
  const gold=0xc58a4a,ivory=0xe3d2b2
  const main=skyline(far,m,0xb18460)
  for(const l of layout.landmarks.filter(l=>l.biome===b.id)){
    const {s,lateral,height:h}=l,p=point(s,lateral)
    if(l.kind==='obelisk'){
      const r=34
      main.pillar(p,0,h,r,.6,null,1,4)
      main.pillar(p,0,42,r,24,null,1,8)
      for(let i=0;i<4;i++){
        const a=Math.PI*i/2
        main.beam({x:p.x+Math.cos(a)*r,y:1,z:p.z+Math.sin(a)*r},point(s,lateral,h),1.24,gold,3)
      }
      for(let i=0;i<9;i++){
        const y=h*(.04+i*.086)
        main.pillar(p,y,1.8,r*(1-y/h)+1,r*(1-y/h)+1,ivory,2.9,4)
      }
    }else{
      main.pillar(p,0,h*.84,11,4.5)
      main.pillar(p,h*.84,h*.16,7,20)
      main.hoop(p,h,20,2.8,ivory,4)
      for(let y=12;y<h*.85;y+=17)main.hoop(p,y,11-y*.037,.86,gold,3.4)
    }
    main.pillar(p,h,138,1.2,.1,gold,8)
    main.add(new T.SphereGeometry(6,10,6).translate(p.x,h,p.z),ivory,7)
  }
  for(const [lat,h] of approaches.solaris){
    const p=approachPoint(b.start,lat)
    main.pillar(p,0,h,34,.7,null,1,4)
    main.pillar(p,h,108,1.2,.2,gold,7)
    for(const k of [-1,1])main.beam(approachPoint(b.start,lat+k*26),approachPoint(b.start,lat,h),1.4,gold,3.4)
  }
  saltField(main)
  main.finish()
  const dunes=model(root),bank=skyline(root,m,0x58534d)
  const sand=m.surface('sand',0xc99b65,0,{emissive:0xa17145,emissiveIntensity:.11,roughness:.96,metalness:.07,normalScale:new T.Vector2(.46,.46)})
  const shade=m.surface('sand',0xb4835b,0,{emissive:0x956744,emissiveIntensity:.09,roughness:.94,metalness:.1})
  // Bake the collector silhouette on the dunes into a compact shadow field.
  const W=128,H=512,shadeData=new Uint8Array(W*H)
  const shadow=new T.DataTexture(shadeData,W,H,T.RedFormat)
  shadow.magFilter=shadow.minFilter=T.LinearFilter
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const s=b.start+(j+.5)/H*(b.end-b.start),x=((i+.5)/W-.5)*320
    let shade=0
    for(const t of collectorSpires){
      const d=t.s-s
      if(d< -27||d>t.height*1.28)continue
      const edge=Math.abs(x-t.lateral-.63*Math.max(d,0))
      const v=1-T.MathUtils.smoothstep(edge,12,25)
      shade=Math.max(shade,v*(1-T.MathUtils.smoothstep(d,t.height*.77,t.height*1.28))*T.MathUtils.smoothstep(d,-27,-5))
    }
    for(const g of gantries){
      const d=g.s-s
      if(Math.abs(x-.63*d)<58)shade=Math.max(shade,.55*(1-T.MathUtils.smoothstep(Math.abs(d-62),4,15)))
    }
    shadeData[i+j*W]=Math.round(255*shade)
  }
  shadow.needsUpdate=true
  const original=sand.onBeforeCompile
  sand.customProgramCacheKey=()=>'ripples'
  sand.onBeforeCompile=shader=>{
    original(shader)
    shader.uniforms.duneShadow={value:shadow}
    shader.vertexShader='varying vec3 dune;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      dune=position;`)
    shader.fragmentShader='uniform sampler2D duneShadow;varying vec3 dune;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float dist=length(cameraPosition-dune);
      float grain=sin(9.*dune.x+3.*dune.z+3.*sin(dune.z*.76+dune.x*.36));
      float shade=.5+.5*sin(dune.z*.12+dune.x*.28+sin(dune.x*.31));
      outgoingLight*=.78+.29*shade+.11*grain*(1.-smoothstep(16.,108.,dist));
      outgoingLight+=vec3(.11,.071,.042)*smoothstep(1.,12.,dune.y);
      float occlusion=texture2D(duneShadow,vec2((660.-dune.x)/320.+.5,dune.z/1150.+.5)).r;
      outgoingLight*=mix(vec3(1.),vec3(.48,.54,.64),occlusion);
      #include <opaque_fragment>`)
  }
  for(const side of [-1,1]){
    const geo=grid(148,14,(u,v)=>{
      const s=b.start+(b.end-b.start)*u,d=(side>0?1-v:v)**1.42*138
      return point(s,side*(sectionWidth(s)+d),duneHeight(s,d)+rand()*.44*Math.min(1,d/52))
    })
    const uv=geo.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*62,uv.getY(i)*8)
    dunes.add(sand,geo)
    dunes.add(shade,grid(88,6,(u,v)=>{
      const s=b.start+(b.end-b.start)*u,d=(side>0?1-v:v)*186
      return point(s,side*(133+d),-9+Math.min(1,d/82)*(48+21*Math.sin(s*.034+d*.04)+rand()*18))
    }))
    const path=Array.from({length:96},(_,i)=>{
      const s=b.start+i*(b.end-b.start)/95
      return point(s,side*sectionWidth(s),1)
    })
    bank.tube(path,.42,gold,2.6)
  }
  const props=boxes(root),anchors=[]
  collectors(props,m,bank)
  conduits(bank)
  canyon(dunes,m)
  dunes.finish();bank.finish()
  for(const {s,lateral,y,side} of heliostats){
    const p=point(s,lateral)
    props.box(m.champagne,p.x,y*.5,p.z,.87,y,.87)
    props.box(m.alloy,p.x,y,p.z,12,.62,.8,0,side*.27)
    anchors.push({p,y,side})
  }
  props.build()
  const mirror=m.surface('steel',0xc0d3d9,0,{metalness:.95,roughness:.18,emissive:0x446b7a,emissiveIntensity:.75,normalScale:new T.Vector2(.08,.08),side:T.DoubleSide})
  const panelBase=mirror.onBeforeCompile
  mirror.customProgramCacheKey=()=>'heliostat'
  mirror.onBeforeCompile=shader=>{
    panelBase(shader)
    shader.vertexShader='varying vec2 tile;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      tile=uv;`)
    shader.fragmentShader='varying vec2 tile;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 seam=abs(fract(tile*vec2(4.,2.)+.5)-.5);
      float glass=smoothstep(.004,.028,min(seam.x,seam.y));
      outgoingLight*=mix(.27,1.,glass);
      outgoingLight+=vec3(.23,.27,.3)*smoothstep(.21,.91,tile.y)*glass;
      #include <opaque_fragment>`)
  }
  const panel=new T.InstancedMesh(new T.BoxGeometry(12,7,.38),mirror,anchors.length)
  const rim=new T.InstancedMesh(new T.BoxGeometry(12.5,7.5,.19),m.light(0xe3d2b2,1.7),anchors.length)
  root.add(panel,rim)
  const o=new T.Object3D(),dust=particles(root,b,0xcfa476,458,82)
  const fly=patrol(root,m),veil=sandVeils(root,b,rand)
  return (w,t)=>{
    if(!root.visible)return
    dust(t);fly(t);veil(t)
    anchors.forEach(({p,y,side},i)=>{
      o.position.set(p.x,y,p.z)
      o.rotation.set(.54+.18*Math.sin(i*.79+t*.1),side*.31+Math.PI+.19*Math.sin(i*13.2),0,'YXZ')
      o.updateMatrix();panel.setMatrixAt(i,o.matrix);rim.setMatrixAt(i,o.matrix)
    })
    panel.instanceMatrix.needsUpdate=rim.instanceMatrix.needsUpdate=true
  }
}
