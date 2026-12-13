import * as T from '../school-days/vendor/three.module.min.js';
import {GLTFLoader} from '../school-days/vendor/loaders/GLTFLoader.js';
import {angle,deck,places,point,clamp,delta} from './walk.mjs';
import {coats} from './together.mjs';
import {glow,park,shadow} from './park.mjs';
import {sky,water} from './water.mjs';

function duck(scene,baby) {
  const root=new T.Group(), head=new T.Group();
  scene.add(root);
  root.add(head);
  head.position.set(0,.31,.17);
  const sphere=new T.SphereGeometry(1,12,9);
  function oval(parent,c,x,y,z,w,h,d){
    const m=new T.Mesh(sphere,new T.MeshLambertMaterial({color:c}));
    m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);
  }
  oval(root,baby?0xffc946:0xe5cda6,0,.091,0,.215,.2,.38);
  oval(head,baby?0xffda52:0x185447,0,.052,.04,.17,.174,.17);
  oval(head,0xff9327,0,.026,.208,.11,.042,.145);
  for(const s of [-1,1]){
    oval(head,0x231828,s*.112,.09,.162,.025,.025,.025);
    oval(root,baby?0xe89022:0x92654d,s*.152,.14,-.07,.083,.109,.26);
  }
  root.scale.setScalar(baby?.74:1.22);
  const wake=new T.Mesh(new T.RingGeometry(.97,1,44),new T.MeshBasicMaterial({color:0xffdfa6,transparent:true,opacity:.54}));
  wake.rotation.x=-Math.PI/2;
  wake.position.y=.018;
  root.add(wake);
  return {root,head,wake};
}

function courier(scene,model,color){
  const actor=new T.Group(),avatar=model.clone(),parts={};
  actor.add(avatar);
  scene.add(actor);
  avatar.scale.x=-1;
  const dyed=new Map();
  avatar.traverse(p=>{
    if(p.name)parts[p.name]=p;
    if(!color||!p.isMesh)return;
    const hex=p.material.color.getHex();
    if(![0xffb82d,0xffca44,0xdf7d18].includes(hex))return;
    if(!dyed.has(hex)){
      const mat=p.material.clone();
      mat.color.set(color).multiplyScalar(hex===0xdf7d18?.53:1);
      dyed.set(hex,mat);
    }
    p.material=dyed.get(hex);
  });
  const shade=shadow(actor,1.86,1.25);
  const lamp=glow(parts.Lantern,0,-.29,-.13,.97,0xffa23d);
  let pin;
  if(color){
    pin=new T.Mesh(new T.OctahedronGeometry(.115),new T.MeshBasicMaterial({color}));
    actor.add(pin);
  }
  let step=0,amount=0;
  function pose(dt,time,walking,seated,wave){
    step+=walking?dt*10:0;
    amount=T.MathUtils.damp(amount,walking?1:0,18,dt);
    const gait=Math.sin(step)*amount;
    avatar.position.y=seated?0:Math.abs(gait)*.049;
    shade.visible=!seated;
    parts.Head.rotation.y=Math.sin(time*1.2)*.043;
    parts.Torso.rotation.x=.025*Math.sin(time*1.75)+amount*.09;
    parts.Bag.rotation.x=.12*gait;
    for(const side of ['Left','Right']){
      const dir=side==='Right'?1:-1;
      parts[side+'Leg'].rotation.x=seated?-1.48:gait*dir*.55;
      parts[side+'Shin'].rotation.x=seated?1.52:amount*Math.max(0,-dir*Math.cos(step))*.59;
      parts[side+'Arm'].rotation.x=seated?-.8:-dir*gait*.34;
    }
    parts.LeftArm.rotation.z=wave? -2.3+Math.sin(wave*12)*.34:-.37;
    parts.Lantern.position.z=seated?.31:.08+gait*.131;
    parts.Lantern.position.y=seated?.736:.575;
    parts.Lantern.rotation.x=-gait*.17;
    if(pin){
      pin.position.y=2.07+.04*Math.sin(time*2);
      pin.rotation.y=time;
      pin.scale.setScalar(wave?1.65:1);
    }
  }
  return {actor,lamp,pose};
}

