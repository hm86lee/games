const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=import('../site/games/gwanggyo-lake/walk.mjs');
const server=import('../workers/lake/worker.mjs');

test('KST changes at midnight, 05, 10, 17 and 20 regardless of system timezone',async()=>{
  const {daylight}=await import('../site/games/gwanggyo-lake/daylight.mjs');
  const names=['새벽','아침','낮','저녁','밤'];
  for(const [i,hour] of [0,5,10,17,20].entries()){
    const boundary=Date.UTC(2026,11,14,hour-9);
    assert.equal(daylight(boundary).name,names[i]);
    assert.equal(daylight(boundary-1).name,names.at(i-1));
  }
});

test('old wardrobe supplies the coat while malformed and future styles stay protected',async()=>{
  const {readStyle,validStyle}=await import('../site/games/gwanggyo-lake/profile.mjs');
  assert.deepEqual(readStyle(null,3),{style:[0,0,3,0]});
  assert.deepEqual(readStyle('{"v":1,"face":1,"hair":2,"hat":4}',2),{style:[2,1,2,4]});
  for(const raw of ['{}','{bad','{"v":2,"face":1,"hair":2,"hat":4}'])assert.equal(readStyle(raw,1).locked,true);
  for(const look of [[4,0,0,0],[0,-1,0,0],[0,0,4,0],[0,0,0,6],[0,0,0,'2'],[1,2]])assert.equal(validStyle(look),false);
});

test('the house and schoolyard have separate rosters, private poses and verified looks',async t=>{
  const {join,pass}=await fixture(t);
  const {pack}=await import('../site/games/gwanggyo-lake/together.mjs');
  const a=join(0,3200,'우유'),b=join(150,3200,'귤'),old=join(260);
  const style=[3,2,1,4];
  a.input(110,520,123,0,1,...style);
  assert.equal(b.log.at(-1).type,'leave');
  b.input(110,520,0,0,2,...style);
  assert.equal(old.log.at(-1).type,'leave');
  const log=old.log.length;
  assert.deepEqual(b.log.at(-1).peers,[]);
  a.input('feel',0,b.sid);
  assert.equal(a.log.at(-1).type,'unavailable');
  b.input(110,520,0,0,1,...style);
  assert.deepEqual(b.log.at(-1).peers[0].style,style);
  assert.equal(a.log.at(-1).nick,'귤');
  a.input('feel',4,b.sid);
  assert.equal(b.log.at(-1).type,'feel');
  a.input('ask',0,b.sid);
  assert.equal(a.log.at(-1).type,'unavailable');
  const pose=pack({home:{active:{kind:'toilet'}}});
  assert.deepEqual(pose,[0,0,0,3]);
  a.input(...pose,1,...style);
  assert.deepEqual(b.log.at(-1).p,pose);
  assert.equal(old.log.length,log);
  pass(2000);
  const late=join(305);
  assert.deepEqual(late.log[0].peers.map(p=>p.sid),[old.sid]);
  a.input(0,3200,100,0,0,...style);
  assert.equal(a.log.at(-1).peers.length,2);
  assert.equal(b.log.at(-1).type,'leave');
  assert.deepEqual(old.log.at(-1).style,style);
  for(const invalid of [[1101,0,0,0,2,...style],[0,0,0,0,1,...style],[0,3200,0,0,0,9,0,0,0]]){
    const bad=join();bad.input(...invalid);assert.equal(bad.readyState,3);
  }
});

test('only the stretch of deck along Hillstate offers a visit',async()=>{
  const {nearHillstate,towers,point,places}=await rules;
  for(const [i,place] of places.entries())assert.equal(nearHillstate(point(place.angle)),i===3);
  for(const a of towers){
    for(const r of [29.7,32,34.3])assert.ok(nearHillstate(point(a,r)));
    assert.equal(nearHillstate(point(a,14)),false);
  }
});

test('Somi’s floor plan connects all twelve destinations through clear doorways',async()=>{
  const {rooms,roomAt,entry,routeInside,walkable,stepInside,furnishings}=await import('../site/games/gwanggyo-lake/plan.mjs');
  assert.equal(roomAt(entry),'현관');
  assert.equal(rooms.length,12);
  for(const [name,x,z] of rooms){
    assert.equal(roomAt({x,z}),name);
    assert.ok(walkable(x,z),name);
    for(const [dest,u,v] of rooms){
      let p={x,z};
      const path=routeInside(p,{x:u,z:v});
      assert.deepEqual(path.at(-1),{x:u,z:v},name+' → '+dest);
      for(const q of path){
        const n=Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/.04);
        for(let i=1;i<=n;i++){
          assert.ok(walkable(p.x+(q.x-p.x)*i/n,p.z+(q.z-p.z)*i/n),name+' → '+dest);
        }
        p=q;
      }
    }
  }
  assert.ok(stepInside(entry,-2,0).x>0);
  assert.ok(stepInside(entry,3,0).x<2); // Bathroom wall
  assert.ok(stepInside({x:5.9,z:4.75},-3,0).x>5.17); // Bed
  assert.equal(roomAt(stepInside({x:5.9,z:6.42},0,-1.75)),'솜이 방');
  for(const [kind,x,z] of furnishings){
    const side=routeInside(entry,{x,z}).at(-1);
    assert.ok(side&&walkable(side.x,side.z),kind);
    assert.equal(roomAt(side),roomAt({x,z}),kind);
  }
  assert.deepEqual(routeInside(entry,{x:4,z:1}),[]);
});

