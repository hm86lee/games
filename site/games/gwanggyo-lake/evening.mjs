import * as T from '../school-days/vendor/three.module.min.js';
import {deck,point,places,angle} from './walk.mjs';
import {texture} from './park.mjs';

const star=texture(64,64,c=>{
  const g=c.createRadialGradient(32,32,0,32,32,32);
  for(const [r,color] of [[0,'#ffffff'],[.14,'#fffcd5'],[.3,'#ffe28380'],[1,'#fffdd100']])g.addColorStop(r,color);
  c.fillStyle=g;c.fillRect(0,0,64,64);
});
export function evening(scene){
  // Two small point clouds. Density follows local company without socket ticks.
  function cloud(n,size){
    const geometry=new T.BufferGeometry();
    const attr=new T.BufferAttribute(new Float32Array(n*3),3);
    geometry.setAttribute('position',attr);
    const dots=new T.Points(geometry,new T.PointsMaterial({size,map:star,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending}));
    dots.frustumCulled=false;
    scene.add(dots);
    return (count,opacity,position)=>{
      dots.visible=count>0;
      if(!dots.visible)return;
      dots.material.opacity=opacity;
      for(let i=0;i<count;i++)position(attr,i);
      geometry.setDrawRange(0,count);attr.needsUpdate=true;
    };
  }
  const fireflies=cloud(58,.165),shower=cloud(144,.43);
  let gathering=0;
  const rings=Array.from({length:9},()=>{
    const ring=new T.Mesh(new T.RingGeometry(.94,1,64),new T.MeshBasicMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.visible=false;
    scene.add(ring);return ring;
  });
  let cursor=0;
  function note(n){
    const ring=rings[cursor++%rings.length];
    const p=point(places[1].angle+(n-1)*.1,25.5);
    ring.position.set(p.x,.045,p.z);
    ring.material.color.setHex([0x86ffd8,0xffde62,0xff847f][n]);
    ring.visible=true;ring.userData.age=0;
  }
  function update(view,dt,t,now,actor,guests){
    for(const ring of rings)if(ring.visible){
      const age=ring.userData.age+=dt;
      ring.scale.setScalar(view.reduced?1.5:.16+age*1.85);
      ring.material.opacity=Math.max(0,1-age/2);
      if(age>=2)ring.visible=false;
    }
    let x=actor.position.x,z=actor.position.z,n=1;
    for(const {peer,actor:other} of guests.values()){
      if(!peer||peer.walking||view.walking||actor.position.distanceTo(other.position)>4)continue;
      x+=other.position.x;z+=other.position.z;n++;
    }
    gathering=Math.max(0,Math.min(1,gathering+dt*(n>1?.14:-.48)));
    const count=Math.ceil(gathering*(view.reduced?12:36+Math.min(22,n*4)));
    fireflies(count,Math.min(.95,gathering*2),(attr,i)=>{
      const a=i*2.4+.38*t;
      const r=.92+i%9*.23;
      attr.setXYZ(i,x/n+Math.cos(a)*r,deck+.21+i%7*.32+Math.sin(t*1.4+i)*.24,z/n+Math.sin(a)*r);
    });
    const age=(now-(view.light?.complete||-Infinity))/1000;
    const a=angle(view.p);
    shower(age>=0&&age<9?(view.reduced?32:144):0,Math.min(1,age,9-age),(attr,i)=>{
      const r=27-(i%19)*.77,dir=a+.59*Math.sin(i*17.21+t*.18);
      const h=view.reduced?.3:((i*.618+age*.24)%1)**2*5;
      attr.setXYZ(i,Math.sin(dir)*r,h+.21,Math.cos(dir)*r);
    });
  }
  return {note,update};
}
