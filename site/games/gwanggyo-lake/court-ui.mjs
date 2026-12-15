import {label} from './together.mjs';
import {clamp} from './walk.mjs';
import {HOCKEY,GOMOKU,SOCCER,BASKET,sportNames,match,player,compete,advance,movePad,padTarget,
  size,rink,hockeyLimit,targets,shoot,flight,level} from './court-rules.mjs';
import {surface,tile,drawRink,drawBoard,drawGoal,drawHoops} from './court-art.mjs';

const $=id=>document.getElementById(id);
const rules={
  [HOCKEY]:'내 쪽에서 손잡이를 움직여 퍽을 쳐요. 상대 골대에 넣으면 1점, 먼저 '+hockeyLimit+'점을 얻으면 이겨요.',
  [GOMOKU]:'흑돌부터 번갈아 놓아요. 가로, 세로, 대각선으로 다섯 돌 이상 이으면 이겨요.',
  [SOCCER]:'키커와 골키퍼가 여섯 곳 중 하나를 몰래 골라요. 다른 곳이면 골! 번갈아 다섯 번씩 차요.'
};
const brief={[HOCKEY]:'5점 선승',[GOMOKU]:'다섯 돌 잇기',[SOCCER]:'5번씩 차기',[BASKET]:'중앙에 슛!'};
function say(el,text){
  if(el.textContent!==text)el.textContent=text;
}
export function courtUI(view,halt,duo,social,sound,notice){
  const dialog=$('court'),canvas=$('courtCanvas'),menu=$('courtMenu'),friends=$('courtFriends');
  const action=$('courtAction'),hint=$('courtHint'),score=$('courtScore'),targetsBox=$('goalTargets');
  const net=view.party;
  let kind,pair,state,c,roster,localSide,started,shot,cursor,reveal,handOff,shownAt;
  let predicted,pads,lastSend,lastHits,nextInvite=0;
  const fingers=new Map(),keys=new Set();
  const mine=()=>pair?view.side:localSide;
  const name=i=>pair?(i===view.side?'나':label(view.partner)):(i+1)+'P';
  const sideName=i=>kind===GOMOKU?name(i)+(i===state.first?' 흑':' 백'):name(i);
  const clock=()=>pair?net.now():performance.now();
  function tone(win){
    sound.tone(win?660:240,.2);
    if(win)sound.tone(990,.33,.12);
  }
  function clearInputs(){keys.clear();fingers.clear();}
  window.addEventListener('blur',clearInputs);
  function leave(){
    if(!dialog.open)return;
    clearInputs();
    view.mode='';state=pair=kind=predicted=null;
    dialog.close();document.body.classList.remove('atPlay');
    halt();view.changed=true;$('world').focus({preventScroll:true});
  }
  function exit(){
    if(pair)duo.stop(true);
    else leave();
  }
  $('courtExit').onclick=exit;
  dialog.oncancel=e=>{e.preventDefault();exit();};

  function page(id,title){
    halt();social.dismiss();notice('');
    view.mode='court';
    for(const key of ['courtMenu','courtPlayers','courtMatch'])$(key).hidden=id!==key;
    $('courtBack').hidden=id==='courtMenu'||!!pair;
    $('courtTitle').textContent=title;
    dialog.dataset.game=id==='courtMatch'?String(kind):'';
    document.body.classList.add('atPlay');
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function open(){
    if(!view.yard||duo.busy)return;
    clearInputs();
    state=kind=pair=null;
    page('courtMenu','운동장 미니게임');
    menu.firstChild.focus();
  }
  $('yardGames').onclick=open;
  $('courtBack').onclick=open;
  for(const game of [HOCKEY,GOMOKU,BASKET,SOCCER]){
    const b=document.createElement('button'),art=document.createElement('canvas');
    b.id='sport'+game;
    b.innerHTML='<strong>'+sportNames[game]+'</strong><span>'+(game===BASKET?'혼자':'둘이')+' · '+brief[game]+'</span>';
    art.setAttribute('aria-hidden','true');tile(art,game);b.prepend(art);
    b.onclick=()=>{
      if(game===BASKET)return begin(game);
      kind=game;roster=null;
      page('courtPlayers',sportNames[game]);
      $('courtRules').textContent=rules[game];
      refreshPlayers();
      (friends.querySelector('button:enabled')||$('sameScreen')).focus();
    };
    menu.append(b);
  }
  $('sameScreen').onclick=()=>begin(kind);
  function refreshPlayers(){
    const list=[...net.peers.values()].filter(p=>p.social&&p.sports&&!p.hidden);
    const wait=Math.max(0,Math.ceil((nextInvite-performance.now())/1000));
    const key=wait+list.map(p=>[p.sid,label(p),!!p.walking,!!p.activity].join('/')).join(',');
    if(key===roster)return;
    roster=key;friends.replaceChildren();
    if(!list.length){
      friends.textContent='친구와 같은 번호의 호수에서 운동장에 들어와요.';
      return;
    }
    for(const p of list){
      const b=document.createElement('button');
      b.textContent=label(p)+(p.walking?' · 이동 중':p.activity?' · 놀이 중':wait?' · '+wait+'초 뒤 초대':' 초대하기');
      b.disabled=!!(p.walking||p.activity||wait);
      b.onclick=()=>{
        const game=kind;
        leave();
        if(net.send('ask',game,p.sid))nextInvite=performance.now()+4100;
        else notice('친구와 다시 연결한 뒤 초대해 주세요.');
      };
      friends.append(b);
    }
  }
  function begin(game,shared=null){
    kind=game;pair=shared;
    state=pair?.game??(kind===BASKET?{score:0,stage:1}:match(kind,clock()));
    page('courtMatch',sportNames[kind]);
    const height=kind===HOCKEY?rink.height:kind===SOCCER?270:300;
    c=surface(canvas,300,height);
    canvas.ariaLabel=rules[kind]||'민트색 중앙에 바늘이 오면 슛을 눌러요.';
    canvas.setAttribute('aria-describedby','courtHint');
    started=performance.now();shot=null;
    restart();
  }
  function restart(){
    clearInputs();
    reveal=handOff=false;cursor=Math.floor(size*size/2);localSide=state.first;
    if(kind===HOCKEY)resetRink();
    render();
    if(kind===SOCCER)targetsBox.firstChild.focus();
    else if(kind===BASKET)action.focus();
    else canvas.focus();
  }
  function send(input){
    if(pair)net.send('play',input,pair.key,pair.rev||0);
    else{
      const next=compete(state,localSide,input,clock());
      if(next)sync({game:next});
    }
  }
  function sync({game,rev}){
    if(!state||kind!==game.kind)return;
    const old=state;
    state=game;
    if(pair)pair.rev=rev;
    if(old.winner!==null&&state.winner===null){restart();return;}
    const changed=state.turn!==old.turn;
    if(kind===HOCKEY){
      predicted=structuredClone(game);
      if(changed)resetRink();
      else if(old.votes===state.votes)return;
    }
    if(kind===GOMOKU&&changed){
      localSide=player(state);
      cursor=state.last;
      sound.tone(410,.11);
    }
    if(kind===SOCCER){
      if(changed){
        reveal=true;handOff=false;shownAt=performance.now();
        localSide=player(state);
      }else if(!pair)handOff=true;
    }
    if(changed&&kind!==GOMOKU)tone(kind!==SOCCER||state.history.at(-1).kick!==state.history.at(-1).save);
    render();
    if((kind===SOCCER&&!action.hidden)||state.winner!==null)action.focus({preventScroll:true});
    else if(kind===GOMOKU&&changed)canvas.focus({preventScroll:true});
  }
  function control(text,fn,disabled=false){
    action.hidden=false;action.disabled=disabled;action.removeAttribute('aria-disabled');
    action.textContent=text;action.onclick=fn;
  }
  function result(){
    const {winner,votes}=state;
    say(hint,winner===-1?'무승부!':pair&&winner===view.side?'내가 이겼어요!':sideName(winner)+' 승리!');
    const voted=!!(votes&(1<<mine()));
    control(voted?'친구의 답을 기다려요':votes?'다시 하기 수락':'한 번 더',()=>{
      if(pair)send('again');
      else{state=match(kind,clock(),1-state.first);restart();}
    },voted);
  }
  function scoreboard(){
    score.replaceChildren();
    if(kind===BASKET){
      const stage=document.createElement('span'),points=document.createElement('b');
      stage.textContent=state.stage===1?'1단계 · 고정 골대':'2단계 · 움직이는 골대';
      points.textContent=state.score+'점';
      score.append(stage,points);return;
    }
    for(const i of [0,1]){
      const side=document.createElement('div'),who=document.createElement('span'),num=document.createElement('b');
      who.textContent=sideName(i);
      if(kind===GOMOKU){
        num.className=i===state.first?'blackStone':'whiteStone';
        if(i===player(state)&&state.winner===null)side.className='current';
      }else{
        num.textContent=state.score[i];
        if(kind===SOCCER){
          const dots=document.createElement('small');
          const kicks=state.history.filter(v=>v.kicker===i);
          dots.textContent=kicks.map(v=>v.kick===v.save?'×':'●').join('')+'○'.repeat(5-kicks.length);
          side.append(dots);
        }
      }
      side.prepend(who,num);score.append(side);
    }
  }
  function render(){
    scoreboard();
    targetsBox.hidden=action.hidden=true;
    if(kind===BASKET){
      control('슛',e=>{if(!e.detail)throwBall();});
      say(hint,'바늘이 민트색 중앙에 오면 슛! 3점부터 2단계');
    }else if(kind===GOMOKU)board();
    else if(kind===SOCCER)goal();
    else{
      const info=pair?'아래쪽 손잡이 · 드래그 또는 방향키':'1P 아래(방향키) · 2P 위(WASD) · 터치로 끌기';
      say(hint,(state.turn?name(state.scorer)+' 득점! ':pair?'5점 선승 · ':'')+info);
    }
    if(kind!==BASKET&&state.winner!==null)result();
  }

  function board(){
    drawBoard(c,state,cursor);
    const turn=player(state),ready=!pair||turn===view.side;
    canvas.ariaLabel='오목판 '+(cursor%size+1)+'열 '+(Math.floor(cursor/size)+1)+'행';
    if(state.winner===null)say(hint,ready?sideName(turn)+' 차례 · 교차점을 고른 뒤 돌 놓기':sideName(turn)+' 차례예요.');
    if(state.winner===null)control('돌 놓기',()=>{
      if(state.board[cursor]==='0')send(cursor);
    },!ready||state.board[cursor]!=='0');
  }

  for(const [i,text] of targets.entries()){
    const b=document.createElement('button');
    b.textContent=text;b.ariaKeyShortcuts=String(i+1);
    b.onclick=()=>{
      if(!targetsBox.hidden&&!b.disabled){
        canvas.focus({preventScroll:true});
        send(i);
      }
    };
    targetsBox.append(b);
  }
  function goal(){
    const kicker=player(state),keeper=1-kicker;
    if(reveal){
      const last=state.history.at(-1);
      drawGoal(c,last,view.reduced?1:0);
      say(hint,name(last.kicker)+' '+targets[last.kick]+' · 골키퍼 '+targets[last.save]);
      if(state.winner===null)control('다음 슛',()=>{
        reveal=false;render();targetsBox.firstChild.focus();
      });
      return;
    }
    drawGoal(c,null,0);
    if(handOff){
      say(hint,'선택 완료! '+name(keeper)+' 골키퍼에게 넘겨주세요.');
      control('골키퍼 준비',()=>{
        handOff=false;localSide=keeper;render();targetsBox.firstChild.focus();
      });
      return;
    }
    const waiting=state.picks[mine()]>=0;
    const who=mine()===kicker?'키커':'골키퍼';
    const title=(Math.floor(state.turn/2)+1)+' / 5 · '+(pair?'내 역할은 ':name(mine())+' ')+who;
    say(hint,title+(waiting?' · 친구를 기다려요':who==='키커'?' · 찰 곳을 골라요':' · 막을 곳을 골라요'));
    targetsBox.hidden=waiting;
  }

  // Judge the press itself. Holding a finger on the button must not delay a shot.
  action.onpointerdown=e=>{
    if(kind===BASKET&&e.isPrimary&&e.button===0)throwBall();
  };
  function throwBall(){
    if(shot)return;
    shot=shoot(performance.now()-started,state.stage);
    action.setAttribute('aria-disabled','true');
    sound.tone(340,.13);
  }
  function basketball(now){
    const ms=now-started;
    if(shot){
      const elapsed=ms-shot.ms;
      if(elapsed>=flight&&!shot.counted){
        shot.counted=true;
        if(shot.made)state.score++;
        tone(shot.made);scoreboard();
        say(hint,shot.made?(state.score===3?'골! +1점 · 2단계 시작!':'골! +1점'):'아쉬워요! 민트색 중앙을 노려요.');
      }
      if(elapsed>=850){
        shot=null;
        if(level(state.score)!==state.stage){
          state.stage=level(state.score);started=now;scoreboard();
        }
        action.removeAttribute('aria-disabled');
      }
    }
    drawHoops(c,now-started,state.stage,shot);
  }

  function resetRink(){
    predicted=pair?structuredClone(state):state;
    lastHits=state.hits;
    pads=state.pads.map(p=>[p.x,p.y]);lastSend=-Infinity;
  }
  function aim(side,x,y){
    if(pair&&view.side===1){x=rink.width-x;y=rink.height-y;}
    pads[side]=padTarget(side,x,y);
  }
  function drag(e){
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*300/r.width,y=(e.clientY-r.top)*(kind===HOCKEY?rink.height:300)/r.height;
    if(kind===GOMOKU&&state.winner===null){
      cursor=clamp(Math.floor(x/20),0,size-1)+size*clamp(Math.floor(y/20),0,size-1);
      board();
    }else if(kind===HOCKEY){
      if(!fingers.has(e.pointerId))fingers.set(e.pointerId,pair?view.side:y<rink.height/2?1:0);
      aim(fingers.get(e.pointerId),x,y);
    }
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||kind!==HOCKEY&&kind!==GOMOKU)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);drag(e);
  };
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))drag(e);};
  canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
  function hockey(dt){
    const now=clock();
    if(state.winner===null){
      for(const i of pair?[view.side]:[0,1]){
        const down=(arrow,letter)=>Number((pair||i===0)&&keys.has('arrow'+arrow)||(pair||i===1)&&keys.has(letter));
        const dx=down('right','d')-down('left','a'),dy=down('down','s')-down('up','w');
        if(dx||dy){
          const speed=dt*365/Math.hypot(dx,dy)*(pair&&i===1?-1:1);
          pads[i]=padTarget(i,pads[i][0]+dx*speed,pads[i][1]+dy*speed);
        }
        movePad(predicted,i,pads[i]);
      }
      // The room advances the puck even while both paddles are still.
      if(pair&&now-lastSend>=105){
        lastSend=now;send(pads[view.side].map(Math.round));
      }
      const before=predicted.turn;
      advance(predicted,now);
      if(predicted.hits>lastHits){lastHits=predicted.hits;sound.tone(300,.08);}
      if(!pair&&predicted.turn!==before){resetRink();tone(true);render();}
    }
    drawRink(c,predicted,pair?view.side:0,now);
  }
  dialog.onkeydown=e=>{
    if(!state||e.metaKey||e.ctrlKey||e.altKey)return;
    const k=e.key.toLowerCase();
    if(kind===HOCKEY&&/^(arrow(up|down|left|right)|[wasd])$/.test(k)){
      keys.add(k);e.preventDefault();
    }else if(kind===GOMOKU&&k.startsWith('arrow')&&state.winner===null){
      const x=cursor%size,y=Math.floor(cursor/size);
      cursor=clamp(x+(k==='arrowright')-(k==='arrowleft'),0,size-1)+size*clamp(y+(k==='arrowdown')-(k==='arrowup'),0,size-1);
      board();canvas.focus();e.preventDefault();
    }else if(kind===SOCCER&&!targetsBox.hidden&&/^[1-6]$/.test(k)){
      if(!e.repeat)targetsBox.children[Number(k)-1].click();
      e.preventDefault();
    }else if((k==='enter'||k===' ')&&(e.target===canvas||e.target===action)){
      e.preventDefault();if(!action.hidden&&!e.repeat)action.click();
    }
  };
  dialog.onkeyup=e=>keys.delete(e.key.toLowerCase());
  function tick(now,dt){
    if(!state){if(kind)refreshPlayers();return;}
    if(kind===BASKET)basketball(now);
    if(kind===HOCKEY)hockey(dt);
    if(kind===SOCCER&&reveal&&!view.reduced)drawGoal(c,state.history.at(-1),clamp((now-shownAt)/520,0,1));
  }
  return {open,begin,leave,sync,tick,get playing(){return state?kind:null;}};
}