test('each indoor activity has a reachable approach in its own room',async()=>{
  const {entry,roomAt,walkable,routeInside}=await import('../site/games/gwanggyo-lake/plan.mjs');
  const {stations,atRoom}=await import('../site/games/gwanggyo-lake/home-play.mjs');
  assert.equal(stations.length,11);
  for(const name of ['솜이 방','작은방','안방'])assert.deepEqual(atRoom(name).map(s=>s.kind),['rest']);
  for(const name of ['공용 욕실','안방 욕실'])assert.deepEqual(atRoom(name).map(s=>s.kind),['wash','toilet']);
  for(const {room,goal} of stations){
    assert.equal(roomAt(goal),room);
    assert.ok(walkable(goal.x,goal.z),room);
    for(const start of [entry,...stations.map(s=>s.goal)]){
      assert.deepEqual(routeInside(start,goal).at(-1),goal,room);
    }
  }
});

test('the house remembers outfits separately and protects unreadable saves',async()=>{
  const {readHome,homeKey}=await import('../site/games/gwanggyo-lake/home-play.mjs');
  assert.notEqual(homeKey,'gwanggyo-lake.v1');
  assert.deepEqual(readHome(null),{v:1,water:0,outfit:0});
  for(const water of [0,1,2,3]){
    const state={v:1,water,outfit:water};
    assert.deepEqual(readHome(JSON.stringify(state)),state);
  }
  for(const raw of ['{','null','{"v":2,"outfit":0,"water":2}','{"v":1,"outfit":3,"water":1}',
    '{"v":1,"outfit":2,"water":4}','{"v":1,"outfit":-1,"water":3}']){
    assert.deepEqual(readHome(raw),{v:1,water:0,outfit:0,locked:true});
  }
});

test('lake routes are bounded and gated by browser origin and upgrade',async()=>{
  const {default:worker}=await server;
  const url='https://lake.tiny-playground-kr.workers.dev';
  const request=(path,headers={})=>worker.fetch(new Request(url+path,{headers}));
  assert.deepEqual(await request('/health').json(),{version:1,rooms:3,capacity:8});
  assert.equal(request('/v1/4').status,404);
  assert.equal(request('/v1/1',{Origin:'https://example.com'}).status,403);
  assert.equal(request('/v1/1',{Origin:'https://hm86lee.github.io'}).status,426);
});

test('room restores socket state, shares only poses and gestures and limits bench seats',async t=>{
  const {LakeRoom}=await server;
  const {pack}=await import('../site/games/gwanggyo-lake/together.mjs');
  const packet=pack({p:{x:0,z:32},face:Math.PI*3,seated:true});
  assert.deepEqual(packet,[0,3200,314,2]);
  const players=[1,2,3].map(id=>({
    readyState:1,log:[],data:{id,p:null,tokens:20,at:Date.now(),wave:0},
    serializeAttachment(a){this.data=structuredClone(a);},
    deserializeAttachment(){return structuredClone(this.data);},
    send(raw){this.log.push(JSON.parse(raw));},
    close(code){this.code=code;this.readyState=3;}
  }));
  const [a,b,c]=players;
  globalThis.WebSocketRequestResponsePair=class {};
  t.after(()=>{delete globalThis.WebSocketRequestResponsePair;});
  const ctx={getWebSockets:()=>players,setWebSocketAutoResponse(){}};
  const seat=JSON.stringify(packet);
  const room=new LakeRoom(ctx);
  room.webSocketMessage(a,seat);
  assert.deepEqual(a.log,[]);
  assert.deepEqual(b.log,[{type:'pose',id:1,p:packet}]);
  room.webSocketMessage(b,seat);
  const resumed=new LakeRoom(ctx);
  resumed.webSocketMessage(c,seat);
  assert.equal(c.data.p[3],0);
  assert.equal(c.log.at(-1).type,'stand');
  resumed.webSocketMessage(b,'wave');
  resumed.webSocketMessage(b,'wave');
  assert.equal(a.log.filter(e=>e.type==='wave').length,1);
  resumed.webSocketClose(a,1000);
  assert.deepEqual(c.log.at(-1),{type:'leave',id:1});
  resumed.webSocketMessage(c,seat);
  assert.equal(c.data.p[3],2);
  resumed.webSocketMessage(b,'[1,2,3,4]');
  assert.equal(b.code,1008);
  resumed.webSocketMessage(c,'{"name":"ignore"}');
  assert.equal(c.code,1008);
});

