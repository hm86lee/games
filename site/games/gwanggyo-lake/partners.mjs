import {actions,sample,SIT,PHOTO,WALK} from './duet.mjs';
import {places,nearby,delta} from './walk.mjs';
import {label} from './together.mjs';
import {HIDE,siteFor} from './outings.mjs';
import {duel,sportNames} from './court-rules.mjs';

const $=id=>document.getElementById(id);
export function partners(view,halt,notice,sound,close,capture){
  const net=view.party,box=$('invitation');
  const pairs=new Map();
  const person=id=>net.sid===id?view:[...net.peers.values()].find(p=>p.sid===id);
  let ask,active,signature='',sequence='',lastCount=-1;
  const partner=pair=>person(pair.ids.find(id=>id!==net.sid));
  const gameUI=pair=>duel(pair.kind)?view.court:view.outings;
  function button(id,text,action){
    const el=document.createElement('button');
    el.id=id;el.textContent=text;el.onclick=action;
    box.append(el);
    return el;
  }
  function render(){
    const sig=[ask?.key,active?.key,active?.at].join('.');
    if(signature===sig)return;
    signature=sig;
    box.replaceChildren();box.hidden=!ask&&!active;
    if(box.hidden)return;
    const title=document.createElement('span');
    title.id='proposal';title.role='status';
    box.append(title);
    if(ask){
      const incoming=ask.ids[1]===net.sid;
      const other=partner(ask);
      const what=ask.dest!=null?places[ask.dest].name+'까지':sportNames[ask.kind]||actions[ask.kind];
      title.textContent=(other?label(other):'친구')+' · '+what+(incoming?' 어때요?':' 답을 기다려요');
      if(incoming){
        button('accept','수락',()=>{halt();net.send('answer',1,ask.key);}).className='gold';
        button('decline','거절',()=>net.send('answer',0,ask.key));
        button('ignore','숨기기',()=>{
          other.hidden=true;other.feeling=null;other.waveUntil=0;
          net.send('hide',1,other.sid);
        });
        if(duel(ask.kind))$('accept').focus();
      }else button('cancel','요청 취소',()=>net.send('end',ask.key));
    }else if(active){
      title.textContent=sportNames[active.kind]||actions[active.kind];
      if(active.kind===WALK){
        title.textContent=active.dest==null?'둘이 나란히':places[active.dest].name;
        button('suggest','목적지 제안',()=>$('map').click());
      }
      if(active.kind===PHOTO){
        ['미소','손 흔들기','하트'].forEach((text,i)=>button('pose'+i,text,()=>net.send('pose',i,active.key)));
      }
    }
    if(active)button('endPair','그만하기',()=>stop(true));
  }
  function apply(pair,now){
    pair.ids.forEach((id,i)=>{
      const who=person(id);
      if(!who)return;
      const {x,z,face,seated,walking}=sample(pair,i,now);
      if(who===view&&!duel(pair.kind))view.p={x,z};
      else if(who===view)Object.assign(view.yard,{p:{x,z},face});
      else Object.assign(who,{x,z,activity:null});
      if(who!==view||!view.yard)who.face=face;
      Object.assign(who,{seated,walking,pair,side:i,feeling:null,waveUntil:0});
    });
  }
  function finish(key,now){
    const pair=pairs.get(key);
    if(!pair)return;
    apply(pair,now);
    pairs.delete(key);
    for(const id of pair.ids){
      const who=person(id);
      if(who)Object.assign(who,{pair:null,seated:false,walking:false});
    }
    if(active===pair){
      if(pair.game)gameUI(pair).leave();
      active=ask=null;
      view.partner=null;
      halt();view.changed=true;
      render();
    }
  }
  function stop(all=false){
    if(!active&&!ask)return false;
    if(active&&(all||!ask)){
      net.send('end',active.key);
      finish(active.key,net.now());
    }else if(ask){
      net.send('end',ask.key);
      ask=null;render();
    }
    return true;
  }
  function event(msg){
    if(msg.type==='clear'){
      if(active?.game)gameUI(active).leave();
      pairs.clear();ask=active=null;
      if(view.pair){
        view.pair=view.partner=null;view.seated=view.walking=false;halt();
      }
      render();
    }
    if(msg.type==='ask'){
      ask=msg.ask;
      if(ask.ids[1]===net.sid)sound.tone(588,.32);
      render();
    }
    if(msg.type==='retract'&&ask?.key===msg.key){
      ask=null;render();
      notice({decline:'다음에 함께해요.',timeout:'기다리는 시간이 끝났어요.',cancel:'요청을 접었어요.'}[msg.reason]);
    }
    if(msg.type==='pair'){
      const pair=msg.pair;
      pairs.set(pair.key,pair);
      if(pair.ids.includes(net.sid)){
        const fresh=active?.key!==pair.key;
        active=pair;ask=null;
        if(fresh){
          if(view.mode)close();
          halt();notice('');view.changed=true;
          view.partner=partner(pair);
          lastCount=-1;sequence='';
          sound.tone(523,.45);sound.tone(784,.6,.14);
        }
        render();
      }
      apply(pair,net.now());
      if(pair.game&&active===pair)gameUI(pair).begin(pair.kind,pair);
    }
    if(msg.type==='play'&&active?.game&&msg.key===active.key)gameUI(active).sync(msg);
    if(msg.type==='leave'&&active?.game&&active.ids.includes(msg.sid))finish(active.key,net.now());
    if(msg.type==='end')finish(msg.key,msg.now);
  }
  function tick(dt){
    const now=net.now();
    if(ask&&ask.until<=now){
      ask=null;render();notice('기다리는 시간이 끝났어요.');
    }
    for(const pair of pairs.values()){
      if(pair.end&&pair.end<=now)finish(pair.key,now);
      else apply(pair,now);
    }
    if(!active)return;
    const t=(now-active.at)/1000;
    if(active.kind===WALK){
      const a=Math.atan2(view.p.x,view.p.z);
      const target=view.walking?view.face+Math.PI-.22:a;
      if(!view.reduced)view.yaw+=delta(view.yaw,target)*(1-Math.exp(-dt*3));
      view.changed=view.walking;
      if($('suggest'))$('suggest').disabled=t<.9;
    }
    if(active.kind===PHOTO){
      const n=Math.ceil(7-t);
      const i=active.poses[view.side];
      for(let j=0;j<3;j++){
        const button=$('pose'+j);
        if(button.getAttribute('aria-pressed')!==String(i===j))button.setAttribute('aria-pressed',i===j);
        button.disabled=t>=5;
      }
      if(lastCount!==n){
        lastCount=n;
        $('proposal').textContent=n>3?'포즈를 골라요':n>0?'찰칵까지 '+n:'찰칵!';
        if(n>0&&n<=3)sound.tone(660,.12);
      }
      if(n<=0&&sequence!==active.key){
        sequence=active.key;sound.tone(1047,.34);capture();
      }
    }
  }
  function propose(i){
    if(active?.kind!==WALK)return false;
    if(!ask)net.send('route',i,active.key);
    return true;
  }
  function choices(selected,dismiss){
    $('more').hidden=false;
    $('more').onclick=()=>{
      const open=$('choices').hidden;
      $('expressions').hidden=open;$('choices').hidden=!open;
      $('more').textContent=open?'표현하기':'함께 놀기';
    };
    actions.forEach((title,i)=>{
      const el=document.createElement('button');
      el.textContent=title;
      el.onclick=()=>{
        net.send('ask',i,selected().sid);
        dismiss();$('world').focus();
      };
      $('choices').append(el);
    });
  }
  function refresh(p,disabled){
    if(!p)return;
    Array.from($('choices').children).forEach((b,i)=>{
      b.disabled=disabled||view.seated||p.seated||p.walking||!!p.pair||p.activity?.kind>=HIDE||!!ask||
        i>=HIDE&&(nearby(view.p)!==siteFor(i)||nearby(p)!==siteFor(i))||
        i===SIT&&(nearby(view.p)!==0||nearby(p)!==0);
      if(i>=HIDE)b.hidden=nearby(view.p)!==siteFor(i);
    });
  }
  return {event,stop,propose,tick,choices,refresh,get busy(){return !!ask||!!active;}};
}
