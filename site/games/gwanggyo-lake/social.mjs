import {coats,label} from './together.mjs';
import {delta} from './walk.mjs';
import {labels} from './activity.mjs';
import {BOAT,boatPosition} from './outings.mjs';

export const moods=['손 흔들기','목례','박수','점프','하트','웃음','응원'];
export const glyphs=[
  'M6 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v8c0 9-10 9-13 3l-3-5q0-4 4 0M20 3l2 3',
  'M12 9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 0 0 7M4 20q0-12 8-6 8-6 8 6M9 18l3 3 3-3',
  'M6 21l-4-9q1-3 4 1l2-7q2-2 3 2l-1 8q-1 5-4 5M18 21l4-9q-1-3-4 1l-2-7q-2-2-3 2l1 8q1 5 4 5M12 1v2M4 3l1 2M20 3l-1 2',
  'M12 16V3m-6 6 6-6 6 6M5 20q7 3 14 0M3 13v3m18-3v3',
  'M12 21C-9 7 7-2 12 7c5-9 21 0 0 14Z',
  'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M6 10q2-4 4 0m4 0q2-4 4 0M8 14q4 7 8 0Z',
  'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z'
];
const $=id=>document.getElementById(id);
export function socialUI(view,halt,notice,sound,duo){
  const party=view.party;
  const peers=()=>[...party.peers.values()];
  const find=sid=>peers().find(p=>p.sid===sid);
  const here=()=>view.home||view.yard||view;
  const riding=p=>p.activity?.kind===BOAT;
  const distance=p=>{
    const {x,z}=riding(p)?boatPosition(p.activity,party.now()):p;
    return Math.hypot(here().p.x-x,here().p.z-z);
  };
  const sorted=()=>peers().filter(p=>p.social&&!p.private).sort((a,b)=>distance(a)-distance(b));
  let selected,reply,replyUntil=0,lastHint='';
  function dismiss(){
    selected=view.selected=null;
    $('social').hidden=true;
  }
  function select(p=sorted()[0]){
    if(!p?.social||p.private||view.mode||duo.busy||view.home?.active)return;
    if(riding(p)){$('map').click();return;}
    $('more').textContent='함께 놀기';$('more').hidden=here()!==view;
    halt();notice('');
    selected=view.selected=p;
    $('social').hidden=false;
    $('switch').style.setProperty('--coat',coats[p.id-1]);
    $('expressions').hidden=false;
    $('choices').hidden=true;
    refresh();
    $('switch').focus({preventScroll:true});
  }
  function cycle(){
    const list=sorted();
    select(list[(list.indexOf(selected)+1)%list.length]);
  }
  function refresh(){
    if(selected&&(selected.private||riding(selected)||find(selected.sid)!==selected))dismiss();
    if(!selected)return;
    $('switch').textContent=label(selected);
    const far=distance(selected)>5;
    duo.refresh(selected,far||selected.hidden);
    $('switch').classList.toggle('multi',sorted().length>1);
    $('range').textContent=far?'조금 더 가까이':selected.hidden?'숨김 중':distance(selected).toFixed(1)+' m';
    $('hideFriend').textContent=selected.hidden?'숨김 풀기':'채팅·요청·표현 숨김';
    for(const el of $('social').querySelectorAll('#expressions button,#more'))el.disabled=far||!!selected.hidden;
  }
  function feel(p,i){
    party.send('feel',i,p.sid);
    dismiss();$('world').focus();
  }
  moods.forEach((m,i)=>{
    const button=document.createElement('button');
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[i]+'"/></svg>'+m;
    button.onclick=()=>feel(selected,i);
    $('expressions').append(button);
  });
  duo.choices(()=>selected,dismiss);
  $('dismiss').onclick=dismiss;
  $('switch').onclick=cycle;
  $('near').onclick=()=>{
    const first=sorted()[0];
    if(first&&distance(first)>5&&!view.yard)$('map').click();
    else select(first);
  };
  function hide(peer,hidden){
    peer.hidden=hidden;
    party.send('hide',+hidden,peer.sid);
    if(hidden){peer.feeling=null;peer.waveUntil=0;if(reply===peer)reply=null;}
    refresh();
  }
  $('hideFriend').onclick=()=>hide(selected,!selected.hidden);
  $('quiet').onchange=e=>{
    view.quiet=e.target.checked;
    party.send('quiet',+view.quiet);
  };
  $('reply').onclick=()=>{if(reply)feel(reply,0);reply=null;};
  function event(msg){
    if(msg.type==='ask'||msg.type==='pair'&&msg.pair.ids.includes(party.sid)){dismiss();reply=null;}
    duo.event(msg);
    if(msg.type==='clear'){
      dismiss();reply=null;view.feeling=null;
    }
    if(msg.type==='unavailable')notice('지금은 어려워요. 잠시 뒤 다시 해 봐요.');
    if(msg.type==='feel'){
      const who=msg.sid===party.sid?view:find(msg.sid);
      if(!who||who.hidden)return;
      who.feeling={i:msg.value,at:msg.now};
      if(msg.target===party.sid){
        reply=who;replyUntil=party.now()+6500;
        notice('');
        $('reply').replaceChildren($('reply').querySelector('svg'),label(who)+'에게 답인사');
      }
      if(who===view||distance(who)<7)sound.tone([659,523,784,880,698,988,1175][msg.value],.28);
    }
  }
  function tick(dt){
    duo.tick(dt);
    if(view.mode||view.home?.active)dismiss();
    if(selected&&!view.seated){
      const origin=here();
      const target=Math.atan2(selected.x-origin.p.x,selected.z-origin.p.z);
      const gap=delta(origin.face,target);
      origin.face+=gap*(view.reduced?1:1-Math.exp(-dt*10));
    }
    if(reply&&(reply.private||view.home?.active||reply.hidden||party.now()>replyUntil||find(reply.sid)!==reply||distance(reply)>5))reply=null;
    $('reply').hidden=!reply;
    const first=!duo.busy&&party.self&&!selected&&!view.mode&&!view.home?.active&&!view.dest&&sorted()[0];
    const doing=first&&!first.hidden&&labels[first.activity?.kind];
    const hint=first?label(first)+' · '+(doing||(distance(first)<=5?'인사하기':view.yard?'다가가기':'지도 보기')):'';
    if(lastHint!==hint){
      $('near').hidden=!hint;$('near').textContent=hint;lastHint=hint;
    }
  }
  return {event,tick,select,dismiss,cycle,refresh,hide};
}