export async function makeScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(51,1,.1,380);
  scene.fog=new T.FogExp2(0xe59b93,.0083);
  scene.add(new T.HemisphereLight(0xfff2e8,0xbd91ab,1.75));
  const sun=new T.DirectionalLight(0xffd0a0,2.02);
  sun.position.set(-12,15,4);
  scene.add(sun);
  const dome=sky(scene), lake=water(scene), {markers,walk}=park(scene);
  // Clip intervening scenery only. A large camera near plane would also
  // cut a hole through the deck at the bottom of portrait screens.
  const cutoff=new T.Plane(),forward=new T.Vector3();
  renderer.localClippingEnabled=true;
  scene.traverse(item=>{
    if(item.isInstancedMesh || item.isSprite ||
       (item.isMesh && ['BoxGeometry','PlaneGeometry'].includes(item.geometry.type))) {
      item.material.clippingPlanes=[cutoff];
    }
  });
  const u=lake.uniforms;
  const {scene:model}=await new GLTFLoader().loadAsync('./courier.glb');
  const {actor,lamp,pose}=courier(scene,model);
  const guests=new Map();
  const pool=shadow(actor,2,1.6);
  pool.material.color.setHex(0xff8c18);
  pool.material.blending=T.AdditiveBlending;
  pool.position.x=-.46;
  const ducks=Array.from({length:7},(_,i)=>duck(scene,i!==0 && i!==4));
  const target=new T.Vector3(),ray=new T.Raycaster();
  const goal=new T.Mesh(new T.RingGeometry(.33,.39,44),new T.MeshBasicMaterial({color:0xffdf91}));
  goal.rotation.x=-Math.PI/2;
  scene.add(goal);
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.7,Math.sqrt(2300000/(w*h))));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=camera.aspect<.82?66:57;
    lake.resize(w,h);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize',resize);
  function floor(x,y){
    ray.setFromCamera({x:2*x/canvas.clientWidth-1,y:1-2*y/canvas.clientHeight},camera);
    const hit=ray.intersectObject(walk)[0];
    if(!hit)return;
    return point(angle(hit.point),clamp(Math.hypot(hit.point.x,hit.point.z),29.8,34.22));
  }
  let time=0,flash=0,wave=0,age=3,lastMirror=-1,lit=0;
  function ripple(site=2) {
    const p=point(places[site].angle,26.2);
    u.ring.value.set(p.x,p.z);
    age=0;
    if(site===2)wave=2;
  }
  function draw(dt,view,s) {
    const {p,yaw,pitch,zoom,face,seated,walking,dest,mode,reduced}=view;
    time+=reduced?0:dt;
    flash=Math.max(0,flash-dt);
    wave=Math.max(0,wave-dt);
    age+=dt;
    const {peers,self}=view.party;
    const seats=[];
    if(seated)seats.push(self);
    for(const peer of peers.values())if(peer.seated)seats.push(peer.id);
    const seat=id=>-2.75+(seats.length<2?0:id===Math.min(...seats)?-.56:.56);
    actor.rotation.y=seated?Math.PI:face;
    actor.position.set(seated?seat(self):p.x,deck+(seated?.025:0),seated?30.88:p.z);
    pose(dt,time,walking,seated,wave);
    pool.visible=!seated;
    pool.material.opacity=.4+flash*.45;
    for(const [id,guest] of guests)if(!peers.has(id)){
      guest.actor.visible=false;
      guest.peer=null;
    }
    for(const [id,peer] of peers){
      if(!guests.has(id))guests.set(id,courier(scene,model,coats[id-1]));
      const guest=guests.get(id),root=guest.actor;
      let x=peer.seated?seat(id):peer.x,z=peer.seated?30.88:peer.z;
      // Two walkers can pick exactly the same map pin. Leave space for both coats.
      if(!peer.seated&&!seated&&Math.hypot(x-p.x,z-p.z)<1){
        const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
        const side=id<self?-1:1;
        x=p.x+(len>.05?dx/len:side*p.z/32);
        z=p.z+(len>.05?dz/len:-side*p.x/32);
      }
      const dir=peer.seated?Math.PI:peer.face;
      const pos=root.position;
      const snap=guest.peer!==peer||guest.sitting!==peer.seated||Math.hypot(x-pos.x,z-pos.z)>4;
      const mix=snap||reduced?1:1-Math.exp(-14*dt);
      guest.peer=peer;guest.sitting=peer.seated;
      pos.set(pos.x+(x-pos.x)*mix,deck+(peer.seated?.025:0),pos.z+(z-pos.z)*mix);
      root.rotation.y+=delta(root.rotation.y,dir)*mix;
      const dx=pos.x-actor.position.x,dz=pos.z-actor.position.z;
      const depth=dx*Math.sin(yaw)+dz*Math.cos(yaw);
      root.visible=depth<0||depth>zoom+1||Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))>.55;
      if(root.visible)guest.pose(dt,time,peer.walking,peer.seated,Math.max(0,(peer.waveUntil-performance.now())/1000));
    }
    lamp.material.opacity=.43+s.ticks*.065+flash*.35;
    markers.forEach(({light,halo,n})=>{
      const on=s.lit||s.ticks>=n;
      light.material.color.setHex(on?0xffe387:0x795249);
      halo.visible=on;
      halo.material.opacity=.8+flash*.4;
    });
    ducks.forEach(({root,head,wake},i)=>{
      const near=i<4, j=near?i:i-4;
      const a=(near?0:Math.PI)+(near ? .098 : 0)+Math.sin(time*.18-j*.11)*.136-j*.038;
      const d=point(a,(near?23.5:26.2)+Math.sin(time*.62+j*2)*.47);
      root.position.set(d.x,.018+.016*Math.sin(time*3+i),d.z);
      root.rotation.y=!near&&wave?Math.PI:Math.atan2(Math.cos(time*.18-j*.11),Math.cos(time*.62+j*2)*.47)-a;
      head.rotation.x=!near&&wave?.45*Math.sin(wave*11):.1*Math.sin(time*2+i);
      wake.scale.setScalar(.48+((time*.39+i*.27)%1)*.74);
      wake.material.opacity=.48*(1-(time*.39+i*.27)%1);
    });
    goal.visible=!!dest;
    if(dest)goal.position.set(dest.x,deck+.015,dest.z);
    if(mode==='reflection') {
      camera.position.set(1,8,19);
      target.set(23,-4,-21);
      camera.near=.2;
    }else{
      const dist=zoom*(seated?1.14:1);
      const cx=actor.position.x, cz=actor.position.z;
      const height=seated?1.09:1.48;
      const rise=dist*Math.tan(pitch);
      camera.position.set(cx+Math.sin(yaw)*dist,deck+height+rise,cz+Math.cos(yaw)*dist);
      target.set(cx,deck+height,cz);
      camera.near=.18;
    }
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
    cutoff.setFromNormalAndCoplanarPoint(forward,camera.position);
    if(mode!=='reflection')cutoff.constant-=camera.position.distanceTo(target)-1.28;
    lit=s.lit?Math.min(1,lit+(reduced?1:dt*1.25)):0;
    u.lit.value=lit;
    u.time.value=time;
    u.flash.value=reduced?0:flash;
    u.age.value=reduced?4:age;
    u.pulse.value=Math.max(0,u.pulse.value-dt*1.24);
    if(walking||view.changed||lastMirror<0||time-lastMirror>.098||flash>.7){
      lake.reflect(renderer,camera,dome);
      lastMirror=time;
    }
    renderer.render(scene,camera);
  }
  return {draw,floor,ripple,greet(){wave=2;},wind(){flash=1;lastMirror=-1;},touch(i){u.selected.value=(i+.5)/6;u.pulse.value=1;}};
}
