// All presence lives on the sockets. No database rows or user profiles.
import {actions,begin,journey,packet,WALK,PHOTO,SIT} from '../../site/games/gwanggyo-lake/duet.mjs';
import {nickname} from '../../site/games/gwanggyo-lake/nickname.mjs';
import {checkChat,chatInterval,repeatInterval} from '../../site/games/gwanggyo-lake/chat-rules.mjs';
import {HIDE,SOAP,BOAT,initial,change,siteFor} from '../../site/games/gwanggyo-lake/outings.mjs';
import {readActivity,spectatorGame} from '../../site/games/gwanggyo-lake/activity.mjs';
import {nearby} from '../../site/games/gwanggyo-lake/walk.mjs';
import {duel,match,compete,forPlayer} from '../../site/games/gwanggyo-lake/court-rules.mjs';

import {validStyle,HOME,YARD,fieldWidth,fieldDepth} from '../../site/games/gwanggyo-lake/profile.mjs';
import {slabs} from '../../site/games/gwanggyo-lake/plan.mjs';

const origin='https://hm86lee.github.io';
const capacity=8;

export default {
  fetch(request,env){
    const path=new URL(request.url).pathname;
    if(request.method!=='GET')return new Response(null,{status:405});
    if(path==='/health')return Response.json({version:1,rooms:3,capacity},{headers:{'Cache-Control':'no-store'}});
    if(!/^\/v1\/[123]$/.test(path))return new Response(null,{status:404});
    if(request.headers.get('Origin')!==origin)return new Response(null,{status:403});
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426});
    return env.ROOM.get(env.ROOM.idFromName(path)).fetch(request);
  }
};

// Centimetres and hundredths of a radian. No arbitrary strings or client IDs.
function valid(p,space){
  if(!Array.isArray(p)||p.length!==4||!p.every(Number.isInteger))return false;
  const [x,z,face,pose]=p,r=Math.hypot(x,z);
  if(Math.abs(face)>315||pose<0)return false;
  if(space===HOME){
    if(pose===3)return x===0&&z===0&&face===0;
    return pose<=1&&slabs.some(([l,t,r,b])=>x>=l*100&&x<=r*100&&z>=t*100&&z<=b*100);
  }
  if(space===YARD)return pose<=1&&Math.abs(x)<=fieldWidth*100&&Math.abs(z)<=fieldDepth*100;
  if(r<2968||r>3432||pose>2)return false;
  if(pose===2)return Math.abs(Math.atan2(x,z))<.156;
  return !(Math.abs(x+275)<154 && Math.abs(z-3100)<76);
}

const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,16);
const index=(n,count)=>Number.isInteger(n)&&n>=0&&n<count;
const distance=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1])/100;
const allowed=(a,b)=>!a.hidden?.includes(b.sid)&&!b.hidden?.includes(a.sid);
function send(member,message){
  if(member.ws.readyState!==1)return;
  try{member.ws.send(JSON.stringify(message));}catch{member.ws.close(1011,'send');}
}
function broadcast(room,message,filter=()=>true){
  for(const member of room)if(filter(member.s))send(member,message);
}
const area=s=>s.space??0;
const chatting=s=>s.chat&&s.p&&s.p[3]!==3;
function chat(room,me,cmd,now){
  const a=me.s;
  const reject=error=>send(me,{type:'chatError',error});
  if(cmd.length!==3||cmd[2]!==area(a)||!chatting(a))return reject('unavailable');
  if(now-a.saidAt<chatInterval)return reject('wait');
  const {text,key,error}=checkChat(cmd[1]);
  if(error)return reject(error);
  // Keep only a short-lived repeat check in the attachment, never the text.
  let hash=0;
  for(const ch of key)hash=Math.imul(hash,31)+ch.codePointAt(0)|0;
  if(hash===a.saidHash&&now-a.saidAt<repeatInterval)return reject('repeat');
  a.saidAt=now;a.saidHash=hash;
  broadcast(room,{type:'chat',sid:a.sid,space:area(a),text,now},
    s=>chatting(s)&&area(s)===area(a)&&allowed(a,s));
}
const roster=(room,me)=>room.filter(({s})=>s!==me&&s.p&&area(s)===area(me)).map(({s})=>snapshot(s,true));
const walkingPairs=room=>room.filter(({s})=>s.pair&&s.pair.ids[0]===s.sid&&!s.pair.game).map(m=>m.s.pair);
function snapshot({id,p,sid,social,nick,style,activity,pair,sports,space},introduce=false){
  if(pair?.game)activity=spectatorGame(pair.game,pair.ids[0]===sid?-1:1);
  return {id,p,...(sports&&space===YARD?{sports:1}:{}),...(style?{style}:{}),...(sid?{sid,social}:{}),...(introduce&&nick?{nick}:{}),...(activity?{activity}:{})};
}
function showGame(room,pair){
  for(const {s} of both(room,pair.ids)){
    broadcast(room,{type:'pose',...snapshot(s)},other=>area(other)===area(s)&&other.social&&!pair.ids.includes(other.sid));
  }
}