test('lantern keeps completed light and partial progress independently',async()=>{
  const {wind,readState}=await rules;
  let state=readState(null);
  for(let i=1;i<=5;i++) state=wind(state);
  assert.equal(state.lit,false);
  state=wind(state);
  assert.equal(state.ticks,6);
  assert.equal(state.lit,true);
  state=wind(readState(JSON.stringify(state)));
  assert.equal(state.ticks,1);
  assert.equal(state.lit,true);
  assert.equal(readState('{"version":1,"ticks":2,"lit":true,"sound":false}').ticks,2);
  assert.equal(readState('broken').ticks,0);
  assert.equal(readState('{"version":1,"ticks":12}').ticks,0);
  assert.equal(readState('{"version":12}').locked,true);
});

test('a swipe never adds an extra tap and pointer cancellation releases the handle',async()=>{
  const {pullGesture}=await rules;
  const g=pullGesture();
  g.start(12);
  assert.equal(g.drag(67),2);
  assert.equal(g.drag(91),1);
  assert.equal(g.finish(),false);
  g.start(77);assert.equal(g.finish(true),false);
  assert.equal(g.drag(2),0);
  g.start(20);assert.equal(g.finish(),true);assert.equal(g.finish(),false);
});

test('both directions, the wrap around the willow and bench clearance keep feet on deck',async()=>{
  const {move,point,nextStep,places,nearby}=await rules;
  for (const goal of [places[1],places[3]]) {
    let p={x:-2.75,z:29.97};
    for(let i=0;i<1000 && nearby(p)!==places.indexOf(goal);i++){
      p=nextStep(p,point(goal.angle),.12).result;
    }
    assert.equal(nearby(p),places.indexOf(goal));
  }
  assert.equal(Math.hypot(...Object.values(move(point(0),0,-15))),29.7);
  for(const start of places)for(const [i,end] of places.entries()){
    let p=point(start.angle);
    const goal=point(end.angle);
    let arrived=false;
    for(let j=0;j<1200;j++){
      const step=nextStep(p,goal,.111);
      p=step.result;
      assert.ok(Math.abs(Math.hypot(p.x,p.z)-32)<2.31);
      assert.ok(Math.abs(p.x+2.75)>=1.55 || Math.abs(p.z-31)>=.77);
      if(step.arrived){arrived=true;break;}
    }
    assert.ok(arrived);
    assert.equal(nearby(p),i);
  }
});

async function fixture(t){
  const {LakeRoom}=await server;
  globalThis.WebSocketRequestResponsePair=class {};
  let now=100000;
  t.mock.method(Date,'now',()=>now);
  t.after(()=>{delete globalThis.WebSocketRequestResponsePair;});
  const sockets=new Set();
  const room=()=>new LakeRoom({getWebSockets:()=>[...sockets],acceptWebSocket:s=>sockets.add(s),setWebSocketAutoResponse(){}});
  function join(x=0,z=3200,nick,games=false,chat,sports=false){
    const s={
      readyState:1,log:[],
      serializeAttachment(data){this.data=structuredClone(data);},
      deserializeAttachment(){return structuredClone(this.data);},
      send(raw){this.log.push(JSON.parse(raw));},
      input(...cmd){room().webSocketMessage(this,JSON.stringify(cmd));},
      close(){this.readyState=3;room().depart(this);sockets.delete(this);}
    };
    if(!room().enter(s))return null;
    const flags=chat===undefined?[]:[+chat];
    if(sports)flags.push(1);
    s.sid=s.data.sid;s.input('join',0,...(games?[nick,1,...flags]:nick===undefined?[]:[nick]));s.input(x,z,314,0);
    return s;
  }
  return {join,pass:n=>now+=n};
}

const sports=import('../site/games/gwanggyo-lake/court-rules.mjs');
test('five in a row checks four axes, turn ownership, edges, occupied points and rematches',async()=>{
  const {GOMOKU,match,compete,player,size}=await sports;
  for(const step of [1,size,size+1,size-1]){
    let s=match(GOMOKU,0);
    for(const bad of [-1,225,null,5.5,'70'])assert.equal(compete(s,0,bad),undefined);
    for(let i=0;i<5;i++){
      const cell=5*size+6+step*i;
      assert.equal(compete(s,1,cell),undefined);
      s=compete(s,0,cell);
      assert.equal(compete(s,1,cell),undefined);
      if(i<4)s=compete(s,1,i);
    }
    assert.equal(s.winner,0);assert.equal(s.line.length,5);
    assert.equal(compete(s,1,5),undefined);
    const next=compete(compete(s,1,'again'),0,'again',400);
    assert.equal(player(next),1);assert.equal(next.turn,0);
  }
  let s=match(GOMOKU,0);
  for(const i of [12,44,13,52,14,63,15,70,16])s=compete(s,player(s),i);
  assert.equal(s.winner,null);
});

test('hoops score only in the central band and lead the moving rim at stage two',async()=>{
  const {level,hoopAt,gaugeAt,shoot,flight}=await sports;
  assert.deepEqual([0,1,2,3,4].map(level),[1,1,1,2,2]);
  assert.equal(hoopAt(0,1),hoopAt(800,1));
  assert.notEqual(hoopAt(0,2),hoopAt(800,2));
  for(const [stage,ms] of [[1,575],[2,460]]){
    assert.equal(gaugeAt(ms,stage),0);
    assert.equal(shoot(ms,stage).made,true);
    assert.equal(shoot(ms,stage).x,hoopAt(ms+flight,stage));
    assert.equal(shoot(ms*3,stage).made,true);
    assert.equal(shoot(ms*2,stage).made,false);
    assert.equal(shoot(0,stage).made,false);
  }
});

