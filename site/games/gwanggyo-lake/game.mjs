import {wildlifeNames} from './wildlife.mjs';
import {dressUp,space,fieldWidth,fieldDepth} from './profile.mjs';
import {partners} from './partners.mjs';
import {nickname,suggestion} from './nickname.mjs';
import {WALK} from './duet.mjs';
import {socialUI} from './social.mjs';
import {chatUI} from './chat.mjs';
import {makeScene} from './scene.mjs';
import {soundscape} from './sound.mjs';
import {playUI} from './play-ui.mjs';
import {courtUI} from './court-ui.mjs';
import {HIDE,SOAP,BOAT,siteFor,boatPosition} from './outings.mjs';
import {together,coats} from './together.mjs';
import {key,readState,wind,pullGesture,angle,delta,nearby,nearHillstate,point,places,move,nextStep,clamp} from './walk.mjs';
import {entry,rooms,roomAt,routeInside,stepInside} from './plan.mjs';
import {homePlay,roomHint,outfits} from './home-play.mjs';

const $=id=>document.getElementById(id);
const icons={
  ball:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2v20M5 5q8 7 0 14M19 5q-8 7 0 14',
  chat:'M7 18H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4zM7 10h.1m4.9 0h.1m4.9 0h.1',
  rest:'M2 5v15m20 0v-8q0-2-2-2h-9v6M2 16h20M8 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  tv:'M2 5h20v13H2zM8 21h8m-6-13 5 3-5 3z',
  snack:'M21 12a9 9 0 1 1-10-9q-1 4 4 4 0 5 6 5M8 10h1m4 5h1m-6 1h1',
  dress:'m8 3-6 4 3 5 2-1v10h10V11l2 1 3-5-6-4q-4 6-8 0Z',
  wash:'M12 2Q4 12 5 15a7 7 0 0 0 14 0q0-4-7-13ZM9 15q0 3 3 3',
  toilet:'M5 3h14v18H5zM9 12h1M3 21h18',
  garden:'M12 21v-6Q2 15 3 6q10 0 9 9M12 13Q11 3 21 3q0 10-9 10',
  group:'M10 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2M17 4a4 4 0 0 1 0 7m2 4q4 1 3 6',
  hand:'M6 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v8c0 9-10 9-13 3l-3-5q0-4 4 0M20 3l2 3m-1 3 2 1',
  home:'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
  back:'M21 12H3m7-7-7 7 7 7',
  zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17m6 3V5',
  mute:'M11 4 5 9H2v6h3l6 5Z M16 9l6 6m0-6-6 6',
  audio:'M11 4 5 9H2v6h3l6 5Z M15 8q4 4 0 8m3-11q7 7 0 14',
  settings:'M3 7h9m6 0h3M3 17h3m6 0h9M18 7a3 3 0 1 0-6 0 3 3 0 0 0 6 0M12 17a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  lamp:'M8 6V5a4 4 0 0 1 8 0v1M7 7h10l2 3H5z M7 10 6 19h12l-1-9M5 22h14M12 13v3',
  bench:'M3 5h18v6H3zM2 14h20v3H2zM5 17v4m14-4v4M6 11v3m12-3v3',
  camera:'M2 8h4l2-3h8l2 3h4v12H2z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  close:'M6 6l12 12M18 6 6 18',
  turn:'M20 11a8 8 0 1 0-2 7M20 5v6h-6',
  stop:'M6 5h12v14H6Z',stand:'M12 21V3m-7 7 7-7 7 7',
  leaf:'M20 3C20 20 9 23 5 17S4 7 20 3ZM3 21l11-11',
  wave:'M2 8q2 3 5 0t5 0 5 0 5 0M2 15q2 3 5 0t5 0 5 0 5 0',
  duck:'M18 11q1-7-4-7t-3 8Q5 14 2 10q0 10 10 10t6-9l4-1-4-2m-3 0h.1'
};
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',svg(e.dataset.icon)));
const canvas=$('world'),panel=$('panel'),main=document.querySelector('main');
const welcome=$('welcome'),nick=$('nickname'),startRoom=$('startRoom');
const sound=soundscape(), held=new Set();
const arrivalYaw=[0,.12,Math.PI,-.34];
let save;
try{save=readState(localStorage.getItem(key));}catch{save=readState(null);save.locked=true;}
const view={p:point(0),face:Math.PI,yaw:0,pitch:.105,zoom:4.95,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  walking:false,seated:false,mode:'',dest:null,changed:true};
let lastPlace,drag,returnTo,melody,scene,noticeTimer,autoTurn=false,destinationIndex;
function store(){
  try{
    if(readState(localStorage.getItem(key)).locked)save.locked=true;
    if(!save.locked)localStorage.setItem(key,JSON.stringify(save));
  }catch{save.locked=true;}
}
function notice(text,ms=3400){
  clearTimeout(noticeTimer);
  $('notice').textContent=text;
  $('notice').hidden=!text;
  if(text)noticeTimer=setTimeout(()=>$('notice').hidden=true,ms);
}
function hud(){
  $('visit').hidden=!!space(view)||!!view.dest||!nearHillstate(view.p);
  const stop=nearby(view.p);
  $('outings').hidden=!!(space(view)||view.dest||view.seated||stop<0||stop>1);
  $('outings').dataset.site=String(stop);
  $('watch').hidden=!!(space(view)||view.dest||view.seated||stop<0);
  $('watch').textContent=view.watch!=null?'산책으로':wildlifeNames[stop]+' 보기';
  $('watch').setAttribute('aria-pressed',view.watch!=null);
  if(view.yard){$('place').textContent='운동장';return;}
  if(view.home){
    $('place').textContent=roomAt(view.home.p);
    return;
  }
  const site=nearby(view.p);
  $('place').textContent=places[site]?.name||(nearHillstate(view.p)?places[3].name:'원천호수 산책길');
  $('ticks').textContent=save.ticks+' / 6';
  const a=$('action');
  a.dataset.seated=String(view.seated);
  const [icon,text]=view.dest?['stop','멈추기']:view.seated?['stand','일어나기']:site<0?['map','지도 열기']:[places[site].icon,places[site].action];
  a.innerHTML=svg(icon)+text;
  lastPlace=site;
}
function halt(){
  held.clear();drag=null;view.watch=null;
  if(view.yard)view.yard.goal=null;
  if(view.home){
    view.home.route=[];
    if(view.home.pending){view.home.pending=null;play.refresh();}
  }
  view.dest=null;view.walking=false;
  autoTurn=false;
  hud();
}
$('watch').onclick=()=>{
  const watching=view.watch!=null;
  if(duo.busy||view.selected||$('watch').hidden)return;
  halt();
  if(!watching)view.watch=nearby(view.p);
  view.changed=true;notice('');hud();canvas.focus();
};
function close(){
  clearInterval(melody);melody=null;
  $('auto').setAttribute('aria-pressed','false');
  view.mode='';view.changed=true;
  panel.close();
  returnTo?.focus({preventScroll:true});
  halt();
}
function open(id,title){
  if(panel.open)return;
  if(view.pair&&id!=='together'&&id!=='options'&&!(id==='atlas'&&view.pair.kind===WALK))duo.stop(true);
  returnTo=document.activeElement;
  halt();notice('');
  view.mode=id;view.changed=true;
  $('title').textContent=title;
  for(const section of panel.querySelectorAll('section'))section.hidden=section.id!==id;
  panel.classList.toggle('tool',!['atlas','houseMap','options','together'].includes(id));
  panel.showModal();
}
$('close').onclick=close;
panel.oncancel=e=>{e.preventDefault();close();};
panel.onclick=e=>{
  const r=panel.getBoundingClientRect();
  if(e.target===panel && (e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom||e.clientY<r.top))close();
};
function walkTo(dest,index=-1){
  halt();
  destinationIndex=index;
  view.dest=dest;view.seated=false;view.changed=true;
  autoTurn=true;
  notice('');hud();canvas.focus();
}
places.forEach((place,i)=>{
  const button=document.createElement('button');
  button.innerHTML='<b>'+(i+1)+'</b>'+place.name+'<small></small>';
  button.onclick=()=>{
    close();
    if(duo.propose(i))return;
    duo.stop(true);walkTo(point(place.angle),i);
  };
  $('routes').append(button);
  const x=160+Math.sin(place.angle)*121,y=132+Math.cos(place.angle)*99;
  $('pins').insertAdjacentHTML('beforeend','<g style="cursor:pointer"><circle cx="'+x+'" cy="'+y+'" r="22" fill="transparent"/><circle cx="'+x+'" cy="'+y+'" r="14" fill="#1b3343"/><text x="'+x+'" y="'+(y+6)+'">'+(i+1)+'</text></g>');
  $('pins').lastElementChild.onclick=()=>button.click();
});
function map(){
  if(view.home){
    for(const b of $('destinations').children)b.setAttribute('aria-current',b.textContent===roomAt(view.home.p));
    open('houseMap','방 찾아가기');
    return;
  }
  companionsOnMap();
  const a=angle(view.p);
  const pos=(x,y)=>'translate('+x+' '+y+')';
  $('marker').setAttribute('transform',pos(160+Math.sin(a)*98,132+Math.cos(a)*78));
  Array.from($('routes').children).forEach((b,i)=>{
    const current=nearby(view.p)===i;
    b.setAttribute('aria-current',current);
    b.querySelector('small').textContent=view.partner?'제안':current?'여기':'걸어가기';
  });
  $('mapHint').textContent=view.partner?'금색 테두리가 동반자예요. 수락하면 함께 출발해요.':'2번 학교 앞에서 운동장으로, 4번 수변길에서 솜이네 집으로 갈 수 있어요.';
  open('atlas','산책 지도');
}
$('map').onclick=map;
const play=homePlay(view,$,sound,notice,goInside,svg);
const parkLabel=canvas.ariaLabel;
function zoomHome(closeUp){
  view.home.closeUp=closeUp;
  $('zoom').innerHTML=closeUp?svg('fit')+'집 전체 보기':svg('zoom')+'가까이 보기';
  canvas.focus();
}
function updateLocation(){
  const away=!!space(view);
  for(const id of ['lamp','action','parkHelp'])$(id).hidden=away;
  $('friends').disabled=away;
  $('friends').title=away?'같은 공간에 있는 사람':'산책방 바꾸기 (P)';
  $('houseHelp').hidden=!view.home;
  $('yardHelp').hidden=$('yardView').hidden=$('fromYard').hidden=$('yardGames').hidden=!view.yard;
  $('map').hidden=!!view.yard;
  $('location').textContent=view.home?'솜이네 집':view.yard?'호수초등학교':'광교호수공원';
  $('map').ariaLabel=view.home?'방 찾아가기':'산책 지도';
  $('map').title=$('map').ariaLabel+' (M)';
  canvas.ariaLabel=view.home?'솜이네 집. 바닥을 누르거나 방향키로 걸어요. M으로 방을 골라요.':
    view.yard?'호수초등학교 운동장. 방향키로 달리고 G로 미니게임을 열어요. Esc로 돌아가요.':parkLabel;
  view.changed=true;
  hud();canvas.focus();
  lastStatus='';
  view.party.changeSpace();
}
function yard(inside){
  if(inside===!!view.yard||inside&&(nearby(view.p)!==1||view.dest||duo.busy||view.selected))return;
  halt();
  $('yardView').textContent='전체 보기';
  const slot=view.party.self-1;
  view.yard=inside?{p:{x:(slot%4-.5)*1.19,z:3.5-1.3*Math.floor(slot/4)},face:0}:null;
  notice(inside?'트랙을 달리거나 미니게임을 골라 보세요!':'');
  updateLocation();
}
$('yardView').onclick=()=>{
  view.yard.overview=!view.yard.overview;
  $('yardView').textContent=view.yard.overview?'가까이 보기':'전체 보기';
  canvas.focus();
};
$('toYard').onclick=()=>yard(true);
$('fromYard').onclick=()=>yard(false);
function visit(inside){
  if(inside===!!view.home||inside&&(!nearHillstate(view.p)||view.dest||duo.busy||view.selected))return;
  halt();
  if(inside){
    const slot=view.party.self-1;
    const p={x:slot%2?.61:1.49,z:entry.z-.78*Math.floor(slot/2)};
    view.home={p,face:.48,route:[],prefs:play.prefs,petals:0};
    zoomHome(false);
    sound.tone(784,.48);sound.tone(587,.6,.19);
  }else{
    view.home=null;
  }
  play.refresh();
  notice(inside?'가구를 눌러 놀거나 지도에서 방을 골라요!':'',3000);
  updateLocation();
}
$('visit').onclick=()=>visit(true);
$('backToLake').onclick=()=>visit(false);
$('zoom').onclick=()=>zoomHome(!view.home.closeUp);
function goInside(goal,station){
  halt();canvas.focus();
  const home=view.home;
  social.dismiss();
  home.active=null;
  home.route=goal?routeInside(home.p,goal):[];
  home.pending=home.route.length?station:null;
  play.refresh();
  notice(home.route.length?'':'집 안의 바닥을 누르거나 지도에서 방을 골라요.');
}
for(const [name,x,z] of rooms){
  const b=document.createElement('button');
  b.textContent=b.ariaLabel=name;
  const hint=roomHint(name);
  if(hint)b.dataset.hint=hint;
  b.onclick=()=>{close();goInside({x,z});};
  $('destinations').append(b);
}
function companionsOnMap(){
  const dots=[];
  for(const guest of view.party.peers.values()){
    const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
    const a=guest.seated?-.088:angle(guest);
    const boat=guest.activity?.kind===BOAT?boatPosition(guest.activity,view.party.now()):null;
    dot.setAttribute('cx',160+(boat?boat.x/32:Math.sin(a))*80);
    dot.setAttribute('cy',132+(boat?boat.z/32:Math.cos(a))*61);
    dot.setAttribute('r',guest===view.partner?9:7);
    dot.setAttribute('stroke',guest===view.partner?'#ffdc86':'#15253b');
    dot.setAttribute('stroke-width',2);
    dot.setAttribute('fill',coats[guest.id-1]);
    dots.push(dot);
  }
  $('friendsMap').replaceChildren(...dots);
}
// A disconnected visitor may finish an indoor activity before rejoining the lake.
function showEntry(phase,room){
  if(panel.open)close();
  halt();notice('');
  main.hidden=true;
  const waiting=!!room;
  $('naming').hidden=waiting;
  $('connecting').hidden=!waiting;
  $('startQuiet').checked=!!view.quiet;
  if(waiting){
    startRoom.value=String(room);
    const state={joining:'입장 중…',retry:'다시 연결 중…',offline:'인터넷에 연결되면 자동으로 입장해요.'};
    $('joinStatus').textContent=room+'번 호수 · '+state[phase];
  }else{
    const error={full:'방이 가득 찼어요. 다른 호수를 골라 주세요.',failed:'연결할 수 없어요. 산책방을 골라 다시 시도해 주세요.'};
    $('nickError').hidden=!error[phase];
    $('nickError').textContent=error[phase]||'';
    nick.removeAttribute('aria-invalid');
  }
  if(!welcome.open)welcome.showModal();
  frameWelcome();
  if(waiting)$('joinStatus').focus();
  else if(phase==='full')startRoom.focus();
  else nick.focus();
}
function frameWelcome(){
  if(!welcome.open)return;
  const {left,top}=welcome.getBoundingClientRect();
  // Give the avatar the space above the card on phones, or beside it on desktop.
  view.intro=left>top?{width:left,height:canvas.clientHeight}:{width:canvas.clientWidth,height:top};
  view.changed=true;
}
new ResizeObserver(frameWelcome).observe(welcome);
window.addEventListener('resize',frameWelcome);
let lastStatus='';
function company({phase,room,self,peers}){
  if(!scene)return;
  social.refresh();
  if(view.mode==='atlas')companionsOnMap();
  if(!view.seated&&$('action').dataset.seated==='true')hud();
  const count=self?peers.size+1:0;
  view.changed=true;
  const signature=[phase,room,count].join('.');
  if(lastStatus===signature)return;
  lastStatus=signature;
  $('friends').dataset.phase=phase;
  if(phase!=='live'){
    $('hello').hidden=true;
    if(space(view)){
      $('presence').textContent=room?'연결 대기 중':'연결 끊김';
      return;
    }
    $('presence').textContent='';
    showEntry(phase,room);
    return;
  }
  if(welcome.open){
    welcome.close();view.intro=null;main.hidden=false;
    canvas.focus();
  }
  const text=room+'번 호수 · '+count+'명';
  $('presence').textContent=text;
  $('companyStatus').textContent=text+' · '+view.nick+' (나)';
  $('hello').hidden=false;
  Array.from($('rooms').children).forEach((b,i)=>b.setAttribute('aria-current',room===i+1));
}
let windTimer,turns=0;
view.party=together(view,company,notice,msg=>{
  if(msg.type==='ask'&&!view.pair){
    if(view.game||view.court.playing){view.party.send('answer',0,msg.ask.key);return;}
    if(view.mode==='court')view.court.leave();
    if(view.yard){if(panel.open)close();halt();notice('');}
  }
  chat.event(msg);
  social.event(msg);
  if(msg.type==='clear'){
    if(view.game&&!view.home)view.outings.leave();
    clearTimeout(windTimer);windTimer=null;turns=0;view.light=null;
    $('shared').hidden=true;
  }
  if(msg.type==='lights'){
    const complete=msg.complete&&msg.complete!==view.light?.complete;
    view.light=msg;
    $('shared').hidden=false;
    $('shared').textContent='함께 만든 빛길 · '+msg.ticks+' / 6 · '+msg.count+'명'+
      (msg.ticks===5&&msg.count===1?' · 친구의 빛을 기다려요':'');
    if(complete&&view.party.now()-msg.complete<2000){
      scene.wind();scene.ripple(0);
      [523,784,1047,1319].forEach((hz,i)=>sound.tone(hz,1.5,.19*i));
      notice('함께 밝힌 빛길에 별이 내렸어요!');
    }
  }
  if(msg.type==='note')note(msg.value,true);
});
const duo=partners(view,halt,notice,sound,close,()=>scene.capture(view,save,remember));
const social=socialUI(view,halt,notice,sound,duo);
const chat=chatUI(view,halt,social);
view.court=courtUI(view,halt,duo,social,sound,notice);
const saveProfile=dressUp(view,play,outfits,$,frameWelcome);
view.outfit=()=>play.prefs.outfit;
view.outings=playUI(view,halt,duo,sound,()=>$('photo').click());
welcome.oncancel=e=>{
  e.preventDefault();
  if(!$('wardrobe').hidden)$('doneStyle').click();
};
$('friends').onclick=()=>open('together','함께 걷기');
nick.onfocus=()=>nick.select();
nick.oninput=()=>{
  $('nickError').hidden=true;
  nick.removeAttribute('aria-invalid');
};
$('another').onclick=()=>{
  const old=nick.value;
  do{nick.value=suggestion();}while(nick.value===old);
  nick.oninput();nick.focus();
};
$('naming').onsubmit=e=>{
  e.preventDefault();
  if($('naming').hidden)return;
  const name=nickname(nick.value);
  if(!name){
    $('nickError').textContent=nick.value.trim()?'다른 별명을 입력하거나 추천을 눌러 주세요.':'닉네임을 입력하거나 추천을 눌러 주세요.';
    $('nickError').hidden=false;
    nick.setAttribute('aria-invalid','true');nick.focus();return;
  }
  if(!saveProfile())return;
  nick.value=name;
  view.quiet=$('quiet').checked=$('startQuiet').checked;
  view.chatOff=$('startChatOff').checked;
  view.party.join(Number(startRoom.value),name);
};
$('cancelJoin').onclick=()=>view.party.stop();
Array.from($('rooms').children).forEach((b,i)=>b.onclick=()=>{
  close();canvas.focus();
  if(b.getAttribute('aria-current')!=='true')view.party.join(i+1,nick.value);
});
$('leave').onclick=()=>{
  discard();nick.value='';startRoom.value='1';$('companyStatus').textContent='';
  view.party.stop();
};
function greet(){
  if(view.pair||view.home?.active?.kind==='toilet'||!view.party.wave())return;
  scene.greet();
  notice('손을 흔들었어요!',1800);
}
$('hello').onclick=greet;
function soundUI(){
  $('sound').innerHTML=svg(save.sound?'audio':'mute');
  $('sound').ariaLabel=$('sound').title=save.sound?'소리 끄기':'소리 켜기';
  $('audio').checked=save.sound;
  for(const id of ['ambient','effects'])$(id).value=save[id]*100;
}
function toggleSound(){
  save.sound=!save.sound;soundUI();sound.update(save);store();
}
$('sound').onclick=toggleSound;
$('audio').onchange=toggleSound;
for(const id of ['ambient','effects'])$(id).oninput=e=>{
  save[id]=e.target.valueAsNumber/100;
  if(!save.sound)toggleSound();
  else {sound.update(save);store();}
  if(id==='effects')sound.tone(660,.16);
};
$('settings').onclick=()=>{
  $('reduced').checked=view.reduced;
  $('saveStatus').textContent=save.locked?'이번 산책은 저장하지 않아요. 기존 기록은 그대로 유지해요.':'랜턴과 소리 설정이 이 브라우저에 저장돼요.';
  open('options',view.home?'소리와 조작법':'산책 설정');
};
$('reduced').onchange=e=>{view.reduced=e.target.checked;view.changed=true;};
function gauge(){
  $('count').textContent='태엽 감기  '+save.ticks+' / 6';
  $('gauge').innerHTML=Array.from({length:6},(_,i)=>i<save.ticks?'<i class="on"></i>':'<i></i>').join('');
  $('tip').textContent=save.ticks===6?'호수에 금빛 길이 열렸어요!':'누르거나 옆으로 밀어 불빛을 켜요.';
  hud();
}
function lantern(){
  open('lantern','노을 랜턴');
  gauge();
  $('wind').focus();
}
$('lamp').onclick=lantern;
function turn(){
  if(view.party.sid){
    turns=Math.min(6,turns+1);
    windTimer??=setTimeout(()=>{
      view.party.send('wind',turns);
      windTimer=null;turns=0;
    },250);
  }
  save=wind(save);
  gauge();store();scene.wind();
  sound.tone(310+save.ticks*46,.24);
  if(save.ticks===6){
    scene.ripple(0);
    [523,659,784].forEach((hz,i)=>sound.tone(hz,1.3,.12*i));
  }
}
const gesture=pullGesture();
$('wind').onpointerdown=e=>{
  if(!e.isPrimary)return;
  gesture.start(e.clientX);
  e.currentTarget.setPointerCapture(e.pointerId);
};
$('wind').onpointermove=e=>{
  if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
  let n=gesture.drag(e.clientX);
  while(n--)turn();
};
$('wind').onpointerup=e=>{if(e.isPrimary&&gesture.finish())turn();};
$('wind').onpointercancel=()=>gesture.finish(true);
$('wind').onclick=e=>{if(e.detail===0)turn();};
function highlight(el){
  el.classList.add('play');
  clearTimeout(el.timer);
  el.timer=setTimeout(()=>el.classList.remove('play'),480);
}
const keys=document.querySelector('.keys');
function note(i,remote=false){
  if(!remote)view.party.send('note',i);
  sound.tone([523.25,659.25,783.99][i],1.45);
  highlight(keys.children[i]);scene.ripple(1,i);
}
['도','미','솔'].forEach((n,i)=>{
  const b=document.createElement('button');b.textContent=n;b.onclick=()=>note(i);
  keys.append(b);
});
$('auto').onclick=()=>{
  if(melody){clearInterval(melody);melody=null;}
  else {
    let i=0;
    const play=()=>note([0,1,2,1,0,2][i++%6]);
    play();melody=setInterval(play,850);
  }
  $('auto').setAttribute('aria-pressed',!!melody);
};
let current=0;
function shimmer(i){
  current=(i+6)%6;scene.touch(current);
  sound.tone(390+current*58,.65);
  highlight($('ripples').children[current]);
}
for(let i=0;i<6;i++){
  const b=document.createElement('button');
  b.textContent=i+1;b.ariaLabel=(i+1)+'번째 물빛';
  b.onclick=e=>{if(!e.detail)shimmer(i);};
  $('ripples').append(b);
}
function sweep(e){
  const r=$('ripples').getBoundingClientRect();
  const i=clamp(Math.floor((e.clientX-r.left)/r.width*6),0,5);
  if(e.type==='pointerdown'||current!==i)shimmer(i);
}
$('ripples').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);sweep(e);};
$('ripples').onpointermove=e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))sweep(e);};
function act(){
  if(duo.stop(true))return;
  if(view.dest){halt();return;}
  if(view.seated){stand();return;}
  const site=nearby(view.p);
  halt();
  view.changed=true;
  notice('');
  if(site===0){
    view.seated=true;view.yaw=0;view.pitch=.1;
    hud();canvas.focus();
  }else if(site===1){
    open('leaves','나뭇잎 건반');
  }else if(site===2){
    view.yaw=Math.PI;view.face=0;view.pitch=.26;
    scene.ripple();sound.tone(392);sound.tone(523,.35,.24);
    view.party.wave();
    notice('오리 가족이 고개를 끄덕여요!');
  }else if(site===3)open('reflection','물빛 만지기');
  else map();
}
$('action').onclick=act;
function stand(){view.seated=false;view.changed=true;hud();canvas.focus();}
function discard(){
  const link=$('download');
  if(link.hasAttribute('href'))URL.revokeObjectURL(link.href);
  link.removeAttribute('href');$('keepsake').hidden=true;
}
$('discard').onclick=discard;
function remember(blob){
  if(!blob){notice('사진을 만들지 못했어요.');return;}
  discard();
  const link=$('download');
  link.download='광교호수공원-'+Date.now()+'.png';
  link.href=URL.createObjectURL(blob);
  $('keepsake').hidden=false;
}
$('photo').onclick=()=>scene.capture(view,save,blob=>{
  if(!blob){notice('사진을 만들지 못했어요.');return;}
  const a=document.createElement('a');
  a.download=(view.home?'솜이네-집-':view.yard?'호수초등학교-':'광교호수공원-')+Date.now()+'.png';
  a.href=URL.createObjectURL(blob);a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  notice('사진을 만들었어요.');
});

