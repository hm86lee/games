import {space,validStyle} from './profile.mjs';
import {nickname} from './nickname.mjs';
import {activityPacket} from './activity.mjs';
const endpoint='wss://lake.tiny-playground-kr.workers.dev/v1/';
const awayLimit=3*60*1000;
export const coats=['#53d9be','#ff886f','#8cc8ff','#c2a1ff','#eb80be','#abe074','#ffa564','#56d1ef'];
export const names=['민트','산호','하늘','보라','분홍','연두','귤빛','바다'];
export const label=peer=>peer.hidden||!peer.nick?names[peer.id-1]+' 비옷':peer.nick+(peer.duplicate?' · '+peer.id:'');
const validId=id=>Number.isInteger(id)&&id>=1&&id<=coats.length;
export function pack(view){
  if(view.home?.active?.kind==='toilet')return [0,0,0,3];
  const {p:{x,z},face:angle}=view.home||view.yard||view;
  const face=Math.atan2(Math.sin(angle),Math.cos(angle));
  return [Math.round(x*100),Math.round(z*100),Math.round(face*100),view.seated?2:view.walking?1:0];
}

export function together(view,refresh,notice,event){
  const peers=new Map();
  let socket,room=0,self=0,phase='entry',retry,timer,ping,away,attempt=0;
  let serverSpace=0,activities=false,chat=false;
  const muted=new Set();
  let sid,joined,offset=0,chosen='';
  const now=()=>performance.now()+offset;
  function send(...cmd){
    if(!sid||socket?.readyState!==1)return false;
    if(cmd[0]==='hide'){
      if(cmd[1])muted.add(cmd[2]);else muted.delete(cmd[2]);
      if(cmd[1])event({type:'hidden',sid:cmd[2]});
    }
    socket.send(JSON.stringify(cmd));
    return true;
  }
  let previous='',lastSend=0,lastWave=0;
  function status(next){
    phase=next;
    refresh({phase,room,self,peers});
  }
  function suspendChecks(){
    clearTimeout(timer);clearTimeout(ping);
  }
  function clear(){
    suspendChecks();clearTimeout(retry);clearTimeout(away);
    const old=socket;
    socket=null;self=0;sid=null;lastWave=0;event({type:'clear'});peers.clear();previous='';
    serverSpace=0;chat=false;muted.clear();old?.close();
  }
  function stop(reason='entry'){
    room=0;attempt=0;chosen='';view.nick='';
    clear();status(reason);
  }
  function lost(){
    clear();
    if(!room)return;
    if(document.hidden||!navigator.onLine){status('offline');return;}
    if(++attempt>6){stop('failed');return;}
    status('retry');
    retry=setTimeout(connect,Math.min(20000,1000*2**(attempt-1))+Math.random()*400);
  }
  // Background tabs can deliver timers long before queued WebSocket events.
  // Only a fresh, foreground ping may decide that an open socket went stale.
  function check(timeout=12000){
    suspendChecks();
    if(document.hidden)return;
    if(socket?.readyState!==1){lost();return;}
    socket.send('ping');
    timer=setTimeout(lost,timeout);
  }
  function scheduleCheck(){
    suspendChecks();
    if(!document.hidden)ping=setTimeout(check,25000);
  }
  function publish(now){
    if(view.pair||!self||now-lastSend<150||socket.readyState!==1||socket.bufferedAmount>1024)return;
    lastSend=now;
    const p=pack(view);
    if(sid&&view.style){
      p.push(space(view),...view.style());
      const activity=activities&&activityPacket(view);
      if(activity)p.push(activity);
    }
    const payload=JSON.stringify(p);
    if(payload!==previous){
      socket.send(payload);previous=payload;
    }
  }
  function changeSpace(){
    event({type:'clear'});peers.clear();distinguish();
    lastSend=-Infinity;
    publish(performance.now());
    status(phase);
  }
  function pose({id,p,sid,social,nick,style,activity,sports}){
    if(!validId(id)||id===self||!Array.isArray(p)||p.length!==4||!p.every(Number.isInteger))return;
    const peer=peers.get(id)?.sid===sid&&peers.has(id)?peers.get(id):{id,sid,social,nick:nickname(nick),waveUntil:0};
    if(validStyle(style))peer.style=style;
    peer.sports=sports===1;
    peer.private=p[3]===3;
    if(peer.private)peer.speech=null;
    peer.activity=peer.private?null:activity;
    peer.hidden=muted.has(sid);
    Object.assign(peer,{x:p[0]/100,z:p[1]/100,face:p[2]/100,walking:p[3]===1,seated:p[3]===2});
    peers.set(id,peer);
  }
  function distinguish(){
    const members=[view,...peers.values()];
    for(const member of members){
      member.duplicate=!!member.nick&&members.some(other=>other!==member&&other.nick===member.nick);
    }
  }
  function receive(data){
    if(data==='pong'){if(self)scheduleCheck();return;}
    let msg;
    try{msg=JSON.parse(data);}catch{return;}
    if(msg?.type==='clock'){
      offset=msg.now-(performance.now()+joined)/2;
      if('nick' in msg){view.nick=nickname(msg.nick);distinguish();}
      if(space(view))return;
      if(msg.light)event(msg.light);
      for(const pair of msg.pairs||[])event({type:'pair',pair});
      return;
    }
    if(self&&msg?.type==='space'){
      serverSpace=msg.space;
      if(serverSpace!==space(view))return;
      peers.clear();msg.peers.forEach(pose);distinguish();
      if(msg.light)event(msg.light);
      for(const pair of msg.pairs||[])event({type:'pair',pair});
      status('live');return;
    }
    if(self&&serverSpace!==space(view)){
      if(msg?.type==='ask')send('answer',0,msg.ask.key);
      return;
    }
    if(msg?.type==='chat'&&(!chat||msg.space!==serverSpace))return;
    if(!validId(msg?.id)){
      if(self&&msg?.type)event(msg);
      return;
    }
    const id=msg.id;
    if(msg.type==='hello'&&!self&&Array.isArray(msg.peers)){
      clearTimeout(timer);attempt=0;self=id;
      sid=msg.sid;
      activities=msg.activities===1;
      chat=msg.chat===1;
      view.nick=chosen;
      joined=performance.now();
      if(sid){
        offset=msg.now-joined;
        const flags=chat?[Number(!view.chatOff)]:[];
        if(msg.sports===1)flags.push(1);
        send('join',Number(!!view.quiet),chosen,1,...flags);
      }
      if(!space(view))msg.peers.forEach(pose);
      distinguish();
      // Spread simultaneous arrivals along the deck, without moving returning walkers.
      if(!space(view)&&view.p.x===0&&view.p.z===32&&!view.seated&&(peers.size||id>1)){
        const x=Array.from({length:8},(_,i)=>((id-1+i)%8)*1.25).find(x=>
          ![...peers.values()].some(p=>Math.abs(p.x-x)<1 && p.z>29));
        if(x)view.p={x,z:Math.sqrt(32**2-x**2)};
      }
      lastSend=-Infinity;publish(performance.now());
      scheduleCheck();
      status('live');
      if(!space(view))notice(peers.size?'친구가 있어요. 비옷을 눌러 인사해요.':'친구도 '+room+'번 호수에 들어오면 만날 수 있어요.',5500);
    }else if(self===id&&msg.type==='stand'){
      view.seated=false;view.changed=true;
      notice('벤치 두 자리가 모두 찼어요.');
      status('live');
    }else if(self&&id!==self){
      if(msg.type==='pose'){
        const isNew=!peers.has(id);
        pose(msg);
        if(isNew&&peers.has(id)){
          distinguish();
          notice(label(peers.get(id))+' 님이 왔어요.');
        }
      }else if(msg.type==='wave'&&peers.has(id)){
        if(peers.get(id).hidden)return;
        peers.get(id).waveUntil=performance.now()+2000;
        notice(label(peers.get(id))+' 님이 손을 흔들어요!');
      }else if(msg.type==='leave'){
        if(msg.sid&&msg.sid!==peers.get(id)?.sid)return;
        event(msg);
        const leaving=peers.get(id);
        if(peers.delete(id)){distinguish();if(!msg.moved)notice(label(leaving)+' 님이 산책을 마쳤어요.');}
      }else return;
      status('live');
    }
  }
  function connect(){
    clear();
    if(!room)return;
    if(!navigator.onLine||document.hidden){status('offline');return;}
    status(attempt?'retry':'joining');
    let ws;
    try{socket=ws=new WebSocket(endpoint+room);}catch{lost();return;}
    timer=setTimeout(lost,13000);
    ws.onmessage=e=>{if(ws===socket)receive(e.data);};
    ws.onclose=e=>{
      if(ws!==socket)return;
      if(e.code===4001)stop('full');
      else lost();
    };
  }
  function join(n,nick){
    const name=nickname(nick);
    if(!name||![1,2,3].includes(n))return;
    chosen=name;
    room=n;attempt=0;
    connect();
  }
  function wave(){
    if(!self||socket.readyState!==1||Date.now()-lastWave<2000)return false;
    socket.send('wave');lastWave=Date.now();
    return true;
  }
  function pause(){
    if(room){clear();status('offline');}
  }
  function resume(){
    clearTimeout(away);
    if(!room||document.hidden)return;
    if(!navigator.onLine){pause();return;}
    if(!socket&&phase==='offline'){attempt=0;connect();}
    else if(socket&&self)check(5000);
    else if(socket){
      clearTimeout(timer);
      timer=setTimeout(lost,13000);
    }
  }
  window.addEventListener('offline',pause);
  window.addEventListener('online',resume);
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(away);
    if(!document.hidden){resume();return;}
    if(!room)return;
    suspendChecks();
    away=setTimeout(pause,awayLimit);
  });
  return {join,stop,wave,publish,pause,resume,peers,now,send,changeSpace,
    get chatReady(){return !!sid&&chat&&phase==='live'&&serverSpace===space(view);},
    wallTime:()=>self&&sid?now():Date.now(),get sid(){return sid;},get self(){return self;}};
}