test('hockey has fixed steps, paddle and rail rebounds, goal resets and a five-point finish',async()=>{
  const {match,HOCKEY,compete,advance,movePad}=await sports;
  const a=match(HOCKEY,0),b=match(HOCKEY,0);
  for(let t=8;t<=2000;t+=8)advance(a,t);
  for(let t=400;t<=2000;t+=400)advance(b,t);
  assert.deepEqual(a,b);assert.ok(a.hits>0);
  for(const bad of [[301,0],[15,-4],[3.4,3],[42],3,null])assert.equal(compete(a,0,bad,2000),undefined);
  movePad(a,0,[120,0]);movePad(a,1,[120,420]);
  assert.ok(a.pads[0].ty>210&&a.pads[1].ty<210);
  Object.assign(a.ball,{x:24,y:13,vx:0,vy:-220});
  advance(a,2008);assert.ok(a.ball.vy>0);assert.equal(a.turn,0);
  for(let goal=0;goal<5;goal++){
    a.time=a.serve+100;
    Object.assign(a.ball,{x:151,y:13,vx:0,vy:-220});
    advance(a,a.time+8);
    assert.deepEqual(a.score,[goal+1,0]);
    if(goal<4){assert.equal(a.ball.y,210);assert.equal(a.winner,null);}
  }
  assert.equal(a.winner,0);assert.equal(compete(a,1,[0,0],a.time+32),undefined);
});

test('yard invitations isolate spaces and versions, conceal picks and settle exactly ten kicks',async t=>{
  const {join,pass}=await fixture(t);
  const {SOCCER,BASKET,HOCKEY}=await sports;
  const enter=(name,supported=true)=>join(0,3200,name,true,false,supported);
  const a=enter('햇살'),b=enter('바다'),c=enter('구름'),old=enter('이전',false);
  const yard=[0,0,0,0,2,0,0,0,0];
  a.input('ask',SOCCER,b.sid);assert.equal(a.log.at(-1).type,'unavailable');
  for(const p of [a,c,old])p.input(...yard);
  for(const p of [b,old]){
    a.input('ask',SOCCER,p.sid);assert.equal(a.log.at(-1).type,'unavailable');
  }
  b.input(900,...yard.slice(1));
  for(const kind of [0,6,BASKET]){
    a.input('ask',kind,b.sid);assert.equal(a.log.at(-1).type,'unavailable');
  }
  b.input('quiet',1);a.input('ask',SOCCER,b.sid);
  assert.equal(a.log.at(-1).type,'unavailable');b.input('quiet',0);
  a.input('ask',SOCCER,b.sid);
  const key=b.data.ask.key;
  b.input('answer',1,key);
  assert.equal(c.log.at(-1).activity.kind,SOCCER);
  for(let i=0;i<10;i++){
    pass(600);
    const [first,other]=i%2?[b,a]:[a,b];
    const choose=(p,n,rev=i)=>p.input('play',n,key,rev);
    choose(first,6);choose(first,1,i-1);
    assert.deepEqual(first.data.pair.game.picks,[-1,-1]);
    choose(first,i%6);choose(first,(i+1)%6);
    assert.deepEqual(other.log.at(-1).game.picks,[-1,-1]);
    assert.equal(first.log.at(-1).game.picks[i%2],i%6);
    choose(other,i%2?i%6:(i+1)%6);
    assert.equal(other.log.at(-1).game.history[i].kicker,i%2);
    assert.equal(first.log.at(-1).rev,i+1);
    assert.equal(first.data.pair.game.winner,i===9?0:null);
  }
  assert.deepEqual(b.log.at(-1).game.score,[5,0]);
  assert.equal(c.log.some(m=>m.type==='play'||m.type==='pair'||m.key===key),false);
  a.input('play',1,key,10);assert.equal(a.data.pair.game.turn,10);
  a.input('end',key);assert.equal(b.log.at(-1).type,'end');
  assert.equal(c.log.at(-1).activity,undefined);
  b.input('ask',HOCKEY,a.sid);a.input('answer',1,b.data.ask.key);
  const round=b.data.pair.key;
  for(let n=0;n<30;n++){
    pass(110);
    for(const p of [a,b])p.input('play',[42,45],round,p.data.pair.rev||0);
  }
  assert.deepEqual(a.log.at(-1).game.score,[0,1]);
  assert.deepEqual(a.log.at(-1).game,b.log.at(-1).game);
  a.close();assert.equal(b.data.pair,undefined);assert.equal(b.data.space,2);
});