const arrows=['arrowright','arrowleft','arrowup','arrowdown'];
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(welcome.open||view.game||view.mode==='court'||chat.open||e.isComposing||e.defaultPrevented)return;
  if(e.metaKey||e.altKey||e.ctrlKey)return;
  if(panel.open){
    if(view.mode==='lantern'&&k==='arrowright'){e.preventDefault();turn();}
    if(view.mode==='reflection'&&arrows.slice(0,2).includes(k)){e.preventDefault();shimmer(current+(k==='arrowright'?1:-1));}
    return;
  }
  if(!scene)return;
  if(k==='t'&&!e.repeat){e.preventDefault();chat.show(true);return;}
  if(space(view)){
    if(k==='escape'&&view.selected){social.dismiss();return;}
    if(!e.repeat&&k==='h')greet();
    if(!e.repeat&&k==='f')social.cycle();
    if([...arrows,'w','a','s','d'].includes(k))social.dismiss();
  }
  if(view.yard){
    if(k==='escape'&&!duo.stop())yard(false);
    if(k==='g'&&!e.repeat)view.court.open();
    if([...arrows,'w','a','s','d'].includes(k)){
      e.preventDefault();view.yard.goal=null;held.add(k);notice('');
    }
    return;
  }
  if(view.home){
    if(k==='enter'&&e.target.closest('button,a'))return;
    if([...arrows,'w','a','s','d'].includes(k)){
      if(view.home.active||view.home.pending)play.finish();
      e.preventDefault();view.home.route=[];held.add(k);notice('');
    }else if(!e.repeat){
      if(k==='escape'){
        if(view.home.active||view.home.pending)play.finish();
        else visit(false);
      }
      if(k==='enter'){e.preventDefault();play.enter();}
      if(k==='m')map();
      if(k==='z'&&!view.home.active)$('zoom').click();
    }
    return;
  }
  if(k==='escape'){if(view.selected)social.dismiss();else if(!duo.stop()){if(view.seated)stand();else halt();}return;}
  if(k==='enter'&&e.target.closest('button,a'))return;
  if([...arrows,'w','a','s','d','q','e'].includes(k)){
    e.preventDefault();
    if(!['q','e'].includes(k)){
      duo.stop(true);social.dismiss();
      if(view.dest||view.watch!=null){view.dest=null;view.watch=null;hud();}
      if(view.seated)stand();
    }
    autoTurn=false;
    held.add(k);notice('');
  }else if(!e.repeat){
    if(k==='n')$('watch').click();
    if(k==='v')nearby(view.p)===1?yard(true):visit(true);
    if(k==='f')social.cycle();
    if(k==='m')map();
    if(k==='l')lantern();
    if(k==='p')$('friends').click();
    if(k==='h')greet();
    if(k==='enter'){e.preventDefault();act();}
  }
});
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{halt();gesture.finish(true);});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)halt();
  sound.update(save);
});
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  if(view.watch!=null){halt();return;}
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,moved:false};
};
canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(x,y)<6)return;
  drag.moved=true;autoTurn=false;
  if(space(view))return;
  view.yaw=drag.yaw-x*.007;
  view.pitch=clamp(drag.pitch-y*.004,-.055,.76);
  view.changed=true;
};
canvas.onpointercancel=()=>{drag=null;};
canvas.onpointerup=e=>{
  if(drag&&e.isPrimary&&!drag.moved){
    if(space(view)){
      drag=null;social.dismiss();
      if(view.yard){
        view.yard.goal=scene.floor(e.clientX,e.clientY);
        notice('');canvas.focus();return;
      }
    }
    if(view.home){
      drag=null;
      if(view.home.active)return;
      const target=scene.floor(e.clientX,e.clientY);
      goInside(target?.goal??target,target?.goal?target:null);
      return;
    }
    const peer=scene.pick(e.clientX,e.clientY);
    if(peer?.social){social.select(peer);return;}
    social.dismiss();
    const prop=scene.prop(e.clientX,e.clientY);
    const game=prop===0?HIDE:prop===1?SOAP:BOAT;
    if(prop>=0&&siteFor(game)===nearby(view.p)&&!view.seated&&!view.dest&&!duo.busy){
      drag=null;view.outings.begin(game);return;
    }
    if(view.seated&&!view.pair){drag=null;return;}
    const end=scene.floor(e.clientX,e.clientY);
    if(end){duo.stop(true);walkTo(end);}
    else notice('나무 데크를 누르거나 지도에서 장소를 골라요.');
  }
  drag=null;
};
canvas.onwheel=e=>{
  if(view.yard)return;
  if(view.home){if(!view.home.active)zoomHome(e.deltaY<0);return;}
  view.zoom=clamp(view.zoom+e.deltaY*.004,3.1,6.45);view.changed=true;
};
function down(...names){return Number(names.some(k=>held.has(k)));}
function updateHome(dt){
  const home=view.home,{p,route}=home;
  if(home.active){play.tick(dt);return;}
  const x=down('d','arrowright')-down('a','arrowleft');
  const z=down('s','arrowdown')-down('w','arrowup');
  const speed=dt*3.25/Math.max(1,Math.hypot(x,z));
  if(route.length){
    const goal=route[0],dx=goal.x-p.x,dz=goal.z-p.z;
    const distance=Math.hypot(dx,dz);
    if(distance<=speed)home.p=route.shift();
    else home.p={x:p.x+dx*speed/distance,z:p.z+dz*speed/distance};
  }else if(x||z)home.p=stepInside(p,x*speed,z*speed);
  const dx=home.p.x-p.x,dz=home.p.z-p.z;
  view.walking=Math.hypot(dx,dz)>.0001;
  if(view.walking){
    home.face+=delta(home.face,Math.atan2(dx,dz))*Math.min(1,dt*18);
    const name=roomAt(home.p);
    if($('place').textContent!==name){$('place').textContent=name;play.refresh();}
  }
  play.tick(dt);
}
function updateYard(dt){
  const h=view.yard,{p,goal}=h;
  const x=goal?goal.x-p.x:down('d','arrowright')-down('a','arrowleft');
  const z=goal?goal.z-p.z:down('s','arrowdown')-down('w','arrowup');
  const length=Math.hypot(x,z),step=dt*5.5;
  const speed=length?Math.min(1,step/length):0;
  const nx=clamp(p.x+x*speed,-fieldWidth,fieldWidth);
  const nz=clamp(p.z+z*speed,-fieldDepth,fieldDepth);
  view.walking=Math.hypot(nx-p.x,nz-p.z)>.0001;
  if(view.walking)h.face+=delta(h.face,Math.atan2(nx-p.x,nz-p.z))*Math.min(1,dt*18);
  h.p={x:nx,z:nz};
  if(goal&&length<=step)h.goal=null;
}
function update(dt){
  if(view.intro||view.game||view.mode==='court')return;
  if(view.pair){
    if(nearby(view.p)!==lastPlace)hud();
    if(view.mode==='atlas'&&view.walking)companionsOnMap();
    return;
  }
  if(panel.open||document.hidden)return;
  if(view.home){updateHome(dt);return;}
  if(view.yard){updateYard(dt);return;}
  const rotate=down('q')-down('e');
  if(rotate){view.yaw+=rotate*dt*1.96;view.changed=true;}
  const p=view.p;
  let next=p;
  if(view.dest){
    const {result,arrived,blocked}=nextStep(p,view.dest,dt*6.2);
    next=result;
    if(autoTurn&&!view.reduced){
      const a=angle(next);
      const gap=delta(a,angle(view.dest));
      let heading=a-Math.sign(gap)*1.1;
      if(destinationIndex>=0)heading+=delta(heading,arrivalYaw[destinationIndex])*clamp(1-Math.abs(gap)*3,0,1);
      view.yaw+=delta(view.yaw,heading)*Math.min(1,dt*3.5);
      view.changed=true;
    }
    if(arrived||blocked){
      view.dest=null;
      if(autoTurn && !view.reduced && destinationIndex>=0){
        // Look along the facade at the school and shops, over the lake elsewhere.
        view.yaw=arrivalYaw[destinationIndex];
        view.face=view.yaw+Math.PI;
        view.pitch=[.105,.024,.22,.025][destinationIndex];
      }
      view.changed=true;
      hud();
    }
  }else if(!view.seated){
    const x=down('d','arrowright')-down('a','arrowleft');
    const z=down('s','arrowdown')-down('w','arrowup');
    const speed=dt*4.3/Math.max(1,Math.hypot(x,z));
    const c=Math.cos(view.yaw),s=Math.sin(view.yaw);
    if(x||z)next=move(p,(x*c+z*s)*speed,(-x*s+z*c)*speed);
  }
  view.walking=Math.hypot(next.x-p.x,next.z-p.z)>.0001;
  if(view.walking&&(!autoTurn||view.dest))view.face+=delta(view.face,Math.atan2(next.x-p.x,next.z-p.z))*Math.min(1,dt*16);
  view.p=next;
  if(nearby(next)!==lastPlace||nearHillstate(p)!==nearHillstate(next))hud();
}
let stamp,nextMap=0;
function frame(now){
  const dt=clamp((now-(stamp??now))/1000,0,.08);
  stamp=now;
  social.tick(dt);update(dt);view.outings.tick();
  view.party.publish(now);
  chat.sync();
  if(view.mode==='atlas'&&now>=nextMap){
    nextMap=now+150;
    if([...view.party.peers.values()].some(p=>p.activity?.kind===BOAT))companionsOnMap();
  }
  if(view.mode==='court')view.court.tick(now,dt);
  else{scene.draw(dt,view,save);view.changed=false;}
  requestAnimationFrame(frame);
}
function error(e){
  scene=null;
  view.party.stop();
  welcome.close();
  console.error(e);
  main.hidden=true;
  $('loading').hidden=false;
  $('loading').querySelector('p').textContent='풍경을 열지 못했어요. WebGL 2를 지원하는 브라우저에서 다시 시도해 주세요.';
  $('loading').querySelector('div').hidden=false;
}
canvas.addEventListener('webglcontextlost',error);
makeScene(canvas).then(s=>{
  scene=s;hud();soundUI();
  $('loading').hidden=true;
  showEntry('entry',0);
  frame(performance.now());
  if(save.sound){
    const resume=()=>{
      sound.update(save);
      window.removeEventListener('pointerdown',resume);
      window.removeEventListener('keydown',resume);
    };
    window.addEventListener('pointerdown',resume);
    window.addEventListener('keydown',resume);
  }
}).catch(error);
