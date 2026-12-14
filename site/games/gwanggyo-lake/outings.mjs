// Shared by the park and LakeRoom. All times are on the room clock.
export const HIDE=6, SOAP=7, BOAT=8, BOX=9;
export const games=['숨바꼭질','왕비눗방울','무지개 보트','도시락 가게'];
export const foods=['딸기','귤','쿠키'];
export const lunchKey='gwanggyo-lake.picnic.v1';
export const course=32000;
export const siteFor=kind=>kind===SOAP?1:0;
export const validLunch=a=>Array.isArray(a)&&a.length===9&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=3);
export function unpack(raw){
  try{
    const data=JSON.parse(raw);
    if(data?.version===1&&validLunch(data.cells)&&data.cells.some(Boolean))return data.cells;
  }catch{}
  return null;
}
export function initial(kind,now,lead=0){
  const base={kind,lead,votes:0,at:now};
  switch(kind){
    case HIDE:return {...base,spot:-1,opened:0,trick:-1,peek:false,won:false};
    case SOAP:return {...base,size:0,popped:0};
    case BOAT:return {...base,lane:0,from:0,turn:now,jet:0,jetAt:now};
    case BOX:return {...base,order:0,cells:Array(9).fill(0),eaten:0};
  }
}
export const laneAt=(s,now)=>s.from+(s.lane-s.from)*Math.min(1,Math.max(0,(now-s.turn)/900));
export const lapAt=(s,now)=>Math.max(0,now-s.at)/course;
export function boatPosition(s,now){
  const angle=(lapAt(s,now)%1)*Math.PI*2,r=18+laneAt(s,now)*4;
  return {x:Math.sin(angle)*r,z:Math.cos(angle)*r,angle};
}
export const underArch=(s,now)=>s.jet&&s.jetAt<=now&&laneAt(s,now)<-.45&&Math.abs(lapAt(s,now)%1-.32)<.037;
export const swappable=(s,now)=>s.kind===HIDE?s.won:s.kind===BOAT?lapAt(s,now)>=1:s.kind===BOX?s.cells.some(Boolean):true;

// Commands are bounded integers or a single 3x3 food layout. Reject stale
// rounds, inappropriate roles and repeated actions without advancing state.
export function change(s,side,cmd,now){
  const first=s.lead===side,number=Number.isInteger(cmd);
  if(cmd===99&&swappable(s,now)&&!(s.votes&(1<<side))){
    const votes=s.votes|(1<<side);
    if(votes!==3)return {...s,votes};
    if(s.kind===BOAT)return {...s,lead:1-s.lead,votes:0,at:s.at+Math.floor(lapAt(s,now))*course};
    return initial(s.kind,now,1-s.lead);
  }
  if(s.kind===HIDE&&number&&!s.won){
    if(s.spot<0)return first&&cmd>=0&&cmd<3?{...s,spot:cmd}:null;
    if(!first&&cmd===3&&!s.peek)return {...s,peek:true};
    if(cmd<0||cmd>2||s.opened&(1<<cmd))return;
    if(first)return s.trick<0&&s.spot!==cmd?{...s,trick:cmd,trickAt:now}:null;
    return {...s,opened:s.opened|(1<<cmd),won:s.spot===cmd,seenAt:now};
  }
  if(s.kind===SOAP&&number){
    if(first&&cmd>=1&&cmd<=2&&(!s.size||now-s.at>350))return {...s,at:now,size:cmd,popped:0,split:null,burstAt:0};
    if(!first&&s.size&&cmd>=0&&cmd<6&&!(s.popped&(1<<cmd))){
      const big=s.size===2&&!(s.popped&32);
      if(big!==(cmd===5))return;
      // During the initial fan-out, still touching small bubbles pop together.
      const burst=cmd===5?32:now-(s.split??s.at)<280?31:1<<cmd;
      return {...s,popped:s.popped|burst,burstAt:now,last:cmd,...(cmd===5?{split:now}:{})};
    }
  }
  if(s.kind===BOAT&&number){
    if(first&&Math.abs(cmd)<=1&&s.lane!==cmd)return {...s,from:laneAt(s,now),turn:now,lane:cmd};
    if(!first&&cmd>=0&&cmd<=2)return {...s,jet:cmd,jetAt:now};
  }
  if(s.kind===BOX){
    if(!s.order)return !first&&number&&cmd>=1&&cmd<=3?{...s,order:cmd}:null;
    if(!s.cells.some(Boolean))return first&&validLunch(cmd)&&cmd.includes(s.order)?{...s,cells:cmd.slice()}:null;
    if(cmd===9)return {...s,eaten:0};
    if(number&&cmd>=0&&cmd<9&&s.cells[cmd])return {...s,eaten:s.eaten|(1<<cmd)};
  }
}