test('chat rules validate all phrases, Korean, emoji, contact details, links and abusive text',async()=>{
  const {phrases,checkChat}=await import('../site/games/gwanggyo-lake/chat-rules.mjs');
  assert.equal(phrases.length,16);
  phrases.forEach((text,i)=>assert.equal(checkChat(i).text,text));
  assert.equal(checkChat('   같이   놀자! '.normalize('NFD')).text,'같이 놀자!');
  assert.equal(checkChat('🌙'.repeat(40)).text,'🌙'.repeat(40));
  assert.equal(checkChat('학교 앞에 2명 있어!').text,'학교 앞에 2명 있어!');
  for(const bad of ['  ',null,{},[],true,-1,16,0.5,'가'.repeat(41),'010 1234 5678','０１０','공일공일이삼사',
    '친구@호수','k a k a o','https://example.org','abc . com','호수.kr','연 락 처','카.톡','시 발','ㅅㅂ','F.U.C.K',
    '<img>','안\n녕','a\u200db','이름\u202e'])assert.ok(checkChat(bad).error,JSON.stringify(bad));
});

test('chat is ephemeral, throttled separately from walking and attributed by the room',async t=>{
  const {join,pass}=await fixture(t);
  const a=join(0,3200,'노을',true,true),b=join(100,3200,'노을',true,true);
  const old=join(200,3200,'옛날',true),off=join(300,3200,'무음',true,false);
  assert.equal(a.log[0].chat,1);
  const chats=m=>m.log.filter(e=>e.type==='chat');
  a.input('chat','우리  같이 가자!',0);
  assert.deepEqual(chats(b),[{type:'chat',space:0,text:'우리 같이 가자!',sid:a.sid,now:Date.now()}]);
  assert.deepEqual(chats(a),chats(b));
  assert.ok(!JSON.stringify(a.data).includes('같이'));
  a.input('chat',1,0);assert.equal(a.log.at(-1).error,'wait');
  a.input(1,3200,314,1);assert.equal(b.log.at(-1).type,'pose');
  pass(2000);
  a.input('chat','우리같이가자',0);assert.equal(a.log.at(-1).error,'repeat');
  a.input('chat','보트',0,b.sid);assert.equal(a.log.at(-1).error,'unavailable');
  a.input('chat','a'.repeat(100),0);assert.equal(a.log.at(-1).error,'length');
  a.input('chat','카톡',0);assert.equal(a.log.at(-1).error,'contact');
  a.input('chat',1,0);assert.equal(chats(b).at(-1).text,'같이 놀자!');
  assert.equal(chats(b).length,2);
  for(const s of [old,off]){
    s.input('chat','안녕',0);
    assert.equal(chats(s).length,0);
  }
  const late=join(400,3200,'하늘',true,true);
  assert.equal(chats(late).length,0);
  assert.ok(!JSON.stringify(late.log).includes('같이'));
  off.input('listen',1);old.input('listen',1);
  pass(10000);a.input('chat',1,0);
  assert.equal(chats(old).length,0);assert.equal(chats(off).length,1);
  assert.equal(chats(late).length,1);
});

test('eight walkers respect space, private poses, two-way hiding, chat off and reused numbers',async t=>{
  const {join,pass}=await fixture(t);
  const people=Array.from({length:8},(_,i)=>join(100*i,3200,'별'+i,true,true));
  const [a,b,c,d,e,f,g,h]=people;
  const count=m=>m.log.filter(e=>e.type==='chat').length;
  const here=(s,space)=>s.input(110,520,0,0,space,0,0,0,0);
  a.input('chat',0,0);
  assert.deepEqual(people.map(count),Array(8).fill(1));
  pass(2100);
  for(const s of [a,b,c,d,e])here(s,1);
  here(f,2);here(g,2);
  c.input(0,0,0,3,1,0,0,0,0);
  d.input('hide',1,a.sid);e.input('listen',0);
  c.input('chat',0,1);a.input('chat',1,0);d.input('chat',2,1);
  assert.equal(count(a),1);
  a.input('chat',1,1);f.input('chat',1,2);
  assert.deepEqual(people.map(count),[2,3,1,2,1,2,2,1]);
  pass(2100);
  const number=a.data.id;
  b.input('hide',1,a.sid);a.close();
  const next=join(0,3200,'별0',true,true);
  assert.equal(next.data.id,number);assert.notEqual(next.sid,a.sid);
  here(next,1);next.input('chat',1,1);
  assert.equal(b.log.at(-1).sid,next.sid);
  assert.equal(count(c),1);assert.equal(count(h),1);
});

