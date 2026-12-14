import * as T from '../school-days/vendor/three.module.min.js';
import {clamp} from './walk.mjs';
import {texture,shadow,glow} from './park.mjs';
import {fieldWidth,fieldDepth} from './profile.mjs';
import {sky,lightSky} from './water.mjs';

function track(){
  return texture(2048,1366,(c,w,h)=>{
    c.fillStyle='#8cba72';c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(w/24,h/16);
    for(let i=-12;i<12;i+=2){c.fillStyle='#ffffff14';c.fillRect(i,-8,1,16);}
    function lane(r,width,color){
      c.beginPath();c.arc(4,0,r,-Math.PI/2,Math.PI/2);c.arc(-4,0,r,Math.PI/2,-Math.PI/2);
      c.closePath();c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    lane(5.7,2.65,'#c86448');
    for(let i=0;i<=3;i++)lane(4.46+i*.83,.05,'#fff4d3');
    c.fillStyle='#fff8db';c.fillRect(-4,4.4,.15,2.62);
    c.font='bold .55px sans-serif';c.textAlign='center';
    for(let i=0;i<3;i++)c.fillText(i+1,-4.5,5.06+i*.83);
    c.lineWidth=.07;c.strokeRect(-6.4,-3.65,12.8,7.3);
    c.fillRect(-.04,-3.65,.08,7.3);c.beginPath();c.arc(0,0,1.72,0,2*Math.PI);c.stroke();
    for(const s of [-1,1])c.strokeRect(s*6.4,-1.97,-s*1.58,3.94);
  });
}

export function schoolyard(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.1,360);
  scene.fog=new T.FogExp2(0xabcdef,.018);
  const dome=sky(scene),sun=new T.DirectionalLight(),ambient=new T.HemisphereLight(0xffffff,0xe9bcc4);
  sun.position.set(-5,9,4);scene.add(sun,ambient);
  const cube=new T.BoxGeometry(),ball=new T.DodecahedronGeometry(1);
  const materials=new Map();
  function block(color,x,y,z,w,h,d,geo=cube){
    if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color}));
    const m=new T.Mesh(geo,materials.get(color));
    m.scale.set(w,h,d);m.position.set(x,y,z);scene.add(m);return m;
  }
  const floor=new T.Mesh(new T.PlaneGeometry(24,16),new T.MeshLambertMaterial({map:track()}));
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  block(0x75a563,0,-.13,0,140,.24,140);
  // Three storeys, a central entrance and a clock tower above the playground.
  block(0xf2cd91,0,3.6,-17,27,7.2,4);
  for(let j=0;j<3;j++){
    block(0xbf6942,0,2.4*j+2.35,-17,27.6,.22,4.6);
    for(let i=-5;i<=5;i++)if(i){
      block(0x53738b,i*2.42,1.22+j*2.4,-14.9,2.02,1.46,.11);
      block(0xf4e5c4,i*2.42,1.22+j*2.4,-14.82,.09,1.48,.08);
    }
  }
  block(0xe78c5c,0,4.27,-14.68,4.56,8.54,1.85);
  block(0x468893,0,1.15,-13.72,3.45,2.3,.21);
  block(0xffcf66,0,2.46,-13.27,5.22,.32,2.4);
  block(0x386373,0,8.58,-14.6,5,.25,2.32);
  const sign=texture(768,144,(c,w,h)=>{
    c.fillStyle='#275c68';c.fillRect(0,0,w,h);
    c.fillStyle='#fff6ca';c.font='bold 78px sans-serif';c.textAlign='center';
    c.fillText('광교호수초등학교',w/2,101);
  });
  const plaque=new T.Mesh(new T.PlaneGeometry(7.6,1.425),new T.MeshBasicMaterial({map:sign}));
  plaque.position.set(0,4.16,-13.54);scene.add(plaque);
  const clock=block(0xfff4cf,0,6.61,-13.68,1.1,1.1,.13,new T.SphereGeometry(1,32,12));
  const hands=[.51,.82].map(h=>{
    const pivot=new T.Group(),hand=block(0x253652,0,h/2,0,.088,h,.045);
    pivot.add(hand);pivot.position.copy(clock.position);pivot.position.z+=.15;scene.add(pivot);return pivot;
  });
  const lamps=[];
  for(const s of [-1,1]){
    for(let i=-3;i<=4;i++){
      const x=s*(14.4+Math.sin(i)),z=i*3.5-3;
      block(0x996039,x,1,z,.39,2.38,.4);
      block(i%2?0x479979:0x7ab656,x,2.92,z,1.67,2.01,1.6,ball);
      shadow(scene,4,2.5).position.set(x,.01,z);
    }
    block(0x418190,s*12.35,2.94,-8.3,.12,5.88,.12);
    block(0xffefb1,s*12.35,5.99,-8.3,1.55,.45,.38);
    lamps.push(glow(scene,s*12.35,5.91,-8,4,0xffca67));
    for(const z of [-9.8,-10.32])block(0x8e5239,7*s,.41,z,3.33,.22,.55);
    block(0xd59250,7*s,.92,-10.55,3.42,.74,.16);
    for(const j of [-1,1])block(0x3b595b,7*s+j*1.3,.2,-10,.23,.4,.64);
    for(const j of [-1,1])block(0xf9f6dd,s*11.57,1,j*1.49,.1,2,.1);
    block(0xf9f6dd,s*11.57,2,0,.1,.1,3.08);
  }
  const bunting=[];
  for(let i=-10;i<=10;i++){
    const flag=block([0xff7959,0xffd55a,0x45bbba,0x80a0ee][(i+10)%4],i*1.26,3.34+i*i*.018,-9.4,.47,.79,.06,new T.ConeGeometry(1,1,3));
    flag.rotation.z=Math.PI;bunting.push(flag);
  }
  for(const s of [-1,1])block(0xebe1b3,s*12.9,2.85,-9.4,.072,5.7,.072);
  const goal=new T.Mesh(new T.RingGeometry(.33,.43,40),new T.MeshBasicMaterial({color:0xffefa6}));
  goal.rotation.x=-Math.PI/2;scene.add(goal);
  function draw(renderer,aspect,yard,period,time,now){
    lightSky(scene,dome,sun,ambient,period);
    for(const lamp of lamps)lamp.visible=period.stars>.05;
    const hours=now/3600000+9;
    hands[0].rotation.z=-hours*Math.PI/6;hands[1].rotation.z=-hours*Math.PI*2;
    bunting.forEach((m,i)=>m.rotation.x=.28*Math.sin(time*2.65+i*.44));
    const {x,z}=yard.p;
    goal.visible=!!yard.goal;
    if(yard.goal)goal.position.set(yard.goal.x,.018,yard.goal.z);
    camera.aspect=aspect;
    camera.fov=aspect<.85?64:52;
    const up=yard.overview;
    scene.fog.density=up?.006:.014;
    const dist=up?Math.max(21,22/aspect):aspect<.85?10:8;
    camera.position.set(up?0:x,dist*(up?.83:.51),(up?0:z)+dist*(up?.61:.86));
    camera.lookAt(up?0:x,up?0:1,up?-1:z-1.3);
    dome.position.copy(camera.position);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    renderer.render(scene,camera);
  }
  const ray=new T.Raycaster();
  function floorPoint(x,y){
    ray.setFromCamera({x,y},camera);
    const hit=ray.intersectObject(floor)[0]?.point;
    if(hit)return {x:clamp(hit.x,-fieldWidth,fieldWidth),z:clamp(hit.z,-fieldDepth,fieldDepth)};
  }
  return {scene,camera,draw,floorPoint};
}