function lights(room){
  return room.find(m=>m.s.light)?.s.light??{ticks:0,people:[],complete:0};
}
function glowState({ticks,people,complete}){
  return {type:'lights',ticks,count:people.length,complete};
}
function share(room,light){
  for(const m of room){
    m.s.light=light;save(m);
    if(m.s.social&&!area(m.s))send(m,glowState(light));
  }
}
function both(room,ids){
  return ids.map(id=>room.find(m=>m.s.sid===id));
}
function save(m){m.ws.serializeAttachment(m.s);}
function validPair(room,a,b,kind){
  if(!a?.social||!b?.social||!allowed(a,b)||b.quiet||a.p?.[3]!==0||b.p?.[3]!==0)return false;
  if(duel(kind))return [a,b].every(s=>area(s)===YARD&&s.sports&&!s.activity);
  if(area(a)||area(b)||distance(a,b)>5)return false;
  if(a.activity?.kind>=HIDE||b.activity?.kind>=HIDE)return false;
  if(kind>=HIDE)return [a,b].every(s=>s.games&&nearby({x:s.p[0],z:s.p[1]})===siteFor(kind));
  // The strip in front of the bench has no radial exit.
  if([a,b].some(({p:[x,z]})=>z>0&&z<3025&&x>-465&&x<-92))return false;
  return kind!==SIT||[a,b].every(({p:[x,z]})=>Math.abs(Math.atan2(x,z))<.155)
    &&!room.some(m=>m.s.p?.[3]===2||m.s.pair?.kind===SIT);
}
function offer(room,ask){
  for(const m of both(room,ask.ids)){
    m.s.ask=ask;save(m);
    send(m,{type:'ask',ask});
  }
}
function retract(room,ask,reason){
  for(const m of both(room,ask.ids)){
    if(m?.s.ask?.key!==ask.key)continue;
    delete m.s.ask;save(m);
    send(m,{type:'retract',key:ask.key,reason});
  }
}
function start(room,pair){
  if(duel(pair.kind))pair.game=match(pair.kind,pair.at);
  else if(pair.kind>=HIDE)pair.game=initial(pair.kind,pair.at);
  for(const m of both(room,pair.ids)){
    delete m.s.ask;delete m.s.activity;m.s.pair=pair;save(m);
  }
  broadcast(room,{type:'pair',pair},s=>s.social&&(pair.game?pair.ids.includes(s.sid):!area(s)));
  if(pair.game)showGame(room,pair);
}
function finish(room,pair,now){
  for(const m of both(room,pair.ids)){
    if(m?.s.pair?.key!==pair.key)continue;
    if(m.s.ask)retract(room,m.s.ask,'cancel');
    delete m.s.pair;
    m.s.p[3]=0;save(m);
    broadcast(room,{type:'pose',...snapshot(m.s)},s=>area(s)===area(m.s)&&(!s.social||pair.game&&!pair.ids.includes(s.sid)));
  }
  broadcast(room,{type:'end',key:pair.key,now},s=>s.social&&(pair.game?pair.ids.includes(s.sid):!area(s)));
}
// Absolute deadlines survive hibernation. Settle them before accepting any
// input. Clients also release the UI locally at the same server time.
function settle(room,now){
  for(const {s} of room){
    if(s.ask&&s.ask.until<=now)retract(room,s.ask,'timeout');
    if(s.pair)s.p=packet(s.pair,s.pair.ids.indexOf(s.sid),now);
  }
  for(const {s} of room)if(s.pair?.end&&s.pair.end<=now)finish(room,s.pair,now);
}
export class LakeRoom {
  constructor(ctx){
    this.ctx=ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));
  }
  members(){
    return this.ctx.getWebSockets().map(ws=>({ws,s:ws.deserializeAttachment()})).filter(m=>m.s);
  }
  enter(socket){
    const room=this.members();
    if(room.length>=capacity)return false;
    let id=1;
    while(room.some(m=>m.s.id===id))id++;
    const now=Date.now(),sid=key();
    settle(room,now);
    this.ctx.acceptWebSocket(socket);
    socket.serializeAttachment({id,sid,p:null,at:now,tokens:20,wave:0,hidden:[]});
    socket.send(JSON.stringify({type:'hello',id,sid,now,activities:1,chat:1,sports:1,peers:roster(room,{})}));
    return true;
  }
  fetch(){
    const [client,socket]=Object.values(new WebSocketPair());
    if(!this.enter(socket)){
      socket.accept();
      socket.close(4001,'full');
    }
    return new Response(null,{status:101,webSocket:client});
  }
  command(room,me,cmd,now){
    const a=me.s,[op,value,target]=cmd;
    if(op==='join'&&!a.social&&!a.p&&a.sid&&index(value,2)){
      a.social=true;a.quiet=!!value;
      a.games=cmd[3]===1;
      a.sports=cmd[5]===1;
      if(index(cmd[4],2))a.chat=!!cmd[4];
      // Older clients only supply the quiet flag. Invalid labels fall back to coat colour.
      a.nick=nickname(cmd[2]);
      const pairs=walkingPairs(room);
      send(me,{type:'clock',now,pairs,nick:a.nick,light:glowState(lights(room))});
      a.light=lights(room);
      return;
    }
    if(!a.social||!a.p)return;
    if(op==='chat')return chat(room,me,cmd,now);
    if(op==='listen'&&a.chat!==undefined&&index(value,2)){
      a.chat=!!value;
      return;
    }
    const b=target&&room.find(m=>m.s.sid===target&&m!==me&&area(m.s)===area(a)&&m.s.p&&m.ws.readyState===1)?.s;
    const fail=()=>send(me,{type:'unavailable'});
    const onField=area(a)===YARD&&a.sports;
    if(area(a)&&!['feel','hide','quiet'].includes(op)&&!(onField&&['ask','answer','play','end'].includes(op)))return fail();
    if(op==='play'){
      const pair=a.pair;
      if(!pair?.game||pair.key!==target||cmd[3]!==(pair.rev??0))return;
      const side=pair.ids.indexOf(a.sid);
      const sport=duel(pair.kind);
      const game=sport?compete(pair.game,side,value,now):change(pair.game,side,value,now);
      if(!game)return;
      const members=both(room,pair.ids);
      if(members.some(m=>m?.s.pair?.key!==target))return;
      if(sport?game.turn!==pair.game.turn:game.lead!==pair.game.lead||game.at!==pair.game.at)pair.rev=(pair.rev||0)+1;
      pair.game=game;
      for(const [i,m] of members.entries()){
        m.s.pair=pair;save(m);
        send(m,{type:'play',key:pair.key,game:sport?forPlayer(game,i):game,rev:pair.rev||0});
      }
      if(game.kind===SOAP||game.kind===BOAT)showGame(room,pair);
    }else if(op==='wind'&&index(value,7)&&value>0){
      if(now-(a.wind||0)<180)return;
      a.wind=now;
      let light=lights(room);
      if(light.ticks===6){
        if(now-light.complete<9000)return;
        light={ticks:0,people:[],complete:0};
      }
      if(!light.people.includes(a.sid))light.people.push(a.sid);
      light.ticks=Math.min(light.people.length>1?6:5,light.ticks+value);
      if(light.ticks===6)light.complete=now;
      share(room,light);
    }else if(op==='note'&&index(value,3)){
      if(now-(a.note||0)<165||Math.abs(Math.atan2(a.p[0],a.p[1])+2.16)>.156)return;
      a.note=now;
      broadcast(room,{type:'note',sid:a.sid,value},s=>!area(s)&&s!==a&&s.social&&s.p&&distance(a,s)<=12&&allowed(a,s));
    }else if(op==='ask'&&(index(value,actions.length)||duel(value))){
      if(a.ask||a.pair||b?.ask||b?.pair||now<(a.next||0)||!validPair(room,a,b,value))return fail();
      a.next=now+4000;
      offer(room,{key:key(),kind:value,ids:[a.sid,b.sid],until:now+15000});
    }else if(op==='answer'&&index(value,2)){
      const ask=a.ask;
      if(!ask||ask.key!==target||ask.ids[1]!==a.sid)return fail();
      if(!value)return retract(room,ask,'decline');
      const from=both(room,ask.ids)[0];
      if(!from||from.ws.readyState!==1||from.s.ask?.key!==target)return retract(room,ask,'cancel');
      if(ask.dest!=null){
        if(a.pair?.key!==ask.link||from.s.pair?.key!==ask.link)return retract(room,ask,'cancel');
        start(room,journey(a.pair,ask.dest,now));
      }else{
        if(!validPair(room,from.s,a,ask.kind))return retract(room,ask,'cancel');
        start(room,begin(ask,from.s,a,now));
      }
    }else if(op==='end'){
      if(a.ask?.key&&a.ask.key===value)retract(room,a.ask,'cancel');
      else if(a.pair?.key&&a.pair.key===value)finish(room,a.pair,now);
    }else if(op==='route'&&index(value,4)&&a.pair?.kind===WALK&&a.pair.key===target){
      const other=a.pair.ids.find(id=>id!==a.sid);
      const friend=room.find(m=>m.s.sid===other)?.s;
      if(a.ask||friend?.quiet||friend?.pair?.key!==target||now<(a.propose||0)||now<a.pair.at+850)return fail();
      a.propose=now+4000;
      offer(room,{key:key(),link:target,ids:[a.sid,other],dest:value,until:now+15000});
    }else if(op==='pose'&&index(value,3)&&a.pair?.kind===PHOTO&&a.pair.key===target&&now<a.pair.at+5000){
      a.pair.poses[a.pair.ids.indexOf(a.sid)]=value;
      start(room,a.pair);
    }else if(op==='quiet'&&index(value,2)){
      a.quiet=!!value;
      if(a.quiet&&a.ask?.ids[1]===a.sid)retract(room,a.ask,'cancel');
    }else if(op==='hide'&&index(value,2)&&b?.sid){
      a.hidden=a.hidden.filter(id=>id!==target);
      if(value){
        a.hidden.push(target);
        if(a.ask?.ids.includes(target))retract(room,a.ask,'cancel');
        if(a.pair?.ids.includes(target))finish(room,a.pair,now);
      }
    }else if(op==='feel'&&index(value,7)&&!a.pair&&!b?.pair&&b?.social&&a.p[3]!==3&&b.p[3]!==3&&allowed(a,b)&&distance(a,b)<=5&&now-a.wave>=1500){
      a.wave=now;
      broadcast(room,{type:'feel',sid:a.sid,value,target,now},s=>area(s)===area(a)&&s.social&&allowed(a,s));
    }else send(me,{type:'unavailable'});
  }
  webSocketMessage(socket,message){
    const room=this.members(),me=room.find(m=>m.ws===socket);
    if(!me)return;
    const a=me.s,now=Date.now();
    settle(room,now);
    a.tokens=Math.min(20,a.tokens+Math.max(0,now-a.at)*.012)-1;
    a.at=now;
    // Extended JSON for chat has its own cap. Preserve the original pose limit.
    if(a.tokens<0||typeof message!=='string'||message.length>256||
      message.length>96&&!message.startsWith('["chat",')){
      socket.close(1008,'limit');
      return;
    }
    if(message==='wave'){
      if(a.p&&a.p[3]!==3&&!a.pair&&now-a.wave>=1500){
        a.wave=now;
        broadcast(room,{type:'wave',id:a.id,sid:a.sid},s=>area(s)===area(a)&&s!==a&&allowed(a,s));
      }
    }else{
      let p;
      try{p=JSON.parse(message);}catch{}
      if(Array.isArray(p)&&typeof p[0]==='string'){
        this.command(room,me,p,now);
      }else{
        // Extended poses change space, appearance and position together. Old
        // clients keep their four-integer lake protocol and never see indoor coordinates.
        const extended=Array.isArray(p)&&(p.length===9||p.length===10)&&a.social;
        const space=extended?p[4]:0,style=extended?p.slice(5,9):null;
        const data=extended?p[9]:null;
        if(extended)p=p.slice(0,4);
        if(!index(space,3)||extended&&!validStyle(style)||!valid(p,space)){socket.close(1008,'pose');return;}
        if(a.pair){save(me);return;}
        const changed=area(a)!==space;
        if(a.ask&&(changed||data||p[3]!==0||p[0]!==a.p[0]||p[1]!==a.p[1]))retract(room,a.ask,'cancel');
        if(p[3]===2&&a.p?.[3]!==2&&room.filter(m=>m.s.p?.[3]===2||m.s.pair?.kind===SIT).length>=2){
          p[3]=0;
          send(me,{type:'stand',id:a.id});
        }
        const first=!a.p||changed;
        if(changed&&a.p)broadcast(room,{type:'leave',id:a.id,sid:a.sid,moved:true},s=>s!==a&&area(s)===area(a));
        a.space=space;
        a.activity=readActivity(data,p,space,now);
        if(style)a.style=style;
        a.p=p;
        if(changed)send(me,{type:'space',space,peers:roster(room,a),
          ...(space?{}:{pairs:walkingPairs(room),light:glowState(lights(room))})});
        broadcast(room,{type:'pose',...snapshot(a,first)},s=>s!==a&&area(s)===space);
      }
    }
    socket.serializeAttachment(a);
  }
  depart(socket){
    const room=this.members();
    // The closing socket can already be absent from getWebSockets().
    let me=room.find(m=>m.ws===socket);
    if(!me){
      const s=socket.deserializeAttachment();
      if(!s)return;
      me={ws:socket,s};room.push(me);
    }
    const now=Date.now();
    settle(room,now);
    if(me.s.ask)retract(room,me.s.ask,'cancel');
    if(me.s.pair)finish(room,me.s.pair,now);
    const {id,p,sid}=me.s;
    const light=lights(room);
    if(light.people.includes(sid)){
      light.people=light.people.filter(id=>id!==sid);
      share(room.filter(m=>m!==me),light);
    }
    socket.serializeAttachment(null);
    if(p)broadcast(room,{type:'leave',id,sid},s=>s!==me.s&&area(s)===area(me.s));
    for(const {ws,s} of room)if(s!==me.s&&s.hidden?.includes(sid)){
      s.hidden=s.hidden.filter(k=>k!==sid);
      ws.serializeAttachment(s);
    }
  }
  webSocketClose(socket,code){
    this.depart(socket);
    if(socket.readyState<2)socket.close(code===1000?1000:1001,'bye');
  }
  webSocketError(socket){
    this.depart(socket);
    if(socket.readyState<2)socket.close(1011,'error');
  }
}