test('observers see validated furniture and boat motion without receiving private activity data',async t=>{
  const {join,pass}=await fixture(t);
  const {activityPacket,readActivity}=await import('../site/games/gwanggyo-lake/activity.mjs');
  const {stations}=await import('../site/games/gwanggyo-lake/home-play.mjs');
  const {initial,BOAT,BOX,SOAP,change,boatPosition}=await import('../site/games/gwanggyo-lake/outings.mjs');
  const a=join(),b=join(150),style=[0,0,0,0];
  const here=[110,520,0,0,1,...style];
  b.input(...here);
  for(const s of stations){
    const active={...s,index:0,step:0},data=activityPacket({home:{active}});
    if(s.kind==='toilet'){assert.equal(data,undefined);continue;}
    const pose=[Math.round(s.goal.x*100),Math.round(s.goal.z*100),0,0,1,...style];
    a.input(...pose,data);
    assert.equal(b.log.at(-1).activity.station,s.id);
    assert.equal(b.log.at(-1).activity.kind,s.kind);
    assert.equal(readActivity(data,here,1,Date.now()),undefined);
    assert.equal(readActivity([s.id,3,0],pose,1,Date.now()),undefined);
    assert.equal(readActivity(data,[0,0,0,3],1,Date.now()),undefined);
    pass(200);
  }
  assert.deepEqual(activityPacket({game:{kind:BOX,cells:[1,3,2]}}),[BOX]);
  assert.deepEqual(readActivity([SOAP,2,32],[-2660,-1778,0,0],0,Date.now()),{kind:SOAP,size:2,popped:32});
  const deck=[0,3200,0,0,0,...style];
  b.input(...deck);
  let game=initial(BOAT,Date.now());
  pass(220);game=change(game,0,-1,Date.now());
  pass(437);game=change(game,0,1,Date.now());
  const data=activityPacket({game});
  a.input(...deck,data);
  const seen=b.log.at(-1).activity;
  for(const delay of [0,200,3000,37000]){
    const at=Date.now()+delay,p=boatPosition(game,at),q=boatPosition(seen,at);
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.003);
  }
  assert.deepEqual(join(240).log[0].peers[0].activity,seen);
  for(const bad of [[BOAT,0,2,0,0,1],[BOAT,0,1,-1001,0,0],[BOAT,0,1,0,Date.now()+10000,1],['rest'],[BOX,[1,2]]]){
    assert.equal(readActivity(bad,deck,0,Date.now()),undefined);
  }
  assert.equal(readActivity(data,here,1,Date.now()),undefined);
  assert.equal(readActivity(data,[-2660,-1778,0,0],0,Date.now()),undefined);
  a.input(...deck);
  assert.equal(b.log.at(-1).activity,undefined);
});

test('a third walker sees two seats on one boat through steering, late arrival and disconnect',async t=>{
  const {join,pass}=await fixture(t);
  const {BOAT}=await import('../site/games/gwanggyo-lake/outings.mjs');
  const a=join(0,3200,'노을',true),b=join(125,3200,'오리',true),c=join(250);
  a.input('ask',BOAT,b.sid);const key=a.data.ask.key;b.input('answer',1,key);
  const seats=()=>c.log.slice(-2).map(e=>e.activity);
  assert.deepEqual(seats().map(s=>s.seat),[-1,1]);
  pass(800);a.input('play',-1,key,0);b.input('play',2,key,0);
  assert.ok(seats().every(s=>s.lane===-1&&s.jet===2&&!('ids' in s)&&!('key' in s)));
  const underway=seats();
  assert.deepEqual(join(340).log[0].peers.slice(0,2).map(p=>p.activity),underway);
  assert.ok(!c.log.some(e=>['pair','play'].includes(e.type)));
  b.close();
  assert.equal(c.log.findLast(e=>e.sid===a.sid).activity,undefined);
  assert.equal(c.log.at(-1).type,'leave');
});

test('private outings enforce location, role, single trick, consent and stale round checks',async t=>{
  const {HIDE,SOAP}=await import('../site/games/gwanggyo-lake/outings.mjs');
  const {join,pass}=await fixture(t);
  const a=join(0,3200,'나무',true),b=join(110,3200,'물결',true),old=join(201);
  a.input('ask',HIDE,old.sid);assert.ok(!old.data.ask);
  a.input('ask',SOAP,b.sid);assert.ok(!a.data.ask);
  a.input('ask',HIDE,b.sid);const key=a.data.ask.key;b.input('answer',1,key);
  const game=()=>b.data.pair.game;
  const late=join(202,3200,'고래',true);
  assert.deepEqual(late.log[0].peers[0].activity,{kind:HIDE});
  assert.deepEqual(late.log.find(m=>m.type==='clock').pairs,[]);
  b.input('play',1,key,0);assert.equal(game().spot,-1);
  a.input('play',1,key,0);assert.equal(game().spot,1);
  a.input('play',1,key,0);assert.equal(game().trick,-1);
  a.input('play',0,key,0);a.input('play',2,key,0);assert.equal(game().trick,0);
  b.input('play',1,key,0);assert.equal(game().won,true);
  a.input('play',99,key,0);assert.equal(game().lead,0);
  b.input('play',99,key,0);assert.equal(game().lead,1);
  b.input('play',2,key,0);assert.equal(game().spot,-1);
  b.input('play',2,key,1);assert.equal(game().spot,2);
  assert.ok(!late.log.some(e=>e.type==='play'||e.type==='pair'));
  a.close();assert.ok(!b.data.pair);pass(5000);
});

