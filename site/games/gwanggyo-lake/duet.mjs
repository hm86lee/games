import {angle,delta,point,places,clamp} from './walk.mjs';

import {games,HIDE} from './outings.mjs';
export const actions=['하이파이브','함께 인사','함께 춤추기','나란히 앉기','기념사진','같이 산책',...games];
export const FIVE=0,BOW=1,DANCE=2,SIT=3,PHOTO=4,WALK=5;
export const durations=[3600,3700,7600,0,9000,0];
const smooth=x=>x*x*(3-2*x);

// Packet coordinates are centimetres. Keep the leftmost walker on the left
// when forming a pair, including across the -pi/pi seam.
export function begin(ask,a,b,now){
  const [x,z]=a.p,[u,v]=b.p;
  const center=Math.atan2(x+u,z+v),at=now+400;
  const kind=ask.kind;
  const order=kind===WALK?(Math.hypot(x,z)>Math.hypot(u,v)?-1:1):delta(Math.atan2(x,z),Math.atan2(u,v))<0?-1:1;
  const pair={key:ask.key,ids:ask.ids,kind,at,order,center,starts:[a.p,b.p],
    end:durations[kind]?at+durations[kind]:0};
  if(kind===PHOTO)pair.poses=[0,0];
  if(kind===WALK)pair.arc=.21;
  return pair;
}
export function journey(pair,dest,now){
  const center=heading(pair,now);
  return {...pair,center,arc:delta(center,places[dest].angle),at:now+300,dest};
}
function heading(pair,now){
  const elapsed=Math.max(0,now-pair.at-(pair.dest==null?850:0));
  return pair.center+Math.sign(pair.arc)*Math.min(Math.abs(pair.arc),elapsed*.000155);
}

export function sample(pair,index,now){
  const {kind,center,order,starts,at}=pair;
  const side=(index?1:-1)*order;
  const t=(now-at)/1000;
  const mix=pair.dest!=null?1:smooth(clamp(t/.85,0,1));
  const [sx,sz,sf]=starts[index];
  if(kind>=HIDE)return {x:sx/100,z:sz/100,face:sf/100,walking:false,seated:false};
  let a=center,face=center,walking=false;
  let r=32.65;
  if(kind===WALK){
    a=heading(pair,now);
    r=32.96+side*.59;
    walking=t>=(pair.dest==null?.85:0)&&Math.abs(a-center)+.00001<Math.abs(pair.arc);
    face=walking?a+Math.sign(pair.arc)*Math.PI/2:a+Math.PI;
  }else if(kind===SIT){
    // The bench mesh owns the final seat offsets. Keep a valid stand-up point.
    a=-.086+side*.018;
    face=Math.PI;
  }else{
    const half=kind===FIVE?.65:kind===BOW?1.02:kind===DANCE?.89:.68;
    a+=side*half/r;
    if(kind===FIVE||kind===BOW)face=center-side*Math.PI/2;
  }
  const target=point(a,r);
  const from={x:sx/100,z:sz/100};
  const start=angle(from),radius=Math.hypot(from.x,from.z);
  // Move out to the clear lane before crossing the bench, never cut a chord.
  // First open the two radial lanes, then close the gap along the arc.
  const radial=radius+(r-radius)*Math.min(1,mix*2);
  const slide=kind===WALK?Math.max(0,mix*2-1):mix;
  const pos=mix===1?target:point(start+delta(start,a)*slide,radial);
  const seated=kind===SIT&&mix===1;
  return {...pos,face:sf/100+delta(sf/100,face)*mix,walking:walking||t>0&&mix<1&&
    Math.hypot(target.x-from.x,target.z-from.z)>.18,seated};
}
export function packet(pair,i,now){
  const p=sample(pair,i,now);
  return [Math.round(p.x*100),Math.round(p.z*100),Math.round(delta(0,p.face)*100),p.seated?2:p.walking?1:0];
}
