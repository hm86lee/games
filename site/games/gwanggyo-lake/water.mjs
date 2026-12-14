import * as T from '../school-days/vendor/three.module.min.js';

// The same horizon is used for both direct and reflected views.
export function sky(scene) {
  const uniforms={
    horizon:{value:new T.Color()},skyColor:{value:new T.Color()},zenith:{value:new T.Color()},
    stars:{value:0},altitude:{value:0}
  };
  const dome=new T.Mesh(new T.SphereGeometry(260,32,24),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
    uniform vec3 horizon,skyColor,zenith;
    uniform float stars,altitude;
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      vec4 a=fract(sin(dot(i,vec2(123.4,267.1))+vec4(0.,123.4,267.1,390.5))*4396.);
      return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
    }
    void main(){
      vec3 d=normalize(dir);
      float h=max(d.y,0.);
      float sun=length(d-normalize(vec3(-.135,altitude,-1.)));
      vec3 c=mix(horizon,skyColor,smoothstep(.025,.24,h));
      c=mix(c,zenith,smoothstep(.145,.63,h));
      vec2 uv=vec2(d.x*.8+d.z*.35,d.y*6.)*8.;
      float cloud=noise(uv)*.57+noise(uv*2.2)*.27+noise(uv*5.1)*.16;
      c=mix(c,mix(horizon,vec3(1.),.28)*(1.-.75*stars),smoothstep(.54,.78,cloud)*smoothstep(.08,.3,h)*.43);
      vec2 cell=vec2(atan(d.z,d.x),asin(d.y))*95.;
      float spark=fract(sin(dot(floor(cell),vec2(53.7,17.4)))*4337.);
      c+=stars*step(.971,spark)*(1.-smoothstep(.01,.145,length(fract(cell)-.5)))*smoothstep(.025,.2,h);
      vec3 glow=mix(vec3(.65,.33,.087),vec3(.13,.16,.32),stars);
      c+=glow*(exp(-sun*6.)+exp(-sun*25.));
      c=mix(c,mix(vec3(1.,.96,.68),vec3(.84,.95,1.),stars),1.-smoothstep(.028,.030,sun));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  dome.renderOrder=-10;
  scene.add(dome);
  return dome;
}

export function lightSky(scene,dome,sun,ambient,period){
  const u=dome.material.uniforms;
  u.horizon.value.setHex(period.horizon);
  u.skyColor.value.setHex(period.sky);
  u.zenith.value.setHex(period.top);
  u.stars.value=period.stars;u.altitude.value=period.alt;
  sun.color.setHex(period.light);sun.intensity=period.power;
  ambient.color.setHex(period.stars===1?0xd0dfff:0xfff6ed);
  ambient.intensity=1.82-.29*period.stars;
  scene.fog?.color.setHex(period.horizon);
}

// Mirror the scenery in a small render target. The ribbon runs from the towers
// to the first deck in world coordinates so it stays put as the camera turns.
export function water(scene) {
  const reflection=new T.WebGLRenderTarget(512,320);
  const mirror=new T.PerspectiveCamera();
  const uniforms={
    lake:{value:reflection.texture},time:{value:0},lit:{value:0},
    shared:{value:0},people:{value:0},flash:{value:0},selected:{value:0},pulse:{value:0},
    ring:{value:new T.Vector2()},age:{value:3}
  };
  const mesh=new T.Mesh(new T.CircleGeometry(31,160), new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 pos; varying vec4 screen;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=screen=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`uniform sampler2D lake;
      uniform float time,lit,shared,people,flash,selected,pulse,age;
      uniform vec2 ring;
      varying vec3 pos; varying vec4 screen;
      float hash(vec2 p){return fract(sin(dot(p,vec2(57.4,92.7)))*42758.545);}
      float noise(vec2 p){
        vec2 i=floor(p),t=smoothstep(0.,1.,fract(p));
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
      }
      void main(){
        vec2 uv=.5+screen.xy/screen.w*.5;
        uv.y=1.-uv.y;
        vec2 p=pos.xz;
        float t=time*.56;
        float a=noise(p*vec2(.86,5.6)+vec2(-t,t*.48));
        float b=noise(p*vec2(2.,11.)+vec2(t,t*.9));
        float n=(a-.5)*.73+(b-.5)*.42;
        float r=length(p-ring)-age*1.8;
        float wave=exp(-abs(r)*3.)*cos(r*26.)*max(0.,1.-age*.45);
        float column=exp(-abs(uv.x-selected)*18.)*pulse;
        uv+=vec2(.012,.046)*(n+wave+column*sin(uv.y*110.+time*6.));
        vec3 reflected=texture2D(lake,clamp(uv,.001,.999)).rgb;
        float depth=clamp(length(pos-cameraPosition)/45.,0.,1.);
        vec3 c=mix(vec3(.018,.13,.165),vec3(.047,.094,.19),depth);
        c+=reflected*vec3(.85,.74,.67)*(.52+.42*depth);
        c+=.032*n+.028*wave;
        float path=abs(p.x-(29.-p.y)*.375-.52*sin(p.y*.46));
        float glitter=smoothstep(.61,.81,a*.56+b*.55);
        float band=exp(-path*.97)*lit;
        c+=vec3(1.,.56,.13)*(band*(.22+glitter*3.1+.38*flash)+column*(glitter+.22)+max(wave,0.)*.65);
        float reach=smoothstep(28.-shared*60.,31.-shared*60.,p.y);
        float ribbon=exp(-abs(p.x+1.3+sin(p.y*.49+t)*1.4)*.92);
        c+=vec3(.44,.86,1.)*(ribbon*reach*shared*(.2+3.5*glitter)+people*.76*glitter);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  mesh.rotation.x=-Math.PI/2;
  scene.add(mesh);
  const look=new T.Vector3();
  return {
    uniforms,
    resize(w,h) {
      const ratio=Math.min(1,740/Math.max(w,h));
      reflection.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));
    },
    reflect(renderer,camera,dome) {
      mirror.copy(camera);
      mirror.position.y*=-1;
      camera.getWorldDirection(look);
      look.y*=-1;
      mirror.lookAt(look.add(mirror.position));
      dome.position.copy(mirror.position);
      mesh.visible=false;
      renderer.setRenderTarget(reflection);
      renderer.render(scene,mirror);
      renderer.setRenderTarget(null);
      mesh.visible=true;
      dome.position.copy(camera.position);
    }
  };
}