test('soap bursts, boat crossing and lunch layouts are bounded and reproducible',async()=>{
  const {SOAP,BOAT,BOX,initial,change,underArch,unpack,course}=await import('../site/games/gwanggyo-lake/outings.mjs');
  let g=initial(SOAP,0);
  g=change(g,0,2,1000);
  assert.ok(!change(g,0,5,2000));
  g=change(g,1,5,2100);assert.equal(g.popped,32);
  g=change(g,1,2,2200);assert.equal(g.popped,63);
  let boat=initial(BOAT,0);
  assert.ok(!change(boat,1,-1,100));
  boat=change(boat,0,-1,500);boat=change(boat,1,2,800);
  assert.ok(underArch(boat,course*.32));assert.ok(!underArch(boat,course*.8));
  assert.ok(!change(boat,1,99,900));
  boat=change(change(boat,1,99,course+20),0,99,course+500);
  assert.equal(boat.lead,1);
  const lunch=change(initial(BOX,0),1,3,100);
  const cells=[1,0,2,0,3,0,0,0,0];
  assert.ok(!change(lunch,0,[3],110));assert.ok(!change(lunch,1,cells,120));
  assert.ok(!change(lunch,0,Array(9).fill(2),120));
  const ready=change(lunch,0,cells,130);
  assert.equal(change(ready,1,4,200).eaten,16);
  assert.deepEqual(unpack(JSON.stringify({version:1,cells})),cells);
  assert.equal(unpack(JSON.stringify({version:2,cells})),null);
  assert.equal(unpack('bad'),null);
});

test('nicknames are session labels only, checked on join and omitted from motion updates',async t=>{
  const {nickname}=await import('../site/games/gwanggyo-lake/nickname.mjs');
  const {label}=await import('../site/games/gwanggyo-lake/together.mjs');
  assert.equal(nickname(' 구름냥 '),'구름냥');
  assert.equal(nickname('Blue7'),'Blue7');
  for(const bad of ['','허용길이를넘긴닉네임','전화번호','12345678','hello123','<a>','a@b','a b','a\u200db','관리자','Admin',null,{}]){
    assert.equal(nickname(bad),'');
  }
  const {join}=await fixture(t);
  const first=join(0,3200,'노을별'),second=join(125,3198,'Sky99');
  assert.equal(second.log[0].peers[0].nick,'노을별');
  assert.equal(first.log.at(-1).nick,'Sky99');
  second.input(129,3198,314,1);
  assert.ok(!('nick' in first.log.at(-1)));
  second.input('join',0,'새이름');
  assert.equal(second.data.nick,'Sky99');
  second.close();
  const next=join(125,3198,'<img>');
  assert.equal(next.data.id,2);
  assert.equal(next.data.nick,'');
  assert.ok(!('nick' in first.log.at(-1)));
  const legacy=join(250,3190);
  assert.equal(legacy.log[0].peers.find(p=>p.id===2).nick,undefined);
  assert.equal(label({id:1,nick:'별',duplicate:true}),'별 · 1');
  assert.equal(label({id:1,nick:'별',hidden:true}),'민트 비옷');
});

test('only the recipient can consent, competing requests, hidden, far and expired peers are rejected',async t=>{
  const {join,pass}=await fixture(t),a=join(),b=join(125),c=join(250),d=join(900,3100);
  a.input('ask',0,d.sid);
  assert.equal(d.data.ask,undefined);
  b.input('quiet',1);
  a.input('ask',0,b.sid);
  assert.equal(b.data.ask,undefined);
  b.input('quiet',0);
  b.input('hide',1,a.sid);
  a.input('feel',4,b.sid);
  a.input('ask',0,b.sid);
  assert.equal(b.data.ask,undefined);
  assert.ok(!b.log.some(e=>e.type==='feel'));
  b.input('hide',0,a.sid);
  a.input('ask',0,b.sid);
  const key=b.data.ask.key;
  c.input('ask',2,b.sid);
  a.input('answer',1,key);
  c.input('answer',1,key);
  assert.equal(a.data.pair,undefined);
  assert.equal(c.data.ask,undefined);
  b.input('answer',0,key);
  assert.equal(a.log.at(-1).reason,'decline');
  a.input('ask',0,b.sid);
  assert.equal(a.data.ask,undefined);
  pass(4001);a.input('ask',0,b.sid);a.input('end',a.data.ask.key);
  assert.equal(b.log.at(-1).reason,'cancel');
  pass(4001);a.input('ask',0,b.sid);
  pass(15001);b.input('answer',1,b.data.ask.key);
  assert.equal(a.log.at(-1).reason,'timeout');
  assert.equal(b.data.pair,undefined);
  a.input('ask',0,b.sid);b.input(126,3200,314,1);
  assert.equal(a.data.ask,undefined);
});

test('hibernated pairs agree on time and release seats and session keys on departure',async t=>{
  const {join,pass}=await fixture(t),a=join(),b=join(125),c=join(250);
  for(const kind of [0,1,2,4,5,3]){
    a.input('ask',kind,b.sid);
    b.input('answer',1,b.data.ask.key);
    assert.deepEqual(a.data.pair,b.data.pair);
    assert.deepEqual(a.data.pair,c.log.at(-1).pair);
    pass(2000);
    if(kind===3)break;
    if(kind===5){
      b.input('route',1,b.data.pair.key);
      assert.equal(a.data.pair.dest,undefined);
      a.input('answer',1,a.data.ask.key);
      assert.equal(a.data.pair.dest,1);
    }
    a.input('end',a.data.pair.key);
    assert.equal(b.data.pair,undefined);
    pass(2500);a.input(0,3200,314,0);b.input(125,3200,314,0);
  }
  c.input(250,3200,314,2);
  assert.equal(c.data.p[3],0);
  b.close();
  assert.equal(a.data.pair,undefined);
  const fresh=join(125);
  assert.equal(fresh.data.id,2);assert.notEqual(fresh.sid,b.sid);
  pass(4000);a.input('ask',3,b.sid);
  assert.equal(fresh.data.ask,undefined);
  a.input('ask',3,fresh.sid);
  assert.ok(fresh.data.ask);
});

