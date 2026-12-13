// All presence lives on the sockets. No database rows or user profiles.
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
function valid(p){
  if(!Array.isArray(p)||p.length!==4||!p.every(Number.isInteger))return false;
  const [x,z,face,pose]=p,r=Math.hypot(x,z);
  if(r<2968||r>3432||Math.abs(face)>315||pose<0||pose>2)return false;
  if(pose===2)return Math.abs(Math.atan2(x,z))<.156;
  return !(Math.abs(x+275)<154 && Math.abs(z-3100)<76);
}

export class LakeRoom {
  constructor(ctx){
    this.ctx=ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));
  }
  fetch(){
    const [client,socket]=Object.values(new WebSocketPair());
    const peers=this.ctx.getWebSockets().map(ws=>ws.deserializeAttachment()).filter(Boolean);
    if(peers.length>=capacity){
      socket.accept();
      socket.close(4001,'full');
    }else{
      let id=1;
      while(peers.some(p=>p.id===id))id++;
      this.ctx.acceptWebSocket(socket);
      socket.serializeAttachment({id,p:null,at:Date.now(),tokens:20,wave:0});
      socket.send(JSON.stringify({type:'hello',id,peers:peers.filter(s=>s.p).map(({id,p})=>({id,p}))}));
    }
    return new Response(null,{status:101,webSocket:client});
  }
  sendOthers(sender,message){
    const payload=JSON.stringify(message);
    for(const peer of this.ctx.getWebSockets()){
      if(peer===sender||peer.readyState!==1)continue;
      try{peer.send(payload);}catch{peer.close(1011,'send');}
    }
  }
  webSocketMessage(socket,message){
    const state=socket.deserializeAttachment();
    if(!state)return;
    const now=Date.now();
    state.tokens=Math.min(20,state.tokens+Math.max(0,now-state.at)*.012)-1;
    state.at=now;
    if(state.tokens<0||typeof message!=='string'||message.length>64){
      socket.close(1008,'limit');
      return;
    }
    let p;
    if(message==='wave'){
      if(state.p && now-state.wave>=1800){
        state.wave=now;
        this.sendOthers(socket,{type:'wave',id:state.id});
      }
    }else{
      try{p=JSON.parse(message);}catch{}
      if(!valid(p)){socket.close(1008,'pose');return;}
      if(p[3]===2 && state.p?.[3]!==2){
        const occupied=this.ctx.getWebSockets().filter(s=>s.deserializeAttachment()?.p?.[3]===2);
        if(occupied.length>=2){
          p[3]=0;
          socket.send(JSON.stringify({type:'stand',id:state.id}));
        }
      }
      state.p=p;
      this.sendOthers(socket,{type:'pose',id:state.id,p});
    }
    socket.serializeAttachment(state);
  }
  depart(socket){
    const state=socket.deserializeAttachment();
    if(!state)return;
    socket.serializeAttachment(null);
    if(state.p)this.sendOthers(socket,{type:'leave',id:state.id});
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
