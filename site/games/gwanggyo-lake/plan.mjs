// 107㎡ ALT 1, expanded. x runs right and z runs down the small plan.
// Rectangles are [left, back, right, front]. Doorways are gaps in the walls.
export const slabs=[
  [0,1.6,3.6,10.4],[3.6,2,9.6,10.4],[9.6,0,16,10.4],[3.3,10.4,9,11.2]
];
export const rooms=[
  ['현관',1.1,5.2,0,1.6,2,7.2],
  ['공용 욕실',2.84,5.27,2,2.65,3.6,5.65],
  ['작은방',2.45,8.6,0,7.2,3.3,10.4],
  ['솜이 방',5.9,4.75,3.6,2,6.6,5.65],
  ['공부방',7.4,4.7,6.6,2,9.6,5.65],
  ['다용도실',4.8,8.5,3.3,7.2,5.9,11.2],
  ['주방',7.05,8.35,5.9,7.2,9,11.2],
  ['발코니',11.5,.85,9.6,0,11.8,1.65],
  ['드레스룸',14.15,1.08,11.8,0,16,1.65],
  ['안방 욕실',10.58,3.4,9.6,1.65,11.45,4.2],
  ['안방',12.3,4.4,9.6,0,16,5.65],
  ['거실',11.55,8.3,9,5.65,16,10.4]
];
export const entry={x:rooms[0][1],z:rooms[0][2]};
export function roomAt({x,z}){
  // The dining stools sit on the open side of the kitchen island.
  if(x>=9&&x<10&&z>=7.9&&z<10.4)return '주방';
  return rooms.find(([,,,l,t,r,b])=>x>=l&&x<r&&z>=t&&z<b)?.[0]||'복도';
}

// Lower the near side of each cutaway so that even a small character is visible.
export const walls=[
  // outer walls and window sills
  [0,1.6,0,10.4,1.82],[0,1.6,3.6,1.6,1.82],[3.6,1.6,3.6,2,1.82],
  [3.6,2,9.6,2,1.82],[9.6,0,9.6,2,1.82],[9.6,0,16,0,1.82],
  [16,0,16,10.4,.48],[16,10.4,9,10.4,.32],[9,10.4,9,11.2,.42],
  [9,11.2,3.3,11.2,.32],[3.3,11.2,3.3,10.4,.42],[3.3,10.4,0,10.4,.32],
  // entry, shared bathroom, three rooms off the corridor
  [2,2.65,3.6,2.65,1.12],[2,2.65,2,5.65,.98],[3.6,2,3.6,5.65,1.15],
  [2,5.65,2.24,5.65,.55],[3.3,5.65,5.45,5.65,.55],
  [6.6,2,6.6,5.65,1.05],[7.75,5.65,9.6,5.65,.55],
  [0,7.2,2.05,7.2,.95],[3.3,7.2,3.3,10.4,1.07],
  // utility room and galley kitchen
  [3.3,7.2,5.05,7.2,.72],[5.9,7.2,5.9,9.78,.91],
  // master suite, bath, balcony and dressing area
  [9.6,1.65,9.6,5.65,.99],[9.6,1.65,11.8,1.65,.88],
  [11.8,0,11.8,.4,1.12],[13,1.65,16,1.65,1.06],
  [11.45,1.65,11.45,2.86,.95],[11.45,3.95,11.45,4.2,.72],
  [9.6,4.2,11.45,4.2,.63],[10.97,5.65,16,5.65,.68]
];
export const thickness=.14;

// Furniture footprints. The renderer builds each piece on its own rectangle.
export const furnishings=[
  ['cabinet',.56,2.05,1.12,.6],['plant',.57,6.61,.63,.63],
  ['tub',2.8,3.1,1.19,.55],['basin',2.34,3.88,.44,.54],['toilet',2.435,4.73,.65,.48],
  ['bed',.91,8.63,1.34,2.32,0x75babc],['side',1.99,7.8,.56,.6],
  ['bed',4.53,3.49,1.3,2.41,0xef887c],['side',5.67,2.66,.65,.66],
  ['desk',8.06,2.61,2.26,.81],['chair',8.02,3.48,.65,.62],
  ['shelf',9.18,4.57,.51,1.62],
  ['washer',3.93,7.98,.86,.91],['cabinet',3.87,10.68,.79,.7],
  ['counter',6.3,8.5,.69,2.6],['fridge',6.35,10.53,.88,.94],
  ['island',8.62,9.42,.83,3.11],['stool',9.42,9.18,.61,.61],['stool',9.42,10.02,.61,.61],
  ['plant',10.17,.78,.84,.84],['pot',10.97,.64,.55,.55],
  ['closet',14.48,.43,2.58,.58],
  ['tub',10.52,2.09,1.39,.55],['basin',9.98,2.87,.45,.54],['toilet',10.02,3.62,.6,.48],
  ['bed',14.55,3.19,2.08,2.5,0x84ac89],['side',13.1,2.27,.57,.62],
  ['sofa',13.02,6.52,3.52,1.34],['lamp',15.29,6.23,.52,.52],
  ['plant',15.35,9.61,.8,.8],['table',13.27,8.44,1.84,.96],
  ['tv',13.02,9.91,2.6,.51]
];

