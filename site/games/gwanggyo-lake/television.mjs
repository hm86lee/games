import * as T from '../school-days/vendor/three.module.min.js';
import {texture} from './park.mjs';

// Little programmes painted directly onto the TV, including when offline.
export function television(scene,x,z){
  const map=texture(512,280,()=>{});
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const screen=new T.Mesh(new T.PlaneGeometry(2.2,1.21),new T.MeshBasicMaterial({map}));
  screen.position.set(x,1.18,z-.077);screen.rotation.y=Math.PI;scene.add(screen);
  const c=map.image.getContext('2d');
  const oval=(color,x,y,w,h=w,rotation=0)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,rotation,0,2*Math.PI);c.fill();
  };
  function sky(from,to){
    const g=c.createLinearGradient(0,0,0,280);
    g.addColorStop(0,from);g.addColorStop(1,to);
    c.fillStyle=g;c.fillRect(0,0,512,280);
  }
  function sea(t){
    sky('#58d4de','#173d85');
    for(let i=0;i<28;i++){
      const x=i*19,y=259+Math.sin(i)*9;
      oval('#278479',x,y,9,23+i%4*7,.34*Math.sin(t+i));
      oval('#30b496',x+9,y+10,8,34,-.4);
      oval('#bbe9ff99',i*113%512,260-(t*28+i*45)%280,3+i%5);
    }
    for(let i=0;i<5;i++){
      const s=i===0?1.32:.73,dx=(170+i*169+t*(46+i*11))%690-80;
      c.save();c.translate(i%2?512-dx:dx,[142,59,198,104,74][i]+Math.sin(t*2+i)*16);
      c.scale(i%2?-s:s,s);
      const color=['#ff9748','#ffd551','#ee819b'][i%3];
      oval(color,-39,0,15,21+Math.sin(t*5)*4);
      oval(color,0,0,37,26);oval('#fff4c8',-6,0,9,25.6);
      oval('white',18,-3,8);oval('#292947',20,-3,5);
      c.restore();
    }
  }
  function space(t){
    sky('#21214d','#744098');
    for(let i=0;i<73;i++)oval('#fff8cc',512-(i*97+t*19)%512,i*53%280,1+i%3);
    oval('#ffa37e',395,92,57);
    c.lineWidth=10;c.strokeStyle='#ffda90';c.beginPath();c.ellipse(395,92,86,14,-.34,0,Math.PI*2);c.stroke();
    oval('#79badc',117,310,180,96);
    c.save();c.translate(197+Math.sin(t*.6)*64,127+Math.sin(t*1.6)*24);c.rotate(-.58);
    oval('#ffcb3c',-65,0,31+Math.sin(t*16)*7,12);
    oval('#fe646d',-32,0,19,42);
    oval('#fff4db',0,0,58,28);oval('#ff655e',41,0,17,20);
    oval('#284881',5,0,18);oval('#75ddff',5,0,12);c.restore();
  }
  function lake(t){
    sky('#ff9791','#ffe8a2');oval('#fff5bb',361,94,51);
    for(let i=0;i<8;i++)oval('#86729b',i*90,162,87,35+i%3*14);
    c.fillStyle='#43a5b3';c.fillRect(0,153,512,130);
    for(let i=0;i<32;i++)oval('#96d4cb',550-(i*87+t*31)%590,158+i*19%119,19,2);
    for(let i=0;i<3;i++){
      c.save();c.translate((t*38+598-i*109)%920-206,186+i*20+Math.sin(t*3+i)*5);
      if(i)c.scale(.64,.64);
      const coat=i?'#ffdc68':'#fff6d7';
      oval('#367da3',0,24,55,6);oval(coat,0,0,47,23);
      oval('#ff864b',52,-21,18,6);oval(coat,30,-24,23);
      oval('#372337',39,-29,4);oval('#ffc088',-7,0,24,13,.25);c.restore();
    }
  }
  let last='';
  return (a,t)=>{
    screen.visible=a?.kind==='tv';
    if(!screen.visible)return;
    const frame=a.index+'-'+Math.floor(t*15);
    if(last===frame)return;
    last=frame;
    [sea,space,lake][a.index](t);
    c.fillStyle='#142543aa';c.beginPath();c.roundRect(17,14,68,31,14);c.fill();
    c.font='bold 18px sans-serif';c.fillStyle='white';c.fillText('CH '+(a.index+1),29,36);
    map.needsUpdate=true;
  };
}
