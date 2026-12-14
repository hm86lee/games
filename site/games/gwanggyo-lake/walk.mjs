export const radius = 32;
export const deck = 0.85;
export const places = [
  {name:'어반레비 전망 데크', angle:0, action:'앉아 쉬기', icon:'bench'},
  {name:'광교호수초등학교 앞', angle:-2.16, action:'나뭇잎 연주', icon:'leaf'},
  {name:'버드나무 쉼터', angle:Math.PI, action:'오리에게 인사', icon:'duck'},
  {name:'힐스테이트 광교 수변길', angle:2.16, action:'물빛 만지기', icon:'wave'}
];
export const point = (a, r=radius) => ({x:Math.sin(a)*r,z:Math.cos(a)*r});
export const delta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const angle = p => Math.atan2(p.x,p.z);
export const clamp = (x,l,h) => Math.max(l,Math.min(h,x));
export const nearby = p => places.findIndex(site => Math.abs(delta(angle(p),site.angle)) < .155);
export const towers = Array.from({length:6},(_,i)=>2.04+i*.171);
export function nearHillstate(p){
  const bearing=angle(p);
  return Math.abs(Math.hypot(p.x,p.z)-radius)<2.85 && towers.some(a=>Math.abs(delta(bearing,a))<.1);
}

export function move(p, dx, dz) {
  let x=p.x+dx, z=p.z+dz;
  // Keep feet on the boardwalk and outside the bench.
  if (Math.abs(x+2.75)<1.55 && Math.abs(z-31)<.77) {
    if (Math.abs(p.x+2.75)>=1.55) x=p.x;
    else z=p.z;
  }
  return point(Math.atan2(x,z),clamp(Math.hypot(x,z),radius-2.3,radius+2.3));
}

// Follow the shorter arc, clearing the bench on the outer lane.
export function nextStep(p, goal, step) {
  const a=angle(p), gap=delta(a,angle(goal));
  const r=Math.hypot(p.x,p.z);
  // Leave the narrow space between the rail and the front of the bench
  // sideways before trying to reach the outer lane.
  if(Math.abs(gap)>.045 && p.z>0 && p.z<30.24 && p.x>=-4.65 && p.x<=-.92) {
    return {result:move(p,Math.sign(gap)*step,0),arrived:false,blocked:false};
  }
  const lane = Math.abs(gap)>.045 ? radius+.45 : Math.hypot(goal.x,goal.z);
  const offset = lane-r;
  const forward = Math.abs(offset)>.4 && Math.abs(gap)>.045 ? 0 : gap*r;
  const fraction = Math.min(1,step/Math.max(.0001,Math.hypot(offset,forward)));
  const next = point(a+forward*fraction/r,r+offset*fraction);
  const result=move(p,next.x-p.x,next.z-p.z);
  const arrived=Math.hypot(result.x-goal.x,result.z-goal.z)<.045;
  return {result,arrived,blocked:!arrived && Math.hypot(result.x-p.x,result.z-p.z)<.00001};
}

export const key='gwanggyo-lake.v1';
export function readState(raw) {
  let data;
  try { data=JSON.parse(raw); } catch {}
  const fresh={version:1,ticks:0,lit:false,sound:false,ambient:.45,effects:.65};
  if (data?.version!==1) return {...fresh,locked:data?.version>1};
  const ticks=Number.isInteger(data.ticks) && data.ticks>=0 && data.ticks<=6 ? data.ticks : 0;
  const level=k=> Number.isFinite(data[k]) ? clamp(data[k],0,1) : fresh[k];
  return {...fresh,ticks,lit:ticks===6 || data.lit===true,sound:data.sound===true,
    ambient:level('ambient'),effects:level('effects')};
}
export function wind(s) {
  const ticks=s.ticks%6+1;
  return {...s,ticks,lit:s.lit || ticks===6};
}
export function pullGesture() {
  let last, moved;
  return {
    start(x){ last=x; moved=false; },
    drag(x){
      if(last==null) return 0;
      const n=Math.trunc((x-last)/25);
      if(!n) return 0;
      moved=true;
      last+=n*25;
      return Math.abs(n);
    },
    finish(cancel=false){
      const tap=!cancel && !moved && last!=null;
      last=null;
      return tap;
    }
  };
}
