import * as T from '../school-days/vendor/three.module.min.js';
import {texture} from './park.mjs';
import {rooms,furnishings} from './plan.mjs';
import {outfits} from './home-play.mjs';
import {television} from './television.mjs';

const pi=Math.PI;
export function homeEffects(scene,{actor,avatar,parts,shade,eyes},round){
  const sphere=new T.SphereGeometry(.5,18,12),cube=new T.BoxGeometry();
  const group=parent=>{const obj=new T.Group();parent.add(obj);return obj;};
  function piece(parent,geo,color,x,y,z,w,h,d){
    const obj=new T.Mesh(geo,new T.MeshLambertMaterial({color}));
    obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);
    return obj;
  }
  const oval=(parent,color,...args)=>piece(parent,sphere,color,...args);
  const box=(parent,color,...args)=>piece(parent,cube,color,...args);
  const field=(parent,n,make)=>Array.from({length:n},(_,i)=>make(parent,i));
  const tv=furnishings.find(([kind])=>kind==='tv');
  const show=television(scene,tv[1],tv[2]);

  // The indoor model shares geometry with the park but has its own fabrics.
  const fabrics=new Map();
  avatar.traverse(obj=>{
    if(!obj.isMesh)return;
    const i=outfits[0].indexOf(obj.material.color.getHex());
    if(i<1)return;
    if(!fabrics.has(i))fabrics.set(i,obj.material.clone());
    obj.material=fabrics.get(i);
  });
  const hats=field(parts.Head,4,group);
  for(const s of [-1,1]){
    oval(hats[1],0x87ce44,s*.112,.52,0,.33,.14,.18).rotation.z=s*.63;
    oval(hats[2],0x5362a9,s*.3,.348,0,.296,.296,.18);
    oval(hats[2],0xffc297,s*.3,.348,.064,.186,.186,.094);
    oval(hats[3],0xff95a9,s*.165,.561,0,.214,.57,.175).rotation.z=-s*.25;
    oval(hats[3],0xffead5,s*.173,.605,.06,.117,.372,.092).rotation.z=-s*.25;
  }
  let outfit=-1;
  function dress(index){
    if(index===outfit)return;
    outfit=index;
    for(const [i,mat] of fabrics)mat.color.setHex(outfits[index][i]);
    hats.forEach((hat,i)=>hat.visible=i===index);
  }
  parts.Lantern.visible=parts.Bag.visible=false;

  const blanket=group(scene);
  const drape=round.clone();
  const pos=drape.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i);
    pos.setY(i,pos.getY(i)-.73*x*x);
  }
  drape.computeVertexNormals();
  const quilt=piece(blanket,drape,0xffaa88,0,0,0,1,.6,1.33);
  piece(blanket,drape,0xfff3d5,0,.024,-.532,1.01,.613,.23);
  for(const z of [.395,.47])piece(blanket,drape,0xffe4b9,0,.007,z,1,.609,.038);
  const zMap=texture(96,96,c=>{
    c.font='bold 78px sans-serif';c.lineWidth=11;c.lineJoin='round';
    c.strokeStyle='#5f4877';c.strokeText('Z',23,76);
    c.fillStyle='#fffad7';c.fillText('Z',23,76);
  });
  const dreams=field(scene,3,parent=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:zMap,depthTest:false}));
    sprite.renderOrder=5;parent.add(sprite);return sprite;
  });

  const food=field(actor,3,group);
  oval(food[0],0xd78b38,0,0,0,.215,.214,.077);
  for(let i=0;i<6;i++)oval(food[0],0x713b23,Math.cos(i*2.4)*.075*i/6,Math.sin(i*2.4)*.075,.036,.034,.036,.018);
  oval(food[1],0xf44751,0,0,0,.174,.216,.164);
  oval(food[2],0xff9228,0,0,0,.213,.186,.21);
  for(let i=1;i<3;i++){
    for(const s of [-1,1])oval(food[i],0x439146,s*.038,.094,0,.112,.048,.09).rotation.z=s*.32;
  }
  for(let i=0;i<5;i++)oval(food[1],0xffe889,.044*Math.sin(i*2),.056*Math.cos(i*2.51),.071,.015,.027,.017);

  const sink=group(scene);
  const stream=box(sink,0x76d2ee,.106,.79,0,.04,.221,.045);
  const bubbles=field(sink,16,(parent,i)=>{
    const obj=group(parent);
    const bubble=oval(obj,0xade8f7,0,0,0,1,1,1);
    bubble.material.transparent=true;bubble.material.opacity=.78;
    oval(obj,0xffffff,.185,.217,.325,.245,.245,.245);
    return obj;
  });

  // Close the entire room, even in a wide shot. No character is drawn inside.
  const privateRoom=group(scene);
  box(privateRoom,0x436968,0,.81,0,1,1.62,1);
  box(privateRoom,0xf5c790,0,1.63,0,1.024,.09,1.02);
  box(privateRoom,0x719d8d,0,1.69,0,.967,.04,.966);
  const door=group(scene);
  box(door,0xffdca0,0,.794,0,1.1,1.588,.1);
  box(door,0xad6647,0,.754,.053,.96,1.5,.08);
  for(let i=-2;i<3;i++)box(door,0xd58d56,i*.183,.758,.093,.17,1.47,.026);
  oval(door,0xffdc76,.336,.68,.151,.122,.122,.13);
  box(door,0x235269,0,1.074,.115,.67,.47,.032);
  oval(door,0xffcf47,-.048,1.03,.152,.349,.192,.05);
  oval(door,0xffcf47,.054,1.146,.163,.187,.19,.052);
  oval(door,0x342840,.082,1.171,.195,.032,.032,.02);
  oval(door,0xff8051,.164,1.132,.184,.106,.051,.035);
  oval(door,0xf47d61,0,.726,.113,.087,.087,.06);

  const garden=group(scene);
  const [,potX,potZ]=furnishings.find(([kind])=>kind==='pot');
  garden.position.set(potX,0,potZ);
  const blooms=field(garden,3,(parent,i)=>{
    const stem=group(parent);
    stem.position.set([0,-.179,.16][i],.55,i?.12:0);
    oval(stem,0x4d9a51,0,.28,0,.044,.68,.044);
    const flower=group(stem);
    flower.position.y=.594;flower.rotation.x=-.54;
    const petals=field(flower,7,(f,j)=>{
      const a=j*pi*2/7;
      const p=oval(f,0xff86a4,.129*Math.sin(a),.129*Math.cos(a),0,.133,.214,.119);
      p.rotation.z=-a;return p;
    });
    oval(flower,0xffaf28,0,0,.074,.207,.207,.11);
    for(const s of [-1,1])oval(flower,0x433144,s*.039,.006,.127,.018,.03,.019);
    return {stem,petals};
  });
  const can=group(scene);
  oval(can,0x448bb3,0,0,0,.34,.316,.32);
  oval(can,0x77c3cd,0,.136,0,.275,.051,.267);
  box(can,0x448bb3,-.195,.075,0,.297,.079,.084).rotation.z=-.55;
  const handle=piece(can,new T.TorusGeometry(.102,.024,8,24),0x448bb3,.192,.023,0,1,1,1);
  handle.rotation.y=.28;
  const drops=field(scene,7,parent=>oval(parent,0x6adaff,0,0,0,.043,.075,.043));

  // Each shot returns its focus, viewing direction, minimum height and width.
  function pose(home,reduced){
    const {p,active:a,prefs}=home,kind=a?.kind;
    const t=reduced?0:a?.elapsed||0;
    dress(prefs.outfit);
    show(a,t);
    actor.visible=kind!=='toilet';
    actor.position.set(p.x,.015,p.z);actor.rotation.set(0,home.face,0);
    shade.visible=!['rest','snack','tv'].includes(kind);
    parts.Lantern.visible=false;
    blanket.visible=kind==='rest';
    parts.LeftLeg.visible=parts.RightLeg.visible=!blanket.visible;
    dreams.forEach(obj=>obj.visible=blanket.visible);
    food.forEach((obj,i)=>obj.visible=kind==='snack'&&a.index===i);
    sink.visible=kind==='wash';
    privateRoom.visible=door.visible=kind==='toilet';
    can.visible=kind==='garden';
    drops.forEach(obj=>obj.visible=can.visible&&prefs.water>0&&t<1.12);
    blooms.forEach(({stem,petals},i)=>{
      stem.visible=i<prefs.water;
      if(!stem.visible)return;
      stem.scale.setScalar((i?.76:1)*(can.visible&&i===prefs.water-1&&!reduced?Math.min(1,.32+t*1.22):1));
      stem.rotation.z=[0,.41,-.41][i]+Math.sin(t*2+i)*.046;
      for(const petal of petals)petal.material.color.setHex([0xff6995,0xfff5da,0xa486ff][(i+home.petals)%3]);
    });
    if(!a)return;
    const {cx:x,cz:z,index}=a;
    const arms=(lift,curl)=>{
      parts.RightArm.rotation.set(-lift,0,-curl);
      parts.LeftArm.rotation.set(-lift,0,curl);
    };
    switch(kind){
      case 'rest':{
        const bx=x+(a.w>1.8?-.49:x>3?-.12:0),bz=z-a.d/2+1.53;
        actor.position.set(bx,1.036+Math.sin(t*2)*.01,bz);
        actor.rotation.set(-pi/2,0,0);
        for(const eye of eyes)eye.scale.y=.008;
        parts.Head.rotation.y=.18;parts.Torso.rotation.x=0;
        blanket.position.set(bx,.97,bz+.069);
        blanket.scale.x=a.w>1.8?.964:1.13;
        quilt.material.color.setHex(furnishings.find(([k,u])=>k==='bed'&&u===x)[5]);
        dreams.forEach((s,i)=>{
          const f=(t*.48+i/3)%1;
          s.position.set(bx+.28+.28*f,1.41+.47*f,bz-.86);
          s.scale.setScalar(.12+.23*f);s.material.opacity=1-f*f;
        });
        return [[bx,1,z],[.93,2.4,1.36],3.66,2.76];
      }
      case 'tv':
        actor.position.set(x+.381,.315,z+.39);actor.rotation.y=0;
        parts.Head.rotation.y=.13*Math.sin(2*t);
        return [[x,.93,8.36],[-.42,.61,-1],3.9,4.09];
      case 'snack':{
        actor.position.set(9.42,.202,9.18);actor.rotation.y=-pi/2;
        const bite=reduced?.62:Math.sin(Math.min(pi,t*2.82))**2;
        arms(1.51+.231*bite,.319-.164*bite);
        parts.Head.rotation.x=.102+.091*bite;
        food[index].position.set(0,.968+.155*bite,.421+.062*bite);
        food[index].scale.setScalar(t>1.06?.69:1);
        return [[9.13,.876,9.18],[-.75,.59,1],2.56,2.23];
      }
      case 'dress':
        actor.rotation.y=.38+(reduced?0:pi*2*Math.min(t/.72,1));
        parts.LeftArm.rotation.z=-1.94+.22*Math.sin(5*t);
        return [[p.x,.817,p.z],[.21,.38,1],2.9,2.19];
      case 'wash':
        actor.rotation.y=-pi/2;
        actor.position.x=x+.537;
        parts.Torso.rotation.x=.034;
        arms(1.811,index===2?.08:.388);
        parts.RightArm.rotation.x+=Math.sin(14*t)*.107;
        parts.LeftArm.rotation.x-=Math.sin(14*t)*.107;
        sink.position.set(x,0,z);
        stream.visible=index===1;
        bubbles.forEach((obj,i)=>{
          obj.visible=index!==2;
          const f=(i*.29+t*.67)%1,r=i%3===1?.15:.08;
          obj.position.set(.181+.134*Math.sin(i*3.67),.701+f*(index===1?.165:.57),.18*Math.cos(i*5.2+t));
          obj.scale.setScalar(r*(1-.6*f));
        });
        return [[x+.257,.851,z],[-.35,.472,1],2.6,1.93];
      case 'toilet':{
        const [,,,l,b,r,f]=rooms.find(([name])=>name===a.room),right=l>9;
        privateRoom.position.set((l+r)/2,0,(b+f)/2);
        privateRoom.scale.set(r-l,1,f-b);
        door.position.set(right?r:2.77,0,right?3.405:f);
        door.rotation.y=right?pi/2:0;
        return [[door.position.x,.995,door.position.z],right?[1,.57,.17]:[.235,.56,1],3.09,2.61];
      }
      case 'garden':
        actor.rotation.y=-.96;actor.position.set(x+.832,.015,z+.118);arms(1.721,.31);
        can.position.set(x+.48,.721,z+.336);
        can.rotation.z=prefs.water&&t<1.12?.78:.07;
        drops.forEach((d,i)=>{
          const f=(t*1.6+i/7)%1;
          d.position.set(x+.115-.172*f,.663-.301*f,z+.263+.04*Math.sin(i*4));
        });
        return [[x+.27,.803,z+.12],[-.096,.483,1],2.86,2.52];
    }
  }
  return pose;
}
