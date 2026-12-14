import * as T from '../school-days/vendor/three.module.min.js';
import {deck,places,point} from './walk.mjs';
import {shadow} from './park.mjs';
import {HIDE,BOAT,SOAP,BOX,boatPosition,underArch} from './outings.mjs';

const tau=Math.PI*2;
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
const sphere=new T.SphereGeometry(1,16,12),cube=new T.BoxGeometry();
function shape(parent,geo,color,x,y,z,a=1,b=1,d=1){
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({color}));
  parent.add(mesh);mesh.position.set(x,y,z);mesh.scale.set(a,b,d);
  return mesh;
}
const oval=(p,...args)=>shape(p,sphere,...args);
const box=(p,...args)=>shape(p,cube,...args);
function arc(parent,r,t,color,x,y,z,span=Math.PI){
  return shape(parent,new T.TorusGeometry(r,t,8,48,span),color,x,y,z);
}
function rabbit(parent){
  const bun=group(parent);
  const fur=0xfff4df,pink=0xff95a4;
  oval(bun,fur,0,.31,0,.27,.31,.24);
  oval(bun,fur,0,.71,0,.38,.34,.31);
  for(const side of [-1,1]){
    const ear=group(bun,side*.14,.94);
    ear.rotation.z=-side*.18;
    oval(ear,fur,0,.16,0,.097,.28,.092);
    oval(ear,pink,0,.17,.058,.053,.207,.043);
    oval(bun,0x402c36,side*.135,.72,.292,.031,.043,.027);
    oval(bun,pink,side*.222,.646,.242,.063,.038,.027);
    oval(bun,fur,side*.16,.095,.127,.155,.115,.169);
    oval(bun,fur,side*.34,.443,0,.12,.24,.114).rotation.z=-side*.84;
    oval(bun,0xf3735b,side*.095,.46,.22,.11,.07,.067).rotation.z=side*.35;
  }
  oval(bun,0x814354,0,.665,.31,.038,.025,.02);
  return bun;
}
function picnic(scene){
  const spots=[group(scene,-4.68,deck,30.68),group(scene,-2.75,deck,31.09),group(scene,-.84,deck,30.85)];
  const [pot,bench,basket]=spots;
  shadow(pot,1.9,1.7);shadow(basket,2,1.65);
  shape(pot,new T.CylinderGeometry(.39,.28,.52,16),0xca6147,0,.28,0);
  shape(pot,new T.CylinderGeometry(.43,.43,.105,16),0xffaa68,0,.535,0);
  for(let i=0;i<6;i++){
    const a=i*tau/6,x=Math.sin(a)*.31,z=Math.cos(a)*.26;
    oval(pot,0x52a679,x,.64,z,.17,.21,.13).rotation.z=-x*2;
    for(let j=0;j<5;j++)oval(pot,i%2?0xff8b89:0xfff8d9,x+.083*Math.sin(j*tau/5),.83+.083*Math.cos(j*tau/5),z,.066,.066,.06);
    oval(pot,0xffba31,x,.83,z+.03,.073,.073,.068);
  }
  const bird=group(pot);
  oval(bird,0xa46037,0,0,0,.18,.145,.15);
  oval(bird,0xffdea4,.07,.09,.02,.126,.132,.125);
  oval(bird,0x432842,.116,.13,.119,.027,.027,.024);
  oval(bird,0xff903d,.213,.075,.025,.065,.034,.044);
  oval(bird,0x73474b,-.061,0,.115,.118,.07,.05);
  const ball=oval(bench,0x42d5c5,0,.19,.42,.19,.19,.19);
  arc(ball,1,.046,0xfff1c7,0,0,0,tau).rotation.x=1.22;
  box(basket,0xffc790,0,.022,0,1.58,.025,1.2);
  for(let i=-2;i<=2;i++){
    box(basket,0xef8068,i*.31,.037,0,.135,.007,1.19);
    box(basket,0xf7a26d,0,.041,i*.23,1.57,.006,.09);
  }
  box(basket,0xb77243,0,.32,0,1.02,.53,.75);
  for(let i=0;i<4;i++)box(basket,0xf1ad55,0,.126+i*.123,0,1.04,.069,.78);
  arc(basket,.396,.033,0x83482c,0,.585,-.17);
  const lid=box(basket,0xf8c268,0,.64,0,1.12,.109,.84);
  box(basket,0x8f4c37,0,.51,.405,.16,.22,.042);
  oval(basket,0xffdc88,0,.47,.43,.038,.038,.013);
  const bun=rabbit(scene);
  const tail=oval(bench,0xfff6e4,.28,.232,.38,.146,.141,.147);
  const point3=new T.Vector3();
  function update(state,now,time){
    const hidden=state?.spot??2,seen=state?.opened||0;
    for(const [i,g] of spots.entries()){
      const t=state?.trick===i?(now-state.trickAt)/1000:1;
      g.rotation.z=t<.68&&time?Math.sin(t*32)*.078:0;
    }
    const elapsed=state?(now-(state.seenAt??now))/1000:0;
    const jump=time?Math.sin(Math.min(1,Math.max(0,elapsed)*1.7)*Math.PI):0;
    bird.visible=!!(seen&1)&&hidden!==0;
    bird.position.set(-.25,1.02+jump*.44,.24);
    ball.visible=!!(seen&2)&&hidden!==1;ball.position.z=.83-jump*.32;
    tail.visible=hidden===1&&!state?.won&&!state?.peek;
    const open=!!(seen&4);
    lid.rotation.x=open?1.13:0;lid.rotation.z=open?0:-.092;
    lid.position.set(0,open?.90:.64,open?-.36:0);
    bun.visible=hidden>=0&&!tail.visible;
    if(!bun.visible)return;
    const {x,z}=spots[hidden].position;
    const out=state?.won||state?.peek;
    const h=out?.064+(state.won?jump*.48:0):hidden===0?.03:-.18;
    bun.scale.setScalar(out?1:.787);
    bun.position.set(x,deck+h+(out?0:.022*Math.sin(time*4)),z+(out?.854:0));
    bun.rotation.y=out?Math.sin(time*3)*.19:0;
  }
  function project(camera,view){
    const items=view.targets;
    if(!items)return;
    for(let i=0;i<3;i++){
      const el=items[i];if(!el)continue;
      point3.copy(spots[i].position);point3.y+=.54;point3.project(camera);
      el.style.left=(1+point3.x)*50+'%';el.style.top=(1-point3.y)*50+'%';
    }
  }
  return {update,project,basket};
}

