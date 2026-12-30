import * as T from 'three'

const vertexShader=`
  varying vec2 v;
  void main(){ v=uv;gl_Position=vec4(position.xy,0.,1.); }
`
const coc=`
  uniform sampler2D depth;
  uniform float focus,aperture;
  uniform vec2 clipRange;
  float circle(vec2 uv) {
    float z=texture2D(depth,uv).r;
    float inverseD=mix(1./clipRange.x,1./clipRange.y,z);
    float delta=abs(1.-focus*inverseD);
    return smoothstep(.30,.95,delta)*aperture;
  }
`

export function dof(renderer,camera) {
  const scene=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const hdr=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  const buffer=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const blur=buffer(),bright=buffer(),glow=buffer()
  const u={
    source:{value:hdr.texture}, depth:{value:hdr.depthTexture}, soft:{value:blur.texture},
    lights:{value:bright.texture}, bloom:{value:glow.texture},focus:{value:11},
    clipRange:{value:new T.Vector2(camera.near,camera.far)},
    aperture:{value:1}, pixels:{value:new T.Vector2()}, radius:{value:2},
    taps:{value:12}, enabled:{value:true},
    speedFx:{value:0},clock:{value:0},
  }
  function pass(shader,output=false){
    return new T.ShaderMaterial({
      uniforms:u,vertexShader,depthTest:false,depthWrite:false,toneMapped:output,
      fragmentShader:'varying vec2 v; uniform vec2 pixels; uniform sampler2D source;\n'+shader,
    })
  }
  const bokeh=pass(`
    ${coc}
    uniform int taps;
    uniform float radius;
    void main(){
      float size=circle(v);
      vec3 c=texture2D(source,v).rgb;
      vec2 dir=vec2(1.,0.);
      float weight=1.;
      for(int i=0;i<20;i++){
        if(i>=taps) break;
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        float rho=sqrt((float(i)+.5)/float(taps));
        vec2 uv=v+dir*rho*pixels*radius*size;
        vec3 sampleColor=texture2D(source,uv).rgb;
        float w=smoothstep(-.18,.06,circle(uv)-size*rho);
        c+=sampleColor*w;
        weight+=w;
      }
      gl_FragColor=vec4(c/weight,1.);
    }`)
  const highlights=pass(`
    void main(){
      vec3 c=vec3(0.);
      for(int i=0;i<4;i++){
        vec2 p=vec2(float(i%2),float(i/2))*2.-1.;
        vec3 s=texture2D(source,v+pixels*p).rgb;
        c+=s*smoothstep(.9,2.4,max(max(s.r,s.g),s.b));
      }
      gl_FragColor=vec4(min(c*.25,vec3(6.)),1.);
    }`)
  const diffuse=pass(`
    uniform sampler2D lights;
    void main(){
      vec3 c=vec3(0.);
      for(int i=-2;i<=2;i++){
        for(int j=-2;j<=2;j++){
          vec2 p=vec2(float(i),float(j));
          c+=texture2D(lights,v+p*pixels*5.5).rgb*exp(-.35*dot(p,p));
        }
      }
      gl_FragColor=vec4(c*.119,1.);
    }`)
  const composite=pass(`
    ${coc}
    uniform sampler2D soft,bloom;
    uniform bool enabled;
    uniform float speedFx,clock;
    float hash(float k){
      k=fract(k*.1031);
      k*=k+33.33;
      return fract(k*(k+k));
    }
    float rays(float angle,float r,float count,float rate){
      float x=angle*count,id=floor(x),v=hash(id+31.);
      float d=abs(fract(x)-.5);
      float width=.042+.046*hash(id);
      float band=1.-smoothstep(0.,width,d);
      float wave=fract(log(1.+r)*.93-clock*rate*(.65+.53*v)+hash(id-11.));
      return band*smoothstep(.42,.98,v)*smoothstep(.06,.58,wave)*(1.-smoothstep(.58,.9,wave));
    }

    void main(){
      vec3 color=texture2D(source,v).rgb;
      if(enabled) color=mix(color,texture2D(soft,v).rgb,clamp(circle(v)*.72,0.,1.));
      color+=texture2D(bloom,v).rgb*.35;
      vec2 p=v-.5;
      color*=1.-.67*dot(p,p);
      color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,.96);
      if(speedFx>.001&&dot(p,p)>.0196){
        vec2 q=2.*p;
        float r=length(q);
        float mask=smoothstep(.28,.86,r);
        // Equal angles in screen pixels, including on portrait displays.
        vec2 screen=p/pixels;
        float angle=atan(screen.y,screen.x)*.15915494+.5;
        float streak=rays(angle,r,168.,.86)+.48*rays(fract(angle+.19),r,264.,1.24);
        streak*=smoothstep(.28,1.22,r);
        float edge=smoothstep(.56,1.1,max(abs(q.x),abs(q.y)))*speedFx*speedFx;
        vec3 trail=texture2D(source,.5+p*.967).rgb;
        color=mix(color,trail*vec3(.57,.82,1.),edge*.29);
        color+=vec3(.35,.80,1.)*(.067*edge+streak*mask*speedFx*(.16+.56*speedFx));
      }
      color=max(color,vec3(0.));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      gl_FragColor.rgb=smoothstep(vec3(-.09),vec3(1.08),gl_FragColor.rgb)*.77+gl_FragColor.rgb*.23;
      #include <colorspace_fragment>
    }`,true)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),composite)
  quad.frustumCulled=false; scene.add(quad)
  function size(rt,w,h,k){rt.setSize(Math.max(1,Math.floor(w*k)),Math.max(1,Math.floor(h*k)))}
  function resize(w,h,tier){
    if(hdr.samples!==tier.msaa){hdr.dispose();hdr.samples=tier.msaa}
    size(hdr,w,h,1)
    size(blur,w,h,tier.dof)
    size(bright,w,h,.25)
    size(glow,w,h,.25)
    u.taps.value=tier.taps
    u.pixels.value.set(1/w,1/h)
    u.radius.value=h*.0021
  }
  function run(material,target){
    quad.material=material
    renderer.setRenderTarget(target)
    renderer.render(scene,ortho)
  }
  function render(world, active, focus, speed, orbit, clock, speedFx){
    u.clock.value=clock
    u.speedFx.value=orbit?0:speedFx
    u.focus.value=focus
    u.enabled.value=active
    u.aperture.value=orbit ? 2.15 : 1-.79*speed/120
    renderer.setRenderTarget(hdr)
    renderer.render(world,camera)
    if(active)run(bokeh,blur)
    run(highlights,bright);run(diffuse,glow);run(composite,null)
  }
  return {render,resize}
}
