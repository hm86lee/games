import * as T from '../school-days/vendor/three.module.min.js';
import {GLTFLoader} from '../school-days/vendor/loaders/GLTFLoader.js';
import {angle,deck,places,point,clamp,delta} from './walk.mjs';
import {coats} from './together.mjs';
import {nameTags} from './nametags.mjs';
import {BOW,FIVE,PHOTO,DANCE,SIT,WALK} from './duet.mjs';
import {glyphs} from './social.mjs';
import {glow,park,shadow,texture} from './park.mjs';
import {evening} from './evening.mjs';
import {daylight} from './daylight.mjs';
import {appearance} from './appearance.mjs';
import {schoolyard} from './yard.mjs';
import {wildlife} from './wildlife.mjs';
import {walkable} from './plan.mjs';
import {sky,water,lightSky} from './water.mjs';
import {apartment} from './apartment.mjs';
import {outfits} from './home-play.mjs';
import {playScenes} from './play-scenes.mjs';
import {BOAT,HIDE,BOX} from './outings.mjs';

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

const badges=glyphs.map((path,i)=>texture(128,128,c=>{
  c.fillStyle='#fff4d5';c.beginPath();c.arc(64,64,58,0,Math.PI*2);c.fill();
  c.strokeStyle=['#ce6a29','#426b74','#a65637','#538456','#df4760','#bf6524','#ac6513'][i];
  c.translate(16,16);c.scale(4,4);c.lineWidth=2;c.lineJoin='round';c.lineCap='round';
  const shape=new Path2D(path);
  if(i===4){c.fillStyle='#ff7e88';c.fill(shape);}
  c.stroke(shape);
}));
function courier(scene,model,color){
  const actor=new T.Group(),avatar=model.clone(),parts={};
  actor.add(avatar);
  scene.add(actor);
  avatar.scale.x=-1;
  // Cloned models share materials. Give each walker a separate coat before
  // making the high-five sleeve, which should follow the same colour changes.
  const fabrics=new Map();
  avatar.traverse(p=>{
    if(p.name)parts[p.name]=p;
    if(!p.isMesh)return;
    const i=outfits[0].indexOf(p.material.color.getHex());
    if(i<1)return;
    if(!fabrics.has(i)){
      const mat=p.material.clone();
      fabrics.set(i,mat);
    }
    p.material=fabrics.get(i);
  });
  const dress=appearance(parts.Head,fabrics,color);
  let headroom=0,expression=0,styleKey='';
  const shade=shadow(actor,1.86,1.25);
  const lamp=glow(parts.Lantern,0,-.29,-.13,.97,0xffa23d);
  let pin;
  if(color){
    pin=new T.Mesh(new T.OctahedronGeometry(.115),new T.MeshBasicMaterial({color}));
    actor.add(pin);
  }
  const badge=new T.Sprite(new T.SpriteMaterial({map:badges[0],depthWrite:false}));
  actor.add(badge);
  const eyes=parts.Head.children.filter(p=>p.material?.color?.getHex()===0x38272e);
  const smile=parts.Head.children.find(p=>p.material?.color?.getHex()===0x983e34);
  // A bent elbow keeps the cuff below the palm at contact, clear of the visor.
  const reach=new T.Group();
  parts.Torso.add(reach);
  const sleeve=parts.RightArm.children[0].material;
  const skin=parts.RightArm.children.at(-1).material;
  const bone=new T.SphereGeometry(1,14,10);
  const segment=mat=>{const m=new T.Mesh(bone,mat);reach.add(m);return m;};
  const upper=segment(sleeve),forearm=segment(sleeve),palm=segment(skin);
  const elbow=new T.Vector3(),hand=new T.Vector3(),up=new T.Vector3(0,1,0),span=new T.Vector3();
  function connect(mesh,from,to){
    span.subVectors(to,from);
    mesh.position.lerpVectors(from,to,.5);
    mesh.scale.set(.111,span.length()/2+.066,.108);
    mesh.quaternion.setFromUnitVectors(up,span.normalize());
  }
  let step=0,amount=0;
  function pose(dt,time,walking,seated,wave,feeling,reduced,style){
    const changed=dress(style);
    if(changed)({headroom,expression,key:styleKey}=changed);
    step+=walking?dt*10:0;
    amount=T.MathUtils.damp(amount,walking?1:0,18,dt);
    const gait=Math.sin(feeling?.pair?.kind===WALK?feeling.t*10:step)*amount;
    reach.visible=false;
    parts.LeftArm.visible=parts.RightArm.visible=true;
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
    const pair=feeling?.pair,beat=feeling?.t??0;
    if(pair?.kind===BOW)feeling={i:1,t:beat-1};
    if(pair?.kind===PHOTO&&beat>.85){
      const choice=pair.poses[feeling.side];
      feeling=choice?{i:choice===1?0:4,t:.8+.55*Math.sin(beat*1.25)}:null;
    }
    const t=feeling?.t??3,i=t>=0&&t<2?feeling.i:wave?0:-1;
    const phase=reduced?.58:Math.min(1,Math.max(0,t));
    const power=i<0?0:reduced||wave?1:Math.min(1,t*5,(2-t)*4);
    const pulse=reduced?0:Math.sin((wave||t)*13);
    parts.Head.rotation.x=parts.Torso.rotation.z=0;
    parts.RightArm.rotation.z=.37;
    parts.Lantern.visible=i<2;
    badge.visible=i>=0;
    if(i>=0){
      badge.material.map=badges[i];badge.material.opacity=power;
      badge.position.set(0,2.2+(reduced?0:.06*Math.sin(t*5)),0);
      badge.scale.setScalar(.47);
      if(i===0)parts.LeftArm.rotation.z=-.37-power*(1.95+.34*pulse);
      if(i===1){
        parts.Torso.rotation.x+=power*.64;parts.Head.rotation.x=.22*power;
      }
      if(i===3&&!seated){
        const jump=Math.sin(phase*Math.PI);
        avatar.position.y+=reduced?0:.61*jump;
        parts.LeftShin.rotation.x=parts.RightShin.rotation.x=.69*jump;
      }
      if(i===5){
        parts.Head.rotation.x=-power*(.22+.1*pulse);
        parts.Torso.rotation.z=.12*pulse*power;
      }
      for(const s of [-1,1]){
        const arm=parts[s>0?'RightArm':'LeftArm'];
        if(i===2||i===4){
          arm.rotation.x=-power*(i===2?1.35:1.58);
          arm.rotation.z=s*(.37-power*(i===2?.53+.3*pulse:.81));
        }else if(i===3||i===6)arm.rotation.z=s*(.37+power*(1.88+.26*pulse));
        else if(i===5)arm.rotation.x=-.98*power;
      }
    }
    if(pair?.kind===PHOTO&&beat>4)badge.visible=false;
    if(pair?.kind===PHOTO&&i===0)parts.LeftArm.rotation.z=-2.05;
    if(pair?.kind===FIVE){
      const u=reduced?1:clamp(Math.min((beat-.86)/.73,(3.3-beat)/.72),0,1);
      const meet=u*u*(3-2*u);
      const side=(feeling.side?1:-1)*pair.order;
      const arm=parts[side<0?'RightArm':'LeftArm'];
      parts.Lantern.visible=false;
      parts.Torso.rotation.x=0;
      arm.visible=false;reach.visible=true;
      elbow.set(-side*(.31+.14*meet),.22+.15*meet,.33*meet);
      hand.set(-side*(.38+.09*meet),.061+.592*meet,.59*meet);
      connect(upper,arm.position,elbow);connect(forearm,elbow,hand);
      palm.position.copy(hand);palm.scale.set(.091,.122,.068);
      parts.Head.rotation.x=-.08*meet;
      if(meet>.99){
        badge.visible=true;badge.material.opacity=1;badge.material.map=badges[6];
        badge.position.set(0,2.12,0);badge.scale.setScalar(.35);
      }
    }
    if(pair?.kind===DANCE&&beat>.85){
      const phase=reduced?.75:(beat-.85)*5.4;
      const sway=Math.sin(phase)*(feeling.side?1:-1);
      parts.Torso.rotation.z=sway*.21;
      parts.Head.rotation.z=-sway*.1;
      parts.LeftArm.rotation.z=-1.52+sway*.95;
      parts.RightArm.rotation.z=1.52+sway*.95;
      parts.LeftLeg.rotation.x=-.65*Math.max(0,sway);
      parts.RightLeg.rotation.x=.65*Math.min(0,sway);
      parts.LeftShin.rotation.x=.83*Math.max(0,sway);
      parts.RightShin.rotation.x=-.83*Math.min(0,sway);
      parts.Lantern.visible=false;
      avatar.position.y=.115*Math.abs(sway);
    }else parts.Head.rotation.z=0;
    if(badge.visible)badge.position.y+=headroom+avatar.position.y;
    for(const eye of eyes){
      eye.visible=expression!==1;
      eye.scale.y=i===5||i===1?.009:.036;
    }
    if(smile)smile.scale.setScalar(i===5?1.45:1);
    if(pin){
      pin.visible=!badge.visible&&!pair;
      pin.position.y=2.07+.04*Math.sin(time*2);
      pin.rotation.y=time;
      pin.scale.setScalar(wave?1.65:1);
    }
  }
  return {actor,lamp,pose,avatar,badge,pin,parts,eyes,shade,get headroom(){return headroom;},get style(){return styleKey;}};
}