test('companion lanes stay clear of bench and preserve spacing on every route',async()=>{
  const {begin,journey,sample,WALK}=await import('../site/games/gwanggyo-lake/duet.mjs');
  let pair=begin({kind:WALK},{p:[0,3200,314,0]},{p:[125,3198,314,0]},0);
  for(const dest of [1,3,0,2,1,0]){
    pair=journey(pair,dest,40000);
    for(let now=pair.at;now<pair.at+24000;now+=30){
      const [a,b]=[0,1].map(i=>sample(pair,i,now));
      assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-1.18)<.001);
      for(const {x,z} of [a,b]){
        assert.ok(Math.hypot(x,z)<34);
        assert.ok(Math.abs(x+2.75)>=1.55||Math.abs(z-31)>=.77);
      }
    }
  }
});

test('two contributors complete one shared ribbon and only neighbours hear validated notes',async t=>{
  const {join,pass}=await fixture(t),a=join(),b=join(125),c=join(-2660,-1778);
  a.input('wind',6);
  assert.equal(b.log.at(-1).ticks,5);
  a.input('wind','4');
  b.input('wind',1);
  assert.equal(a.log.at(-1).ticks,6);
  assert.equal(c.log.at(-1).count,2);
  a.input('note',2);
  assert.ok(!b.log.some(e=>e.type==='note'));
  a.input(-2660,-1778,0,0);
  pass(200);a.input('note',1);a.input('note',2);
  assert.equal(c.log.filter(e=>e.type==='note').length,1);
  assert.ok(!b.log.some(e=>e.type==='note'));
  const crowd=Array.from({length:5},(_,i)=>join(i*100));
  assert.equal(join(),null);
  const other=crowd.at(-1);
  assert.equal(other.log[0].peers.length,7);
  pass(1000);a.input('ask',5,c.sid);c.input('answer',1,c.data.ask.key);
  const n=other.log.length;
  pass(2000);
  assert.equal(other.log.length,n);
  c.close();
  assert.equal(a.data.pair,undefined);
});

test('phone app switching keeps the room, rechecks stalled sockets, and releases a long absence',async t=>{
  const {together}=await import('../site/games/gwanggyo-lake/together.mjs');
  const sockets=[],phases=[];
  class Socket {
    readyState=1;
    bufferedAmount=0;
    sent=[];
    constructor(){sockets.push(this);}
    send(data){this.sent.push(data);}
    close(){this.readyState=3;this.onclose({code:1000});}
    hello(){this.onmessage({data:JSON.stringify({type:'hello',id:1,peers:[{id:2,p:[125,3198,314,0]}]})});}
  }
  const win=new EventTarget(),doc=new EventTarget();
  const hide=value=>{doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'));};
  for(const [k,value] of Object.entries({window:win,document:doc,navigator:{onLine:true},WebSocket:Socket})){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value});
    t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
  }
  t.mock.timers.enable({apis:['setTimeout']});
  const tick=ms=>t.mock.timers.tick(ms);
  const party=together({p:{x:0,z:32},face:0},s=>phases.push(s.phase),()=>{},()=>{});
  assert.equal(sockets.length,0);
  party.join(1);party.join(1,'01012345');party.join(4,'달빛오리');
  assert.equal(sockets.length,0);
  party.join(1,'달빛오리');sockets[0].hello();
  tick(25000);assert.equal(sockets[0].sent.at(-1),'ping');
  hide(true);tick(60000);
  assert.equal(sockets[0].readyState,1);
  assert.equal(party.peers.size,1);
  hide(false);
  assert.deepEqual(sockets[0].sent.slice(-2),['ping','ping']);
  sockets[0].onmessage({data:'pong'});
  tick(12000);assert.equal(phases.at(-1),'live');
  hide(true);tick(16000);hide(false);
  // An OS-discarded socket can still look open but won't answer the check.
  tick(5001);assert.equal(phases.at(-1),'retry');
  tick(1600);assert.equal(sockets.length,2);
  sockets[1].hello();
  hide(true);tick(180001);
  assert.equal(sockets[1].readyState,3);
  assert.equal(party.peers.size,0);
  hide(false);sockets[2].hello();
  party.stop();hide(true);hide(false);tick(250000);
  assert.equal(phases.at(-1),'entry');
  assert.equal(sockets.length,3);
  party.join(2,'봄날토끼');
  sockets[3].onclose({code:4001});
  assert.equal(phases.at(-1),'full');
  party.join(3,'봄날토끼');
  for(let i=0;i<7;i++){
    sockets.at(-1).onclose({code:1011});
    tick(21000);
  }
  assert.equal(phases.at(-1),'failed');
  const total=sockets.length;
  win.dispatchEvent(new Event('online'));tick(60000);
  assert.equal(sockets.length,total);
  assert.equal(party.self,0);
});
