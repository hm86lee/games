import {stations} from './home-play.mjs';
import {HOME,PARK,YARD} from './profile.mjs';
import {roomAt} from './plan.mjs';
import {places,delta} from './walk.mjs';
import {HIDE,SOAP,BOAT,BOX,siteFor} from './outings.mjs';
import {sportNames,duel,BASKET} from './court-rules.mjs';

export const labels={
  ...sportNames,
  rest:'쿨쿨',tv:'TV 보기',snack:'간식 먹기',wash:'손 씻기',dress:'옷 갈아입기',garden:'꽃 가꾸기',
  [HIDE]:'숨바꼭질',[SOAP]:'비눗방울',[BOAT]:'보트 타기',[BOX]:'도시락',
  lantern:'랜턴 감기',leaves:'나뭇잎 연주',reflection:'물빛 놀이',watch:'동물 관찰'
};

// Only visual state goes on the wire. In particular the hiding spot, order,
// lunch contents and garden save never leave a solo player's browser.
export function activityPacket(view){
  const a=view.home?.active,g=view.game;
  if(a?.kind==='toilet'||view.walking)return;
  if(view.yard)return view.court?.playing?[view.court.playing]:undefined;
  if(g){
    if(g.kind===BOX&&a?.kind==='snack')return [BOX,a.id];
    if(g.kind===BOAT)return [BOAT,Math.round(g.at),g.lane,Math.round(g.from*1000),Math.round(g.turn),g.jet];
    if(g.kind===SOAP)return [SOAP,g.size,g.popped];
    return [g.kind];
  }
  if(a)return [a.id,a.index,a.step];
  if(view.home)return;
  if(view.watch!=null)return ['watch'];
  if(['lantern','leaves','reflection'].includes(view.mode))return [view.mode];
}

// Pair state is authoritative. Spectators never receive the pair's commands,
// session keys or puzzle state. A signed seat identifies each half of one hull.
export function spectatorGame(g,seat){
  if(g.kind===BOAT){
    const {kind,at,lane,from,turn,jet,jetAt}=g;
    return {kind,at,lane,from,turn,jet,jetAt,seat};
  }
  if(g.kind===SOAP)return {kind:SOAP,size:g.size,popped:g.popped};
  return {kind:g.kind};
}

// Decode only known actions at the matching station. Never accept a world
// transform from a player (including coordinates on a bed or in the water).
export function readActivity(data,p,space,now){
  if(!Array.isArray(data)||p[3]===3||p[3]===1)return;
  const [kind,...args]=data;
  const [x,z]=p,position={x:x/100,z:z/100};
  if(!args.every(Number.isSafeInteger))return;
  if(space===YARD){
    if(!args.length&&(duel(kind)||kind===BASKET))return {kind};
    return;
  }
  if(space===HOME){
    if(kind===BOX&&args.length<2&&roomAt(position)==='주방'){
      if(!args.length)return {kind};
      const table=stations[args[0]];
      if(table?.kind==='snack'&&Math.hypot(position.x-table.goal.x,position.z-table.goal.z)<.02)return {kind,station:table.id};
      return;
    }
    const s=Number.isInteger(kind)&&stations[kind];
    if(!s||s.kind==='toilet'||args.length!==2)return;
    if(Math.hypot(position.x-s.goal.x,position.z-s.goal.z)>.02)return;
    const [index,step]=args;
    if(index<0||index>(['tv','snack','wash'].includes(s.kind)?2:0)||step<0||step>255)return;
    return {kind:s.kind,station:kind,index,at:now};
  }
  if(space!==PARK)return;
  if(kind==='lantern'&&!args.length)return {kind};
  if(p[3]!==0)return;
  // Leave room for centimetre rounding at the edge of a stop.
  const stop=places.findIndex(site=>Math.abs(delta(Math.atan2(x,z),site.angle))<.156);
  if(stop<0)return;
  if(!args.length&&(kind==='watch'||kind==='leaves'&&stop===1||kind==='reflection'&&stop===3))return {kind};
  if(stop!==siteFor(kind))return;
  if((kind===HIDE||kind===BOX)&&!args.length)return {kind};
  if(kind===SOAP&&args.length===2){
    const [size,popped]=args;
    if(size>=0&&size<=2&&popped>=0&&popped<64)return {kind,size,popped};
  }
  if(kind===BOAT&&args.length===5){
    const [at,lane,from,turn,jet]=args;
    if(at<0||turn<at||turn>now+5000||Math.abs(lane)>1||Math.abs(from)>1000||jet<0||jet>2)return;
    return {kind,at,lane,from:from/1000,turn,jet,jetAt:at,seat:0};
  }
}