export async function makeScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(51,1,.1,380);
  scene.fog=new T.FogExp2(0xe59b93,.0083);
  const ambient=new T.HemisphereLight(0xfff2e8,0xbd91ab,1.75);
  scene.add(ambient);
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
  const u=lake.uniforms,effects=evening(scene),games=playScenes(scene);
  const {scene:model}=await new GLTFLoader().loadAsync('./courier.glb');
  const local=courier(scene,model),drawNames=nameTags(),animals=wildlife(scene);
  let period,yard,yardPlayer,onField=false;
  const {actor,lamp,pose}=local;
  let inside,indoorPlayer,indoors=false;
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
  const highlight=new T.Mesh(new T.RingGeometry(.59,.64,56),new T.MeshBasicMaterial({color:0xffe8a1,side:T.DoubleSide}));
  highlight.rotation.x=-Math.PI/2;
  scene.add(highlight);
  function pick(x,y){
    let best=Infinity,peer;
    for(const guest of guests.values()){
      if(!guest.peer||!guest.actor.visible)continue;
      const p=guest.actor.position.clone();
      const foot=p.clone().project(camera);
      p.y+=1.94;p.project(camera);
      if(Math.abs(p.z)>1)continue;
      const dx=x-(1+p.x)*canvas.clientWidth/2;
      const top=(1-p.y)*canvas.clientHeight/2,bottom=(1-foot.y)*canvas.clientHeight/2;
      const dy=y-clamp(y,top,bottom),d=Math.hypot(dx,dy);
      if(d<=Math.max(25,(bottom-top)*.29)&&d<best){best=d;peer=guest.peer;}
    }
    return peer;
  }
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
    if(onField)return yard.floorPoint(2*x/canvas.clientWidth-1,1-2*y/canvas.clientHeight);
    if(indoors)return inside.floorPoint(2*x/canvas.clientWidth-1,1-2*y/canvas.clientHeight);
    ray.setFromCamera({x:2*x/canvas.clientWidth-1,y:1-2*y/canvas.clientHeight},camera);
    const hit=ray.intersectObject(walk)[0];
    if(!hit)return;
    return point(angle(hit.point),clamp(Math.hypot(hit.point.x,hit.point.z),29.8,34.22));
  }
  function prop(x,y){
    ray.setFromCamera({x:2*x/canvas.clientWidth-1,y:1-2*y/canvas.clientHeight},camera);
    return games.props.findIndex(obj=>ray.intersectObject(obj,true)[0]?.distance<13);
  }
  let time=0,flash=0,wave=0,age=3,lastMirror=-1,lit=0;
  function ripple(site=2,n) {
    if(site===1)effects.note(n);
    const p=point(places[site].angle,26.2);
    u.ring.value.set(p.x,p.z);
    age=0;
    if(site===2)wave=2;
  }
  // Reuse the same models when a friend changes scenes. Only the active
  // scene owns a guest at a time, and the pose always comes from its socket.
  function guestModel(id,parent,scale){
    if(!guests.has(id))guests.set(id,courier(parent,model,coats[id-1]));
    const guest=guests.get(id);
    if(guest.actor.parent!==parent)parent.add(guest.actor);
    guest.actor.scale.setScalar(scale);
    guest.parts.Bag.visible=parent!==inside?.scene;
    return guest;
  }
  function drawVisitors(view,parent,dt,mood,now,slots){
    const place=view.home||view.yard,scale=view.home?.71:1;
    const occupied=[place.p];
    for(const [id,peer] of view.party.peers){
      const guest=guestModel(id,parent,scale),root=guest.actor;
      root.visible=!peer.private&&view.home?.active?.kind!=='toilet';
      if(!root.visible)continue;
      let {x,z}=peer;
      // Spread simultaneous arrivals onto nearby free floor, never into a wall.
      const fits=(x,z)=>occupied.every(p=>Math.hypot(p.x-x,p.z-z)>.9*scale);
      if(!fits(x,z)){
        for(let i=0;i<32;i++){
          const a=i*Math.PI/4,r=(1+Math.floor(i/8))*scale;
          const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
          if(fits(u,v)&&(view.home?walkable(u,v):Math.abs(u)<=11&&Math.abs(v)<=7)){x=u;z=v;break;}
        }
      }
      occupied.push({x,z});
      const pos=root.position;
      const activity=peer.activity,kind=activity?.kind;
      const snap=view.reduced||guest.peer!==peer||guest.action!==kind||Math.hypot(pos.x-x,pos.z-z)>3;
      guest.action=kind;
      const mix=snap?1:1-Math.exp(-dt*16);
      pos.set(pos.x+(x-pos.x)*mix,.015,pos.z+(z-pos.z)*mix);
      root.rotation.y+=delta(root.rotation.y,peer.face)*mix;
      guest.peer=peer;
      const sitting=kind==='snack'||kind==='tv'||kind===BOX&&activity.station!=null;
      guest.pose(dt,time,peer.walking,sitting,Math.max(0,(peer.waveUntil-performance.now())/1000),mood(peer),view.reduced,peer.style);
      guest.parts.Lantern.visible=!view.home&&guest.parts.Lantern.visible;
      if(view.home&&activity){
        inside.visitor(guest,activity,now,view.reduced,slots.get(id));
        if(kind===BOX)games.playing(guest,activity,time);
      }
    }
  }
  function draw(dt,view,s) {
    const {p,yaw,pitch,zoom,face,seated,walking,dest,mode,reduced}=view;
    time+=reduced?0:dt;
    flash=Math.max(0,flash-dt);
    wave=Math.max(0,wave-dt);
    age+=dt;
    const {peers,self}=view.party;
    for(const [id,guest] of guests){
      guest.indoor?.hide();
      if(guest.toys)guest.toys.visible=false;
      if(!peers.has(id)){
        guest.actor.visible=false;
        guest.peer=null;
      }
    }
    const now=view.party.now(),wallTime=view.party.wallTime();
    const current=daylight(wallTime);
    if(period!==current){
      period=current;lastMirror=-1;
      lightSky(scene,dome,sun,ambient,period);
      document.getElementById('timeLabel').lastChild.textContent=period.name+' 산책';
      canvas.dataset.period=period.name;
    }
    const mood=who=>who.pair?{i:-1,t:(now-who.pair.at)/1000,pair:who.pair,side:who.side}:who.feeling?{i:who.feeling.i,t:(now-who.feeling.at)/1000}:null;
    if(view.home){
      if(!inside){
        inside=apartment();
        indoorPlayer=courier(inside.scene,model);
        indoorPlayer.actor.scale.setScalar(.71);
      }
      indoors=true;
      const kind=view.home.active?.kind;
      indoorPlayer.pose(dt,time,walking,kind==='snack'||kind==='tv',wave,mood(view),reduced,view.style());
      // Use the same order for both participants and anyone who arrives later.
      const slots=inside.seats(view.home.active,self,peers);
      drawVisitors(view,inside.scene,dt,mood,now,slots);
      inside.draw(renderer,camera.aspect,view.home,indoorPlayer,reduced,period,slots.get(self));
      if(dt>0)drawNames(view,inside.camera,indoorPlayer,guests);
      return;
    }
    if(indoors){
      renderer.shadowMap.enabled=false;
      indoors=false;
      lastMirror=-1;
    }
    onField=!!view.yard;
    if(onField){
      if(!yard){yard=schoolyard();yardPlayer=courier(yard.scene,model);}
      const h=view.yard;
      yardPlayer.pose(dt,time,walking,false,wave,mood(view),reduced,view.style());
      yardPlayer.actor.position.set(h.p.x,.015,h.p.z);yardPlayer.actor.rotation.y=h.face;
      drawVisitors(view,yard.scene,dt,mood,now);
      yard.draw(renderer,camera.aspect,h,period,time,wallTime);
      if(dt>0)drawNames(view,yard.camera,yardPlayer,guests);
      lastMirror=-1;
      return;
    }
    animals.update(time);
    const seats=[];
    if(seated)seats.push(self);
    for(const peer of peers.values())if(peer.seated)seats.push(peer.id);
    const seat=id=>-2.75+(seats.length<2?0:id===Math.min(...seats)?-.56:.56);
    if(view.intro){
      actor.rotation.y=.19;
      actor.position.set(0,deck,32);
    }else{
      actor.rotation.y=seated?Math.PI:face;
      actor.position.set(seated?seat(self):p.x,deck+(seated?.025:0),seated?30.88:p.z);
    }
    const riding=view.game?.kind===BOAT;
    pose(dt,time,walking,riding||seated&&!view.intro,wave,mood(view),reduced,view.style());
    highlight.visible=false;
    pool.visible=!seated&&!riding;
    pool.material.opacity=.4+flash*.45;
    for(const [id,peer] of peers){
      const guest=guestModel(id,scene,1),root=guest.actor;
      const activity=peer.activity;
      if(activity?.kind===BOAT){
        // The ride, not the last walking packet, owns the seat transform.
        guest.peer=peer;guest.sitting=true;
        root.visible=view.pair?.kind!==PHOTO;
        guest.pose(dt,time,false,true,0,null,reduced,peer.style);
        guest.parts.Lantern.visible=false;
        continue;
      }
      let x=peer.seated?seat(id):peer.x,z=peer.seated?30.88:peer.z;
      // Two walkers can pick exactly the same map pin. Leave space for both coats.
      if(!peer.pair&&!peer.seated&&!seated&&Math.hypot(x-p.x,z-p.z)<1){
        const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
        const side=id<self?-1:1;
        x=p.x+(len>.05?dx/len:side*p.z/32);
        z=p.z+(len>.05?dz/len:-side*p.x/32);
      }
      const dir=peer.seated?Math.PI:peer.face;
      const pos=root.position;
      const snap=guest.peer!==peer||guest.sitting!==peer.seated||Math.hypot(x-pos.x,z-pos.z)>4;
      const mix=snap||reduced||peer.pair?1:1-Math.exp(-14*dt);
      guest.peer=peer;guest.sitting=peer.seated;
      pos.set(pos.x+(x-pos.x)*mix,deck+(peer.seated?.025:0),pos.z+(z-pos.z)*mix);
      root.rotation.y+=delta(root.rotation.y,dir)*mix;
      const dx=pos.x-actor.position.x,dz=pos.z-actor.position.z;
      const depth=dx*Math.sin(yaw)+dz*Math.cos(yaw);
      root.visible=peer===view.selected||!!peer.pair||depth<0||depth>zoom+1||Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))>.55;
      if(view.pair?.kind===PHOTO&&peer!==view.partner)root.visible=false;
      if(peer===view.selected){
        highlight.visible=true;highlight.position.set(pos.x,deck+.023,pos.z);
      }
      if(root.visible){
        guest.pose(dt,time,peer.walking,peer.seated||riding&&peer===view.partner,Math.max(0,(peer.waveUntil-performance.now())/1000),
          dx*dx+dz*dz<225?mood(peer):null,reduced,peer.style);
        if(activity)games.playing(guest,activity,time);
      }
    }
    effects.update(view,dt,time,now,actor,guests);
    const shared=view.light?.ticks||0;
    u.shared.value=shared/6;
    u.people.value=(view.light?.count||0)/8;
    lamp.material.opacity=.43+s.ticks*.065+flash*.35;
    markers.forEach(({light,halo,n})=>{
      const on=s.lit||s.ticks>=n||shared>=n;
      light.material.color.setHex(on?0xffe387:0x795249);
      halo.visible=on;
      halo.material.opacity=.73+flash*.4+u.people.value*.46;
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
    if(view.intro){
      const {width,height}=view.intro,w=canvas.clientWidth,h=canvas.clientHeight;
      const dist=Math.min(12,Math.max(3.65,2.55*h/Math.max(1,Math.min(width,height))));
      camera.position.set(0,deck+1.58,32+dist);
      target.set(0,deck+1.04,32);
      camera.setViewOffset(w,h,(w-width)/2,(h-height)/2,w,h);
      camera.near=.18;
    }else if(view.watch!=null){
      const i=view.watch,animal=animals.actors[i]||ducks[0].root;
      target.copy(animal.position);
      target.y+=[.25,.22,.16,.86][i];
      const [x,y,z]=[[-.8,1,-3],[.36,.82,3.1],[-.64,1.65,2.45],[-3.23,.78,1.81]][i];
      camera.position.set(target.x+x,target.y+y,target.z+z);
      camera.near=.1;
    }else if(mode==='leaves'){
      const a=places[1].angle;
      camera.position.set(Math.sin(a)*36,6.1,Math.cos(a)*36);
      target.set(Math.sin(a)*27.4,.4,Math.cos(a)*27.4);
      camera.near=.18;
    }else if(mode==='reflection') {
      camera.position.set(1,8,19);
      target.set(23,-4,-21);
      camera.near=.2;
    }else if(view.pair&&view.pair.kind!==WALK&&view.pair.kind<HIDE){
      const a=view.pair.kind===SIT?0:view.pair.center;
      const center=view.pair.kind===SIT?{x:-2.75,z:30.88}:point(a,32.65);
      const dist=camera.aspect<.82?5.35:view.pair.kind===PHOTO?3.65:4.05;
      camera.position.set(center.x+Math.sin(a)*dist,deck+1.94,center.z+Math.cos(a)*dist);
      target.set(center.x,deck+1.08,center.z);
      camera.near=.18;
    }else{
      // A tall phone can crop the second coat even at the spawn point.
      const portrait=camera.aspect<.82;
      const halfWidth=portrait?camera.aspect*Math.tan(33*Math.PI/180):camera.aspect*Math.tan(28.5*Math.PI/180);
      let dist=zoom*(seated?1.14:1),direction=yaw;
      let cx=actor.position.x,cz=actor.position.z;
      if(portrait&&peers.size&&!seated)dist=Math.max(dist,1.8/halfWidth);
      const friend=guests.get(view.selected?.id)?.actor.position;
      if(friend){
        const dx=friend.x-cx,dz=friend.z-cz,gap=Math.hypot(dx,dz);
        if(gap<=5.1){
          // Frame a selected walker even when between the camera and my coat.
          direction=Math.atan2(-dz,dx);
          if(Math.cos(direction-yaw)<0)direction+=Math.PI;
          cx+=dx/2;cz+=dz/2;
          dist=Math.max(zoom,(gap/2+.68)/halfWidth);
        }
      }
      const height=seated?1.09:view.selected&&camera.aspect<.82&&!reduced?.78:1.48;
      const rise=dist*Math.tan(pitch);
      camera.position.set(cx+Math.sin(direction)*dist,deck+height+rise,cz+Math.cos(direction)*dist);
      target.set(cx,deck+height,cz);
      camera.near=.18;
    }
    if(mode==='leaves'){
      // Look beyond the canopy at the three instrument ripples.
      camera.fov=51;
    }else camera.fov=camera.aspect<.82?66:57;
    games.frame(view,camera,target,actor,guests,now,time);
    // The close-up can look straight through the walker's usual position.
    if(view.watch!=null){
      actor.visible=false;
      for(const guest of guests.values())guest.actor.visible=false;
    }
    if(!view.intro&&camera.view?.enabled)camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();
    if(dt>0&&view.game?.kind===HIDE)games.project(camera,view);
    if(dt>0)drawNames(view,camera,local,guests);
    camera.getWorldDirection(forward);
    cutoff.setFromNormalAndCoplanarPoint(forward,camera.position);
    if(mode==='leaves')cutoff.constant-=4;
    if(view.watch==null&&!riding&&mode!=='reflection'&&mode!=='leaves')cutoff.constant-=camera.position.distanceTo(target)-(view.pair?.kind===PHOTO?.45:1.28);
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
  function capture(view,s,receive){
    // toBlob snapshots the drawing buffer before restoring the interactive viewport.
    try{
      renderer.setPixelRatio(1);
      const landscape=view.pair?.kind===PHOTO||camera.aspect>=1;
      const w=landscape?1920:1080,h=landscape?1080:1920;
      renderer.setSize(w,h,false);camera.aspect=w/h;lake.resize(w,h);
      view.changed=true;draw(0,view,s);
      const film=document.getElementById('film');
      if(film){
        const photo=document.createElement('canvas');
        photo.width=w;photo.height=h;
        const ctx=photo.getContext('2d');
        ctx.drawImage(canvas,0,0);
        ctx.drawImage(film,0,0,w,h);
        photo.toBlob(receive,'image/png');
      }else canvas.toBlob(receive,'image/png');
    }catch{receive(null);}
    finally{resize();view.changed=true;lastMirror=-1;}
  }
  return {capture,draw,floor,prop,pick,ripple,greet(){wave=2;},wind(){flash=1;lastMirror=-1;},touch(i){u.selected.value=(i+.5)/6;u.pulse.value=1;}};
}
