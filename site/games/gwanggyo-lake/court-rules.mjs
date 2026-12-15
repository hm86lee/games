import {clamp} from './walk.mjs';

// Game numbers follow the park's 0–9 invitations. Basketball stays local.
export const HOCKEY=10,GOMOKU=11,SOCCER=12,BASKET=13;
export const sportNames={[HOCKEY]:'에어하키',[GOMOKU]:'오목',[SOCCER]:'축구 승부차기',[BASKET]:'농구'};
export const duel=kind=>kind===HOCKEY||kind===GOMOKU||kind===SOCCER;
export const size=15,hockeyLimit=5;
export const targets=['좌상단','가운데 상단','우상단','좌하단','가운데 하단','우하단'];
export const rink={width:300,height:420,goal:112,pad:22,puck:12};
const {width:w,height:h,goal,pad,puck}=rink;
const tick=8;
const inside=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;

export function match(kind,now,first=0){
  const base={kind,first,turn:0,winner:null,votes:0};
  if(kind===GOMOKU)return {...base,board:'0'.repeat(size*size),last:-1};
  if(kind===SOCCER)return {...base,score:[0,0],picks:[-1,-1],history:[]};
  if(kind===HOCKEY){
    const state={...base,score:[0,0],time:now,hits:0};
    serve(state,first);
    return state;
  }
}
export const player=s=>(s.first+s.turn)%2;
function place(s,side,index){
  if(side!==player(s)||!inside(index,size*size)||s.board[index]!=='0')return;
  const stone=String(side+1);
  const board=s.board.slice(0,index)+stone+s.board.slice(index+1);
  const next={...s,board,last:index,turn:s.turn+1};
  for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
    const line=[index];
    for(const sign of [-1,1]){
      let x=index%size,y=Math.floor(index/size);
      while(true){
        x+=dx*sign;y+=dy*sign;
        if(!inside(x,size)||!inside(y,size)||board[y*size+x]!==stone)break;
        line.push(y*size+x);
      }
    }
    if(line.length>=5)return {...next,line,winner:side};
  }
  if(next.turn===size*size)next.winner=-1;
  return next;
}
function choose(s,side,target){
  if(!inside(target,targets.length)||s.picks[side]!==-1)return;
  const picks=s.picks.slice();
  picks[side]=target;
  if(picks[1-side]===-1)return {...s,picks};
  const kicker=player(s),score=s.score.slice(),turn=s.turn+1;
  const shot={kicker,kick:picks[kicker],save:picks[1-kicker]};
  if(shot.kick!==shot.save)score[kicker]++;
  const winner=turn<10?null:score[0]===score[1]?-1:score[0]>score[1]?0:1;
  return {...s,score,turn,winner,history:[...s.history,shot],picks:[-1,-1]};
}
// Only a completed kick may reveal both targets.
export function forPlayer(s,side){
  if(s.kind!==SOCCER)return s;
  const picks=s.picks.slice();
  picks[1-side]=-1;
  return {...s,picks};
}

export function padTarget(side,x,y){
  return [clamp(x,pad,w-pad),side?clamp(y,pad,h/2-pad):clamp(y,h/2+pad,h-pad)];
}
function serve(s,receiver){
  s.serve=s.time+1100;
  s.pads=[0,1].map(i=>{
    const x=w/2,y=i?62:h-62;
    return {x,y,tx:x,ty:y};
  });
  s.ball={x:w/2,y:h/2,vx:(s.turn%2?-1:1)*47,vy:receiver?-215:215};
}
function collide(s,p,dx,dy){
  const b=s.ball,x=b.x-p.x,y=b.y-p.y,d=Math.hypot(x,y);
  if(d>=pad+puck)return;
  const nx=d?x/d:0,ny=d?y/d:p.y<h/2?1:-1;
  b.x=p.x+nx*(pad+puck);b.y=p.y+ny*(pad+puck);
  const relative=(b.vx-dx)*nx+(b.vy-dy)*ny;
  if(relative>=0)return;
  b.vx-=1.9*relative*nx;b.vy-=1.9*relative*ny;
  const speed=Math.hypot(b.vx,b.vy)||1,scale=clamp(speed,210,560)/speed;
  b.vx*=scale;b.vy*=scale;
  // A grazing hit should still cross the table.
  if(Math.abs(b.vy)<70)b.vy=(b.vy<0?-1:1)*70;
  s.hits++;
}
function step(s){
  const dt=tick/1000,b=s.ball,live=s.time>=s.serve;
  if(live){b.x+=dt*b.vx;b.y+=dt*b.vy;}
  for(const p of s.pads){
    const x=p.tx-p.x,y=p.ty-p.y,f=Math.min(1,680*dt/(Math.hypot(x,y)||1));
    p.x+=x*f;p.y+=y*f;
    if(live)collide(s,p,x*f/dt,y*f/dt);
  }
  if(!live)return;
  if(b.x<puck||b.x>w-puck){
    b.vx=(b.x<puck?1:-1)*Math.abs(b.vx);
    b.x=clamp(b.x,puck,w-puck);
  }
  if(b.y>=puck&&b.y<=h-puck)return;
  if(Math.abs(b.x-w/2)<=goal/2-puck){
    const side=b.y<puck?0:1;
    s.turn++;s.score[side]++;s.scorer=side;
    if(s.score[side]===hockeyLimit)s.winner=side;
    else serve(s,1-side);
  }else{
    b.vy=(b.y<puck?1:-1)*Math.abs(b.vy);
    b.y=clamp(b.y,puck,h-puck);
  }
}
// Advance on input, with the same small fixed steps on both peers and the
// room. Cap catch-up after suspension, so a hidden tab cannot play a match.
export function advance(s,now){
  if(s.time<now-500)s.time=now-500;
  while(s.time+tick<=now&&s.winner===null){
    s.time+=tick;
    step(s);
  }
}
export function movePad(s,side,point){
  const [tx,ty]=padTarget(side,...point);
  Object.assign(s.pads[side],{tx,ty});
}

export function compete(s,side,input,now){
  if(s.winner!==null){
    if(input!=='again'||s.votes&(1<<side))return;
    const votes=s.votes|(1<<side);
    return votes===3?match(s.kind,now,1-s.first):{...s,votes};
  }
  if(s.kind===GOMOKU)return place(s,side,input);
  if(s.kind===SOCCER)return choose(s,side,input);
  if(s.kind===HOCKEY&&Array.isArray(input)&&input.length===2&&inside(input[0],w+1)&&inside(input[1],h+1)){
    const next=structuredClone(s);
    advance(next,now);
    if(next.turn===s.turn)movePad(next,side,input);
    return next;
  }
}

// A perfect release leads the moving hoop to its position at rim height.
export const flight=620;
export const level=score=>score>=3?2:1;
export const band=stage=>stage===1?.12:.09;
export const gaugeAt=(ms,stage)=>1-2*Math.abs((ms/(stage===1?1150:920))%2-1);
export const hoopAt=(ms,stage)=>stage===1?150:150+77*Math.sin(ms/540);
export function shoot(ms,stage){
  const gauge=gaugeAt(ms,stage);
  const made=Math.abs(gauge)<=band(stage);
  const x=hoopAt(ms+flight,stage)+(made?gauge*68:Math.sign(gauge)*(37+39*Math.abs(gauge)));
  return {ms,made,x};
}