const pad=.235;
const blocks=[
  ...walls.map(([x,z,u,v])=>[(x+u)/2,(z+v)/2,Math.abs(x-u)+thickness,Math.abs(z-v)+thickness]),
  ...furnishings.map(([,x,z,w,d])=>[x,z,w,d])
].map(([x,z,w,d])=>[x-w/2-pad,z-d/2-pad,x+w/2+pad,z+d/2+pad]);

const onFloor=(x,z)=>slabs.some(([l,t,r,b])=>x>=l&&x<=r&&z>=t&&z<=b);
export function walkable(x,z){
  return onFloor(x,z)&&!blocks.some(([l,t,r,b])=>x>l&&x<r&&z>t&&z<b);
}

export function stepInside(p,dx,dz){
  let {x,z}=p;
  const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.09);
  for(let i=0;i<steps;i++){
    if(walkable(x+dx/steps,z))x+=dx/steps;
    if(walkable(x,z+dz/steps))z+=dz/steps;
  }
  return {x,z};
}

// A clear segment must miss the interior of every padded rectangle.
function clear(p,q){
  return !blocks.some(([l,t,r,b])=>{
    const dx=q.x-p.x,dz=q.z-p.z;
    if(!dx&&(p.x<=l||p.x>=r)||!dz&&(p.z<=t||p.z>=b))return false;
    const startX=dx?((dx>0?l:r)-p.x)/dx:0,endX=dx?((dx>0?r:l)-p.x)/dx:1;
    const startZ=dz?((dz>0?t:b)-p.z)/dz:0,endZ=dz?((dz>0?b:t)-p.z)/dz:1;
    return Math.max(startX,startZ,0)<Math.min(endX,endZ,1);
  });
}

// Visibility graph around furniture and door jambs, built once on first tap.
let corners,edges;
function buildGraph(){
  corners=[];
  for(const [l,t,r,b] of blocks){
    for(const x of [l-.015,r+.015])for(const z of [t-.015,b+.015]){
      if(walkable(x,z))corners.push({x,z});
    }
  }
  edges=corners.map(p=>corners.filter(q=>p!==q&&clear(p,q)));
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function besideFurniture(goal){
  const {x,z}=goal,room=roomAt(goal);
  // Project onto free edges first. A corner across a partition can be closer
  // than the foot of the bed, but it belongs to a different room.
  const candidates=corners.slice();
  for(const [l,t,r,b] of blocks){
    if(x<l||x>r||z<t||z>b)continue;
    candidates.push({x:l-.015,z},{x:r+.015,z},{x,z:t-.015},{x,z:b+.015});
  }
  let closest,best=2;
  for(const p of candidates){
    const d=distance(p,goal);
    if(d<best&&roomAt(p)===room&&walkable(p.x,p.z)){closest=p;best=d;}
  }
  return closest;
}
export function routeInside(start,goal){
  if(!onFloor(goal.x,goal.z))return [];
  if(!corners)buildGraph();
  if(!walkable(goal.x,goal.z))goal=besideFurniture(goal);
  if(!goal)return [];
  if(clear(start,goal))return [goal];
  const costs=new Map([[start,0]]),prev=new Map(),open=new Set([start]);
  while(open.size){
    let best=Infinity,p;
    for(const q of open){
      const score=costs.get(q)+distance(q,goal);
      if(score<best){best=score;p=q;}
    }
    if(clear(p,goal)){
      const path=[goal];
      for(;p!==start;p=prev.get(p))path.unshift(p);
      return path;
    }
    open.delete(p);
    const next=p===start?corners.filter(q=>clear(start,q)):edges[corners.indexOf(p)];
    for(const q of next){
      const cost=costs.get(p)+distance(p,q);
      if(cost>=(costs.get(q)??Infinity))continue;
      costs.set(q,cost);prev.set(q,p);open.add(q);
    }
  }
  return [];
}