function ride(scene){
  const hull=group(scene);
  const pier=group(scene,3.65,0,28.2);
  pier.rotation.y=.13;
  for(let i=-3;i<=3;i++)box(pier,0xac603f,0,.37,i*.284,3.46,.153,.268);
  for(const s of [-1,1]){
    box(pier,0x58383b,s*1.61,.39,-.91,.18,.83,.18);
    box(pier,0xffe3a4,s*1.61,.865,-.91,.226,.139,.226);
  }
  oval(hull,0x178b9c,0,.27,0,1.53,.45,2.11);
  oval(hull,0xffdb88,0,.47,0,1.55,.338,2.14);
  oval(hull,0xf26851,0,.61,0,1.48,.29,2.03);
  oval(hull,0x38708a,0,.73,0,1.32,.225,1.8);
  box(hull,0xffc169,0,.946,0,2.42,.166,.8);
  for(const side of [-1,1]){
    arc(hull,.267,.096,0xf5f1c9,side*1.45,.53,0,tau).rotation.y=Math.PI/2;
    box(hull,0xfff0c3,side*1.365,.835,0,.147,.153,1.61);
    const wake=oval(hull,0xfffced,side*.92,.03,-2.85,.119,.022,1.95);
    wake.rotation.y=-side*.22;wake.material.transparent=true;wake.material.opacity=.48;
  }
  const a=.32*tau,arch=group(scene,Math.sin(a)*14,0,Math.cos(a)*14);
  arch.rotation.y=a+Math.PI/2;
  const jets=group(arch),rainbow=group(arch);
  for(const side of [-1,1]){
    shape(arch,new T.CylinderGeometry(.54,.6,.42,16),0xe36548,side*3.5,.2,0);
    oval(arch,0xffe2a3,side*3.5,.47,0,.55,.163,.55);
  }
  const drops=[];
  for(let i=-1;i<=1;i++)arc(jets,3.5+i*.125,.065,i===0?0xd2ffff:0x64dbef,0,.48,i*.18);
  for(let i=0;i<36;i++)drops.push(oval(jets,0xcaefff,0,0,0,.058,.119,.058));
  [0xff645b,0xffb94a,0xffef82,0x62dc9b,0x58cdf9,0x9377f4].forEach((color,i)=>{
    const band=arc(rainbow,5.6-i*.254,.143,color,0,0,0);
    band.material.emissive.setHex(color);band.material.emissiveIntensity=.57;
  });
  const spray=group(hull);
  spray.name='spray';
  for(let i=0;i<24;i++)oval(spray,0xabfaff,0,0,0,.055,.09,.055);
  const buoys=[];
  for(let i=0;i<14;i++){
    const q=point(i*tau/14,24);
    const buoy=group(scene,q.x,.1,q.z);
    oval(buoy,i%2?0xff9553:0x51d5cc,0,.085,0,.24,.31,.24);
    oval(buoy,0xfffadf,0,.11,0,.25,.068,.25);
    buoys.push(buoy);
  }
  // A passenger uses the same hull as the driver. Pool the other boats,
  // sharing geometry and materials with the one at the dock.
  const fleet=[];
  function update(state,view,camera,target,actor,guests,now,time){
    const on=state?.kind===BOAT,height=Math.sin(time*3)*.04;
    let count=0,jet=0,rain=false;
    function sail(game,root,side,boat){
      const {x,z,angle}=boatPosition(game,now),dx=Math.sin(angle),dz=Math.cos(angle);
      root.position.set(x+dx*side*.59,.50+height,z+dz*side*.59);
      root.rotation.y=angle+Math.PI/2;
      if(!boat)return;
      boat.visible=true;
      boat.position.set(x,height,z);boat.rotation.y=root.rotation.y;
      const mist=boat===hull?spray:boat.getObjectByName('spray');
      mist.visible=!!underArch(game,now);
      jet=Math.max(jet,game.jet);rain||=mist.visible;
      if(mist.visible)mist.children.forEach((d,i)=>{
        d.position.set(Math.sin(i*8),.97+((i*.19-time*1.4)%1+1)*1.3,Math.cos(i*5));
      });
      if(boat!==hull)return;
      const back=camera.aspect<.85?8:6.6;
      camera.position.set(x-dz*back,4.38,z+dx*back);
      target.set(x+dz*3,1.1,z-dx*3);
    }
    if(on){
      const other=view.partner&&guests.get(view.partner.id)?.actor;
      sail(state,actor,other?(view.side?1:-1):0,hull);
      if(other)sail(state,other,view.side?-1:1);
    }else{
      hull.position.set(3.22,.026*Math.sin(time*2),25.54);hull.rotation.y=-1.44;
      spray.visible=false;
    }
    for(const guest of guests.values()){
      const game=guest.peer?.activity;
      if(!guest.actor.visible||game?.kind!==BOAT)continue;
      if(game.seat===1){sail(game,guest.actor,1);continue;}
      if(!fleet[count]){
        fleet.push(hull.clone());
        scene.add(fleet[count]);
      }
      sail(game,guest.actor,game.seat,fleet[count++]);
    }
    for(let i=count;i<fleet.length;i++)fleet[i].visible=false;
    arch.visible=on||count>0;
    for(const b of buoys)b.visible=on;
    if(!arch.visible)return;
    jets.visible=jet>0;
    jets.scale.y=jet===2?1.62:1.05;
    drops.forEach((d,i)=>{
      const t=(i/36+time*.5)%1;
      d.position.set(Math.cos(t*Math.PI)*3.49,.45+Math.sin(t*Math.PI)*3.8,Math.sin(i*17+time)*.38);
    });
    rainbow.visible=rain;
    rainbow.position.z=4;
  }
  return {update,hull,pier};
}
// These props are attached to a spectator's copy of the actor. They never
// change the observer's camera, game controls, puzzle or picnic inventory.
function playing(guest,activity,time){
  const {parts,actor}=guest,{kind}=activity;
  const beat=Math.sin(time*4);
  if(kind==='lantern'){
    parts.Lantern.position.y=1.07+.06*beat;
    parts.Lantern.position.z=.46;
    parts.RightArm.rotation.x=-1.46-.15*beat;
    return;
  }
  parts.Lantern.visible=false;
  if(kind===HIDE||kind==='watch'){
    parts.Torso.rotation.x=.28;
    parts.Head.rotation.y=.53*Math.sin(time*1.9);
    parts.LeftArm.rotation.set(-2.46,0,-.25);
    if(kind==='watch')parts.RightArm.rotation.set(-2.46,0,.25);
    return;
  }
  parts.LeftArm.rotation.x=-1.31+.26*beat;
  parts.RightArm.rotation.x=-1.31-.26*beat;
  if(kind!==BOX&&kind!==SOAP)return;
  if(!guest.toys){
    const toys=guest.toys=group(actor);
    const lunch=toys.lunch=group(toys,0,.98,.55);
    box(lunch,0xe56552,0,0,0,.75,.19,.53);
    box(lunch,0xffe7ad,0,.09,0,.78,.044,.56);
    for(let i=-1;i<=1;i++)oval(lunch,[0xff626d,0xffad32,0x78be6b][i+1],i*.225,.14,0,.108,.091,.114);
    const wand=toys.wand=group(toys,-.32,1.24,.52);
    box(wand,0xffc15c,0,0,0,.035,.33,.035);
    arc(wand,.139,.029,0xffc15c,0,.29,0,tau);
    toys.bubbles=Array.from({length:5},(_,i)=>{
      const bubble=oval(toys,[0x7ae4ff,0xffb1e3,0x92ffde][i%3],0,0,0,1,1,1);
      Object.assign(bubble.material,{transparent:true,opacity:.52,depthWrite:false});
      oval(bubble,0xffffff,-.33,.48,.78,.22,.14,.12);
      return bubble;
    });
  }
  const toys=guest.toys;
  toys.visible=true;
  toys.lunch.visible=kind===BOX;
  toys.wand.visible=kind===SOAP;
  if(kind===BOX){
    parts.Head.rotation.x=.32;
    parts.LeftArm.rotation.x=parts.RightArm.rotation.x=-1.22;
    toys.lunch.rotation.x=.13+.06*beat;
  }else parts.RightArm.rotation.x=-1.79;
  const large=activity.size===2&&!(activity.popped&32);
  toys.bubbles.forEach((bubble,i)=>{
    bubble.visible=kind===SOAP&&!!activity.size&&(large?i===0:!(activity.popped&(1<<i)));
    if(!bubble.visible)return;
    const f=(time*.27+i*.38)%1;
    bubble.scale.setScalar(large?.54:.16+i*.014);
    bubble.position.set(-.42+Math.sin(i*2+time)*.4,1.61+f,1.07+f*.86);
  });
}
export function playScenes(scene){
  const hide=picnic(scene),boat=ride(scene);
  const loc=point(places[1].angle+.069,29.87);
  const bottle=group(scene,loc.x,deck,loc.z);
  shape(bottle,new T.CylinderGeometry(.183,.207,.48,18),0x4ac6c5,0,.25,0);
  shape(bottle,new T.CylinderGeometry(.21,.21,.10,18),0xfdb248,0,.53,0);
  box(bottle,0xffcc5f,0,.71,0,.04,.32,.04);
  arc(bottle,.177,.033,0xffc15c,0,.997,0,tau).rotation.y=places[1].angle;
  function frame(view,camera,target,actor,guests,now,time){
    const game=view.game,seeking=game?.kind===HIDE;
    hide.update(seeking?game:null,now,time);
    actor.visible=!seeking;
    if(seeking){
      const d=Math.max(3.72,3.07/(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
      camera.position.set(-2.75,deck+1.08+d*.166,31+d);
      target.set(-2.75,deck+.57,31);
    }
    if(game?.kind===SOAP){
      const a=places[1].angle;
      camera.position.set(Math.sin(a)*36.9,deck+1.9,Math.cos(a)*36.9);
      target.set(view.p.x,deck+1.08,view.p.z);
      actor.rotation.y=a;
    }
    if(seeking||game?.kind===BOAT)for(const guest of guests.values()){
      if(seeking||guest.peer!==view.partner&&guest.peer?.activity?.kind!==BOAT)guest.actor.visible=false;
    }
    boat.update(game,view,camera,target,actor,guests,now,time);
  }
  return {frame,playing,project:hide.project,props:[hide.basket,bottle,boat.hull,boat.pier]};
}
