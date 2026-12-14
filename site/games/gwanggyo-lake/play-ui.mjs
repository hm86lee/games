import {HIDE,SOAP,BOAT,BOX,games,foods,initial,change,unpack,lunchKey,swappable,lapAt,underArch} from './outings.mjs';
import {soapFilm} from './bubbles.mjs';

const $=id=>document.getElementById(id);
const props=['꽃화분','벤치 밑','소풍 바구니'];
const icon=['','🍓','🍊','🍪'];
const labels=['왼쪽 분수길','가운데','오른쪽 사진길'];
function packed(){
  try{return unpack(localStorage.getItem(lunchKey));}catch{return null;}
}
function button(parent,id,text,fn,selected=false){
  const el=document.createElement('button');
  el.id=id;el.textContent=text;el.onclick=fn;
  if(selected)el.className='gold';
  parent.append(el);
  return el;
}
export function playUI(view,halt,duo,sound,takePhoto){
  const dialog=$('outing'),field=$('field'),hint=$('gameHint'),buttons=$('commands');
  const net=view.party;
  let pair,film,choice,food,draft,editing,previous=2,boatReady=false,stamp='',saved=false,temporary,closed;
  const lead=()=>!pair||view.game.lead===view.side;
  const control=(...args)=>button(buttons,...args);
  function say(text){
    if(hint.textContent!==text)hint.textContent=text;
  }
  function leave(){
    if(!dialog.open)return;
    view.game=view.targets=null;view.mode='';
    view.changed=true;pair=film=null;
    field.replaceChildren();buttons.replaceChildren();dialog.close();
    document.body.classList.remove('atPlay');
    halt();$('world').focus();
  }
  function quit(){
    if(pair)duo.stop(true);
    else leave();
  }
  dialog.oncancel=e=>{e.preventDefault();quit();};
  $('leaveGame').onclick=quit;
  $('snap').onclick=takePhoto;
  function begin(kind,shared=null){
    if(dialog.open||(!shared&&duo.busy))return;
    halt();
    pair=shared;
    view.mode='outing';
    choice=-1;food=1;saved=boatReady=false;stamp='';
    view.game=pair?.game??initial(kind,net.now());
    if(!pair&&kind===HIDE)view.game.spot=previous;
    if(kind===BOX){
      const lunch=temporary||packed();
      editing=!!view.home||!pair&&!lunch;
      closed=!editing&&!pair;
      if(!pair&&lunch&&!editing)view.game.cells=lunch;
      draft=(!pair&&lunch?lunch.slice():Array(9).fill(0));
    }
    $('gameTitle').textContent=games[kind-HIDE];
    $('leaveGame').textContent=view.home?'식탁으로':kind===BOAT?'선착장으로':'산책 계속';
    $('snap').hidden=kind===BOX;
    field.className='game'+kind;
    document.body.classList.add('atPlay');
    dialog.showModal();view.changed=true;
    if(kind===SOAP)film=soapFilm(field,view,send,second);
    render();
    const first=field.querySelector('button:not(:disabled)')||buttons.querySelector('button')||$('leaveGame');
    first.focus({preventScroll:true});
  }
  function sync({game,rev}){
    const old=view.game;
    if(!old||old.kind!==game.kind)return;
    if(pair)pair.rev=rev;
    if(game.lead!==old.lead){
      choice=-1;food=1;draft=Array(9).fill(0);
      film?.cancel();boatReady=false;
    }
    view.game=game;view.changed=true;
    sound.tone(game.won?988:game.trick!==old.trick?330:660,.22);
    if(game.won)sound.tone(1319,.4,.12);
    if(game.kind===SOAP&&old.lead===game.lead&&game.votes===old.votes){soapHint();return;}
    render();
  }
  function send(value){
    const s=view.game;
    if(!s)return;
    if(pair){
      net.send('play',value,pair.key,pair.rev??0);
      return;
    }
    const side=s.kind===HIDE?1:0;
    const next=change(s,side,value,net.now());
    if(next)sync({game:next});
  }
  // Solo players own both controls, including the passenger and popper.
  function second(value){
    if(pair)return send(value);
    const next=change(view.game,1,value,net.now());
    if(next)sync({game:next});
  }
  function swap(){
    if(!pair||!swappable(view.game,net.now()))return;
    const voted=view.game.votes&(1<<view.side);
    const b=control('swapRole',voted?'친구 기다리는 중':'역할 바꾸기',()=>send(99));
    b.disabled=!!voted;
  }
  function hide(s){
    const hiding=!!pair&&lead(),waiting=s.spot<0&&!hiding;
    if(waiting){
      const cover=document.createElement('div');
      cover.id='counting';cover.innerHTML='<span aria-hidden="true">🙈</span>친구가 숨기고 있어요';
      field.append(cover);say('꼭꼭 숨어라, 머리카락 보일라!');return;
    }
    if(s.won){
      say('찾았다! '+props[s.spot]+'에 솜토끼가 있었어요.');
      if(!pair)control('again','한 번 더',()=>{
        previous=(s.spot+1+Math.floor(Math.random()*2))%3;
        sync({game:{...initial(HIDE,net.now()),spot:previous}});
      },true);
      return;
    }
    view.targets=props.map((name,i)=>{
      const opened=!!(s.opened&(1<<i));
      const el=button(field,'spot'+i,'',()=>{
        if(s.spot<0){choice=i;render();}
        else send(i);
      });
      el.ariaLabel=name;el.className='spot';
      el.disabled=opened||hiding&&s.spot>=0&&(i===s.spot||s.trick>=0);
      if(choice===i&&s.spot<0)el.classList.add('marked');
      if(s.trick===i)el.textContent='달칵!';
      else if(opened)el.textContent=['참새!','통통!','비었네!'][i];
      return el;
    });
    if(s.spot<0){
      say(choice<0?'숨길 곳을 눌러요. 친구에게는 안 보여요.':props[choice]+'에 숨길까요?');
      control('confirmSpot','숨겼어!',()=>send(choice),true).disabled=choice<0;
    }else if(hiding){
      say(s.trick<0?'빈 곳을 한 번 눌러 달칵! 장난쳐요.':'쉿! 친구가 찾고 있어요.');
    }else{
      say(s.peek?'솜토끼가 고개를 내밀었어요!':'귀나 꼬리가 보이는 곳을 눌러요.');
      if(!s.peek)control('peek','살짝 보여 줘',()=>send(3));
    }
  }
  function soapHint(){
    const s=view.game;
    if(s.size&&(s.popped&31)===31)say('다 터졌어요! 한 번 더 불어 볼까요?');
    else if(s.size===2&&!s.popped)say(pair&&lead()?'왕방울 성공! 친구가 터뜨려요.':'왕방울을 톡! 작은 방울 다섯 개가 돼요.');
    else if(s.size)say(pair&&lead()?'친구가 방울을 터뜨려요.':'방울을 손가락으로 쓸거나 방향키와 Enter로 톡!');
    else say(lead()?'꾹 누르고 떼면 왕방울! 짧게 누르면 작은 방울!':'친구가 불어 준 방울을 터뜨려요.');
  }
  function bubbles(){
    soapHint();
    if(!lead())return;
    const b=control('blow','꾹 눌러 불기',e=>{if(!e.detail)send(1);},true);
    b.onpointerdown=e=>{if(e.isPrimary){b.setPointerCapture(e.pointerId);film.start();}};
    b.onpointerup=e=>{if(e.isPrimary)film.release();};
    b.onpointercancel=film.cancel;
  }
  function boat(s){
    stamp='';
    if(lead())for(let i=-1;i<=1;i++){
      const b=control('steer'+(i+1),['← 분수길','가운데','사진길 →'][i+1],()=>send(i),s.lane===i);
      b.setAttribute('aria-pressed',String(s.lane===i));
    }
    if(!pair||!lead())control('spray',['분수 켜기','높게 쏘기','분수 끄기'][s.jet],()=>second((s.jet+1)%3),!!s.jet);
    boatReady=swappable(s,net.now());
  }
  function saveLunch(){
    if(!draft.some(Boolean))return;
    saved=false;
    try{
      const raw=localStorage.getItem(lunchKey);
      if(raw===null||unpack(raw)){
        localStorage.setItem(lunchKey,JSON.stringify({version:1,cells:draft}));
        saved=true;
      }
    }catch{}
    temporary=saved?null:draft.slice();
    view.game.cells=draft.slice();view.game.eaten=0;editing=false;closed=true;
    render();
    say(saved?'도시락을 챙겼어요! 전망 데크에서 열어 봐요.':'저장할 수 없어 이 탭에서만 간직해요.');
  }
  function ingredients(choose,selected){
    foods.forEach((f,i)=>{
      const b=control('food'+i,icon[i+1]+' '+f,()=>choose(i+1),i+1===selected);
      b.setAttribute('aria-pressed',String(i+1===selected));
    });
  }
  function lunch(s){
    const full=s.cells.some(Boolean);
    if(closed){
      say(view.home?'도시락을 챙겼어요! 전망 데크에서 열어 봐요.':'돗자리를 폈어요! 어떤 간식을 담았을까요?');
      button(field,'openLunch','도시락 열기',()=>{closed=false;render();$('refill').focus();});
      control('editLunch','다시 꾸미기',()=>{closed=false;editing=true;draft=s.cells.slice();render();});
      return;
    }
    if(pair&&!s.order){
      say(lead()?'친구가 주문할 간식을 고르고 있어요.':'도시락에 꼭 넣고 싶은 간식을 골라요.');
      if(!lead())ingredients(send,0);
      return;
    }
    if(pair&&!full&&!lead()){say(foods[s.order-1]+' 주문 완료! 친구가 도시락을 만들어요.');return;}
    const making=pair?!full:editing;
    const tray=document.createElement('div');tray.id='lunchbox';field.append(tray);
    (making?draft:s.cells).forEach((v,i)=>{
      const show=making||!(s.eaten&(1<<i))?v:0;
      const b=button(tray,'cell'+i,icon[show],()=>{
        if(making){draft[i]=draft[i]===food?0:food;render();}
        else if(pair)send(i);
        else{s.eaten|=1<<i;render();}
        sound.tone(490+i*27,.17);
      });
      b.ariaLabel=(i+1)+'번 '+(foods[show-1]||'빈칸');
      b.disabled=!making&&!show;
    });
    if(making){
      say(pair?foods[s.order-1]+' 주문! 재료를 고르고 칸을 눌러요.':'재료를 골라 담아요. 같은 재료를 또 누르면 빼요.');
      ingredients(i=>{food=i;render();},food);
      control('lid',pair?'건네기':'뚜껑 닫기',()=>pair?send(draft):saveLunch(),true).disabled=pair?!draft.includes(s.order):!draft.some(Boolean);
    }else{
      say(s.cells.every((v,i)=>!v||s.eaten&(1<<i))?'잘 먹었습니다!':'한 조각씩 눌러 먹어 봐요.');
      control('refill','다시 차리기',()=>{if(pair)send(9);else{s.eaten=0;render();}});
      if(!pair)control('editLunch','다시 꾸미기',()=>{draft=s.cells.slice();editing=true;render();});
    }
  }
  function render(){
    const focus=document.activeElement?.id;
    buttons.replaceChildren();view.targets=null;
    if(!film)field.replaceChildren();
    const s=view.game;
    if(s.kind===HIDE)hide(s);
    if(s.kind===SOAP)bubbles();
    if(s.kind===BOAT)boat(s);
    if(s.kind===BOX)lunch(s);
    swap();
    if(focus&&$(focus)&&dialog.contains($(focus)))$(focus).focus({preventScroll:true});
  }
  function tick(){
    const s=view.game;
    if(!s)return;
    if(film)film.draw(s);
    if(s.kind!==BOAT)return;
    const now=net.now(),lap=lapAt(s,now),wet=underArch(s,now);
    if(pair&&!boatReady&&lap>=1)render();
    const text=wet?'무지개 아래를 통과했어요!':(Math.floor(lap)+1)+'바퀴째 · '+labels[s.lane+1]+' · '+
      (s.jet?'분수 '+(s.jet===2?'높게':'켜짐'):'왼쪽 길에서 분수를 켜요!');
    if(text!==stamp){if(wet)sound.tone(1047,.4);say(text);stamp=text;}
  }
  dialog.onkeydown=e=>{
    const k=e.key;
    if(k==='Escape'||k==='Tab')return;
    if(view.game?.kind===HIDE&&k.startsWith('Arrow')){
      const list=(view.targets||[]).filter(b=>!b.disabled);
      const i=list.indexOf(document.activeElement);
      list[(i+list.length+(k==='ArrowLeft'||k==='ArrowUp'?-1:1))%list.length]?.focus();e.preventDefault();
    }else if(film){
      if(k===' '&&(!e.target.closest('button')||e.target.id==='blow')){
        e.preventDefault();if(!e.repeat)film.start();
      }else if(k.startsWith('Arrow')||k==='Enter'&&!e.target.closest('button')){
        e.preventDefault();film.key(k);
      }
    }else if(view.game?.kind===BOAT&&!e.repeat){
      if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();$(k==='ArrowLeft'?'steer0':'steer2')?.click();}
      if(k===' '){e.preventDefault();$('spray')?.click();}
    }
  };
  dialog.onkeyup=e=>{if(film&&e.key===' '){film.release();}};
  field.onclick=e=>{
    if(e.target===field&&view.game?.kind===BOAT&&lead())send(e.clientX<innerWidth/2?-1:1);
  };
  window.addEventListener('blur',()=>film?.cancel());
  for(const [i,key] of ['findBun','bubbles','sail','picnic'].entries())$(key).onclick=()=>begin(i+HIDE);
  $('packLunch').onclick=()=>begin(BOX);
  return {begin,leave,sync,tick};
}
